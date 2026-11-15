import "server-only";

import { and, asc, desc, eq, gte, isNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { paAnswerCounts, paMissingReports, paPuzzleVersions, paRounds, paRuns } from "@/lib/db/schema";

import type { Day, Prompt } from "./content-schema";
import { previousDate, ROUND_SECONDS, RUN_LIFETIME_MS, sgtDate } from "./date";
import { signSuggestion, verifySuggestion } from "./identity";
import { match, MAX_INPUT } from "./match";
import { pointsFor, PROMPTS_PER_DAY, type TierId } from "./scoring";
import type { AnswerEntry, Distribution, Feedback, Outcome, RoundView, RunView, Stats } from "./types";

/**
 * The server owns dates, deadlines, matching and points. There are no
 * transactions on Neon's HTTP driver, and none are needed: every commit is one
 * conditional UPDATE on `outcome IS NULL`, so a round scores exactly once no
 * matter how many tabs or retries race for it. Timeouts are settled lazily, on
 * the next read of a round past its deadline.
 */

type Run = typeof paRuns.$inferSelect;
type Round = typeof paRounds.$inferSelect;
type Version = typeof paPuzzleVersions.$inferSelect;

/** Covers the round trip of a submit sent in the last moment of the timer. */
const GRACE_MS = 1000;
const SUGGESTION_TTL_MS = (ROUND_SECONDS + 5) * 1000;
const PAGE_SIZE = 50;

/* ---------- reads ---------- */

async function versionFor(date: string): Promise<Version | null> {
  const [row] = await db
    .select({ id: paPuzzleVersions.id })
    .from(paPuzzleVersions)
    .where(and(eq(paPuzzleVersions.date, date), isNull(paPuzzleVersions.withdrawnAt)))
    .orderBy(desc(paPuzzleVersions.version))
    .limit(1);
  return row ? versionById(row.id) : null;
}

async function reserveVersions(): Promise<{ id: string; puzzleId: string }[]> {
  return db
    .select({ id: paPuzzleVersions.id, puzzleId: paPuzzleVersions.puzzleId })
    .from(paPuzzleVersions)
    .where(and(isNull(paPuzzleVersions.date), isNull(paPuzzleVersions.withdrawnAt)))
    .orderBy(asc(paPuzzleVersions.puzzleId), desc(paPuzzleVersions.version));
}

// Published versions never change (withdrawal only affects which version a
// new run picks), so a version's content is cached for the process lifetime.
// Catalogues run to hundreds of answers a prompt; refetching per call adds up.
// ponytail: unbounded; at ~1 version a day plus reserves it stays small. Add
// LRU eviction if a long-lived server ever holds years of versions.
const versions = new Map<string, Version>();

async function versionById(id: string): Promise<Version> {
  const cached = versions.get(id);
  if (cached) return cached;
  const [row] = await db.select().from(paPuzzleVersions).where(eq(paPuzzleVersions.id, id));
  if (!row) throw new Error(`puzzle version ${id} missing`);
  versions.set(id, row);
  return row;
}

async function roundsOf(runId: string): Promise<Round[]> {
  return db.select().from(paRounds).where(eq(paRounds.runId, runId)).orderBy(asc(paRounds.idx));
}

/** The run, only if it belongs to this identity. */
export async function ownedRun(runId: string, identity: string): Promise<Run | null> {
  const [row] = await db
    .select()
    .from(paRuns)
    .where(and(eq(paRuns.id, runId), eq(paRuns.identity, identity)));
  return row ?? null;
}

/* ---------- views ---------- */

const promptAt = (day: Day, idx: number) => day.prompts[idx]!;

function roundView(day: Day, round: Round): RoundView {
  const prompt = promptAt(day, round.idx);
  const answer = round.answerId ? prompt.answers.find((a) => a.id === round.answerId) : undefined;
  return {
    idx: round.idx,
    promptId: prompt.id,
    text: prompt.text,
    deadline: round.deadline?.toISOString() ?? null,
    outcome: round.outcome,
    raw: round.raw,
    answer: answer ? { label: answer.label, tier: answer.tier, explanation: answer.explanation } : null,
    score: round.score,
  };
}

function runView(run: Run, version: Version, rounds: Round[]): RunView {
  return {
    id: run.id,
    mode: run.mode,
    status: run.status,
    date: run.date,
    puzzleId: version.puzzleId,
    total: run.total,
    endsAt: run.endsAt?.toISOString() ?? null,
    rounds: rounds.map((r) => roundView(version.content, r)),
    learnMore: run.status === "active" ? null : (version.content.learnMore ?? null),
  };
}

/* ---------- commits ---------- */

type Commit = { outcome: Outcome; answerId?: string; raw?: string; score: number; key?: string };

/** Scores an open round once. Late answers lose to the deadline; timeouts need it passed. */
async function commit(roundId: string, c: Commit, now: Date): Promise<boolean> {
  const late = new Date(now.getTime() - GRACE_MS);
  const timing =
    c.outcome === "timeout"
      ? lt(paRounds.deadline, late)
      : or(isNull(paRounds.deadline), gte(paRounds.deadline, late));
  const rows = await db
    .update(paRounds)
    .set({
      outcome: c.outcome,
      answerId: c.answerId ?? null,
      raw: c.raw ?? null,
      score: c.score,
      submissionKey: c.key ?? null,
      committedAt: now,
    })
    .where(and(eq(paRounds.id, roundId), isNull(paRounds.outcome), timing))
    .returning({ id: paRounds.id });
  return rows.length > 0;
}

async function refreshTotal(runId: string) {
  await db
    .update(paRuns)
    .set({ total: sql`coalesce((select sum(${paRounds.score}) from ${paRounds} where ${paRounds.runId} = ${runId}), 0)` })
    .where(eq(paRuns.id, runId));
}

/** Ends an active run once; only the call that wins the update counts answers. */
async function finish(run: Run, status: "completed" | "expired", now: Date) {
  await refreshTotal(run.id);
  const won = await db
    .update(paRuns)
    .set({ status, finishedAt: now })
    .where(and(eq(paRuns.id, run.id), eq(paRuns.status, "active")))
    .returning({ id: paRuns.id });
  if (!won.length || run.mode !== "daily" || status !== "completed") return;
  const accepted = (await roundsOf(run.id)).filter((r) => r.outcome === "accepted" && r.answerId);
  if (!accepted.length) return;
  await db
    .insert(paAnswerCounts)
    .values(accepted.map((r) => ({ puzzleVersionId: run.puzzleVersionId, promptId: r.promptId, answerId: r.answerId!, count: 1 })))
    .onConflictDoUpdate({
      target: [paAnswerCounts.puzzleVersionId, paAnswerCounts.promptId, paAnswerCounts.answerId],
      set: { count: sql`${paAnswerCounts.count} + 1` },
    });
}

/**
 * Brings a run up to date with the clock: times out a round past its
 * deadline, expires a run past its lifetime, completes a run with seven
 * scored rounds. Safe to call on every read.
 */
async function settle(run: Run, now: Date): Promise<{ run: Run; rounds: Round[] }> {
  let rounds = await roundsOf(run.id);
  if (run.status !== "active") return { run, rounds };

  const open = rounds.find((r) => r.outcome === null);
  if (open?.deadline && open.deadline.getTime() < now.getTime() - GRACE_MS) {
    await commit(open.id, { outcome: "timeout", score: 0 }, now);
    await refreshTotal(run.id);
  }

  const expired = run.endsAt !== null && run.endsAt.getTime() < now.getTime() - GRACE_MS;
  rounds = await roundsOf(run.id);
  const scored = rounds.filter((r) => r.outcome !== null).length;
  if (scored === PROMPTS_PER_DAY) await finish(run, "completed", now);
  else if (expired) await finish(run, "expired", now);

  const [fresh] = await db.select().from(paRuns).where(eq(paRuns.id, run.id));
  return { run: fresh!, rounds };
}

async function viewOf(run: Run, now: Date): Promise<RunView> {
  const settled = await settle(run, now);
  return runView(settled.run, await versionById(run.puzzleVersionId), settled.rounds);
}

/* ---------- public operations ---------- */

export type Today = {
  date: string;
  hasDaily: boolean;
  daily: RunView | null;
  practice: RunView | null;
  stats: Stats | null;
};

async function activePractice(identity: string): Promise<Run | null> {
  const [row] = await db
    .select()
    .from(paRuns)
    .where(and(eq(paRuns.identity, identity), eq(paRuns.mode, "practice"), eq(paRuns.status, "active")))
    .orderBy(desc(paRuns.startedAt))
    .limit(1);
  return row ?? null;
}

export async function today(identity: string | null, now: Date): Promise<Today> {
  const date = sgtDate(now);
  const hasDaily = (await versionFor(date)) !== null;
  if (!identity) return { date, hasDaily, daily: null, practice: null, stats: null };

  const [daily] = await db
    .select()
    .from(paRuns)
    .where(and(eq(paRuns.identity, identity), eq(paRuns.date, date)));
  const practice = await activePractice(identity);
  return {
    date,
    hasDaily,
    daily: daily ? await viewOf(daily, now) : null,
    practice: practice ? await viewOf(practice, now) : null,
    stats: await stats(identity, date),
  };
}

/** Starts or resumes. Null when there is no content to play. */
export async function startRun(identity: string, mode: "daily" | "practice", now: Date): Promise<RunView | null> {
  if (mode === "daily") {
    const date = sgtDate(now);
    const version = await versionFor(date);
    if (!version) return null;
    await db
      .insert(paRuns)
      .values({ identity, puzzleVersionId: version.id, date, mode, startedAt: now, endsAt: new Date(now.getTime() + RUN_LIFETIME_MS) })
      .onConflictDoNothing();
    const [run] = await db.select().from(paRuns).where(and(eq(paRuns.identity, identity), eq(paRuns.date, date)));
    return viewOf(run!, now);
  }

  const existing = await activePractice(identity);
  if (existing) return viewOf(existing, now);
  // Latest version of each reserve puzzle, rotated by how many this identity has played.
  const latest = new Map<string, { id: string }>();
  for (const v of await reserveVersions()) if (!latest.has(v.puzzleId)) latest.set(v.puzzleId, v);
  const reserve = [...latest.values()];
  if (!reserve.length) return null;
  const [{ played }] = (await db
    .select({ played: sql<number>`count(*)::int` })
    .from(paRuns)
    .where(and(eq(paRuns.identity, identity), eq(paRuns.mode, "practice")))) as [{ played: number }];
  const version = reserve[played % reserve.length]!;
  const [run] = await db
    .insert(paRuns)
    .values({ identity, puzzleVersionId: version.id, date: null, mode, startedAt: now, endsAt: null })
    .returning();
  return viewOf(run!, now);
}

/** Opens the next round (or returns the open one). Its deadline starts now. */
export async function startRound(run: Run, now: Date): Promise<RunView> {
  const settled = await settle(run, now);
  if (settled.run.status === "active" && !settled.rounds.some((r) => r.outcome === null)) {
    const idx = settled.rounds.length;
    const version = await versionById(run.puzzleVersionId);
    const deadline = new Date(Math.min(now.getTime() + ROUND_SECONDS * 1000, run.endsAt?.getTime() ?? Infinity));
    await db
      .insert(paRounds)
      .values({ runId: run.id, idx, promptId: promptAt(version.content, idx).id, startedAt: now, deadline })
      .onConflictDoNothing();
  }
  return viewOf(run, now);
}

async function openRound(run: Run, idx: number, now: Date): Promise<{ round: Round | null; version: Version }> {
  const { rounds } = await settle(run, now);
  const round = rounds.find((r) => r.idx === idx && r.outcome === null) ?? null;
  return { round, version: await versionById(run.puzzleVersionId) };
}

async function afterCommit(run: Run, now: Date): Promise<RunView> {
  await refreshTotal(run.id);
  return viewOf(run, now);
}

function score(prompt: Prompt, answerId: string): number {
  const answer = prompt.answers.find((a) => a.id === answerId)!;
  return pointsFor(answer.tier);
}

export async function answer(run: Run, idx: number, input: string, key: string, now: Date): Promise<{ run: RunView; feedback: Feedback }> {
  const { round, version } = await openRound(run, idx, now);
  if (!round) return { run: await viewOf(run, now), feedback: { kind: "closed" } };

  const prompt = promptAt(version.content, idx);
  const raw = input.slice(0, MAX_INPUT);
  const result = match(prompt, raw);

  if (result.kind === "exact") {
    const won = await commit(round.id, { outcome: "accepted", answerId: result.answerId, raw, score: score(prompt, result.answerId), key }, now);
    return { run: await afterCommit(run, now), feedback: won ? { kind: "accepted" } : { kind: "closed" } };
  }
  if (result.kind === "suggest") {
    const token = signSuggestion({ runId: run.id, idx, answerId: result.answerId, exp: now.getTime() + SUGGESTION_TTL_MS });
    const label = prompt.answers.find((a) => a.id === result.answerId)!.label;
    if (token) return { run: await viewOf(run, now), feedback: { kind: "suggest", label, token } };
  }
  return { run: await viewOf(run, now), feedback: { kind: "none" } };
}

export async function confirm(run: Run, token: string, raw: string, key: string, now: Date): Promise<{ run: RunView; feedback: Feedback } | null> {
  const s = verifySuggestion(token, now);
  if (!s || s.runId !== run.id) return null;
  const { round, version } = await openRound(run, s.idx, now);
  if (!round) return { run: await viewOf(run, now), feedback: { kind: "closed" } };
  const prompt = promptAt(version.content, s.idx);
  const won = await commit(round.id, { outcome: "accepted", answerId: s.answerId, raw: raw.slice(0, MAX_INPUT), score: score(prompt, s.answerId), key }, now);
  return { run: await afterCommit(run, now), feedback: won ? { kind: "accepted" } : { kind: "closed" } };
}

export async function skip(run: Run, idx: number, key: string, now: Date): Promise<RunView> {
  const { round } = await openRound(run, idx, now);
  if (round) await commit(round.id, { outcome: "skipped", score: 0, key }, now);
  return afterCommit(run, now);
}

export async function results(run: Run, now: Date): Promise<RunView> {
  return viewOf(run, now);
}

/* ---------- after the run ---------- */

export type AnswerPage = {
  answers: AnswerEntry[];
  counts: Partial<Record<TierId, number>>;
  total: number;
  next: number | null;
};

/**
 * The full catalogue for one prompt, only for a run that has finished: the
 * gate lives here, not in the client, so nothing leaks mid-run.
 */
export async function answerPage(
  run: Run,
  promptId: string,
  filter: { tier?: TierId; q?: string; cursor: number },
  now: Date,
): Promise<AnswerPage | null> {
  const { run: settled } = await settle(run, now);
  if (settled.status === "active") return null;
  const prompt = (await versionById(run.puzzleVersionId)).content.prompts.find((p) => p.id === promptId);
  if (!prompt) return null;

  const q = filter.q?.trim().toLocaleLowerCase("en");
  const searched = q
    ? prompt.answers.filter((a) => [a.label, ...a.aliases].some((n) => n.toLocaleLowerCase("en").includes(q)))
    : prompt.answers;
  const counts: Partial<Record<TierId, number>> = {};
  for (const a of searched) counts[a.tier] = (counts[a.tier] ?? 0) + 1;
  const filtered = filter.tier ? searched.filter((a) => a.tier === filter.tier) : searched;
  const page = filtered.slice(filter.cursor, filter.cursor + PAGE_SIZE);
  return {
    answers: page.map((a) => ({ label: a.label, tier: a.tier, explanation: a.explanation })),
    counts,
    total: filtered.length,
    next: filter.cursor + PAGE_SIZE < filtered.length ? filter.cursor + PAGE_SIZE : null,
  };
}

/** Below this many players a curve says more about individuals than the crowd. */
export const MIN_PLAYERS = 30;

/**
 * Where a finished run sits among each player's first completed run on the
 * same puzzle version. Ties are not "beaten". Null mid-run or below MIN_PLAYERS.
 */
export async function distribution(run: Run, now: Date): Promise<Distribution | null> {
  const { run: settled } = await settle(run, now);
  if (settled.status === "active") return null;
  // ponytail: one row per player, scanned per request; add an index on
  // puzzle_version_id or cache the counts if results traffic grows.
  const firsts = await db
    .selectDistinctOn([paRuns.identity], { total: paRuns.total })
    .from(paRuns)
    .where(and(eq(paRuns.puzzleVersionId, run.puzzleVersionId), eq(paRuns.status, "completed")))
    .orderBy(paRuns.identity, asc(paRuns.startedAt));
  if (firsts.length < MIN_PLAYERS) return null;
  const counts = new Map<number, number>();
  for (const { total } of firsts) counts.set(total, (counts.get(total) ?? 0) + 1);
  return {
    players: firsts.length,
    totals: [...counts].sort((x, y) => x[0] - y[0]),
    beaten: firsts.filter((f) => f.total < settled.total).length / firsts.length,
    asOf: now.toISOString(),
  };
}

export async function reportMissing(run: Run, promptId: string, text: string, now: Date): Promise<boolean> {
  const { run: settled } = await settle(run, now);
  if (settled.status === "active") return false;
  const version = await versionById(run.puzzleVersionId);
  if (!version.content.prompts.some((p) => p.id === promptId)) return false;
  await db.insert(paMissingReports).values({ runId: run.id, promptId, text });
  return true;
}

/** Ranked runs only. A streak counts consecutive finished days ending today or yesterday. */
export async function stats(identity: string, date: string): Promise<Stats> {
  const rows = await db
    .select({ date: paRuns.date, total: paRuns.total })
    .from(paRuns)
    .where(and(eq(paRuns.identity, identity), eq(paRuns.mode, "daily"), sql`${paRuns.status} <> 'active'`));
  const dates = new Set(rows.map((r) => r.date));
  let cursor = dates.has(date) ? date : previousDate(date);
  let streak = 0;
  while (dates.has(cursor)) {
    streak++;
    cursor = previousDate(cursor);
  }
  const totals = rows.map((r) => r.total);
  return {
    played: rows.length,
    streak,
    best: totals.length ? Math.max(...totals) : 0,
    average: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0,
  };
}
