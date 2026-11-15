// Phoenix Ascent against a real database: scoring once, races, deadlines,
// reveal gating. Uses a throwaway puzzle version and deletes everything it made.
// Needs the migration applied and PHOENIX_ASCENT_COOKIE_SECRET set.
// Run: yarn check:phoenix-ascent-db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { paAnswerCounts, paPuzzleVersions, paRounds, paRuns } from "@/lib/db/schema";
import type { Day } from "@/lib/phoenix-ascent/content-schema";
import * as game from "@/lib/phoenix-ascent/service";

const prompt = (i: number) => ({
  id: `p${i}`,
  text: `Name a check thing ${i}.`,
  scope: "Only for the integration check.",
  topic: "testing",
  durationSeconds: 20 as const,
  answers: [
    { id: "python", label: "Python", aliases: [], tier: "treetop" as const, explanation: "A language.", sources: ["https://python.org"] },
    { id: "haskell", label: "Haskell", aliases: [], tier: "phoenix" as const, explanation: "A language.", sources: ["https://haskell.org"] },
  ],
});
const day: Day = { puzzleId: `check-${randomUUID()}`, version: 1, scoringVersion: "editorial-v1", prompts: Array.from({ length: 7 }, (_, i) => prompt(i)) };

async function main() {
  const [version] = await db
    .insert(paPuzzleVersions)
    .values({ puzzleId: day.puzzleId, date: null, version: 1, scoringVersion: day.scoringVersion, hash: "check", reviewer: "check", content: day })
    .returning();
  const identity = `pa_check_${randomUUID()}`;
  const other = `pa_check_${randomUUID()}`;
  const now = new Date();

  try {
    const [run] = await db
      .insert(paRuns)
      .values({ identity, puzzleVersionId: version!.id, date: day.puzzleId, mode: "daily", startedAt: now, endsAt: new Date(now.getTime() + 30 * 60_000) })
      .returning();
    const fresh = async () => (await game.ownedRun(run!.id, identity))!;

    assert.equal(await game.ownedRun(run!.id, other), null, "another identity cannot load the run");

    // Round 0: only the opened prompt is visible.
    let view = await game.startRound(await fresh(), new Date());
    assert.equal(view.rounds.length, 1);
    assert.equal(JSON.stringify(view).includes("Name a check thing 1."), false, "future prompts hidden");
    assert.equal(await game.answerPage(await fresh(), "p0", { cursor: 0 }, new Date()), null, "no reveal mid-run");

    // Racing tabs: exactly one commit.
    const [a, b] = await Promise.all([
      game.answer(await fresh(), 0, "Python", "k1", new Date()),
      game.answer(await fresh(), 0, "Haskell", "k2", new Date()),
    ]);
    assert.equal([a, b].filter((r) => r.feedback.kind === "accepted").length, 1, "one of two racing answers wins");
    const after = await game.answer(await fresh(), 0, "Haskell", "k3", new Date());
    assert.equal(after.feedback.kind, "closed", "locked round stays locked");
    assert.equal(after.run.total, after.run.rounds[0]!.score, "total matches the single committed score");

    // Unlisted and suggestion: no score, round still open.
    view = await game.startRound(await fresh(), new Date());
    assert.equal((await game.answer(await fresh(), 1, "Rust", "k4", new Date())).feedback.kind, "none");
    const suggest = await game.answer(await fresh(), 1, "Haskel", "k5", new Date());
    assert.equal(suggest.feedback.kind, "suggest");
    assert.equal(suggest.run.rounds[1]!.outcome, null, "a suggestion grants nothing");
    if (suggest.feedback.kind !== "suggest") throw new Error("unreachable");
    const confirmed = await game.confirm(await fresh(), suggest.feedback.token, "Haskel", "k6", new Date());
    assert.equal(confirmed?.run.rounds[1]!.score, 100, "confirmed suggestion scores");
    assert.equal(await game.confirm(await fresh(), "forged.token", "x", "k7", new Date()), null, "forged token refused");

    // Deadline: a late answer loses to the timeout.
    await game.startRound(await fresh(), new Date());
    await db.update(paRounds).set({ deadline: new Date(Date.now() - 5000) }).where(eq(paRounds.runId, run!.id));
    const late = await game.answer(await fresh(), 2, "Python", "k8", new Date());
    assert.equal(late.feedback.kind, "closed");
    assert.equal(late.run.rounds[2]!.outcome, "timeout", "late answer becomes a timeout");
    assert.equal(late.run.rounds[0]!.outcome !== "timeout", true, "earlier rounds untouched");

    // Finish the run with skips; answers are revealed only now.
    for (let i = 3; i < 7; i++) {
      await game.startRound(await fresh(), new Date());
      await game.skip(await fresh(), i, `s${i}`, new Date());
    }
    const done = await game.results(await fresh(), new Date());
    assert.equal(done.status, "completed");
    const page = await game.answerPage(await fresh(), "p0", { cursor: 0, tier: "phoenix" }, new Date());
    assert.deepEqual(page?.answers.map((x) => x.label), ["Haskell"], "tier filter after completion");
    assert.equal(await game.reportMissing(await fresh(), "p0", "Rust", new Date()), true);

    // Distribution: hidden below 30 players, then first runs only, ties not beaten.
    assert.equal(await game.distribution(await fresh(), new Date()), null, "too few players for a curve");
    const crowd = Array.from({ length: game.MIN_PLAYERS }, (_, i) => ({
      identity: `pa_check_${randomUUID()}`, puzzleVersionId: version!.id, date: `crowd-${i}`, mode: "daily" as const,
      status: "completed" as const, total: i * 10, startedAt: now,
    }));
    await db.insert(paRuns).values([...crowd, { ...crowd[0]!, date: "crowd-again", total: 700, startedAt: new Date(now.getTime() + 1000) }]);
    const curve = (await game.distribution(await fresh(), new Date()))!;
    assert.equal(curve.players, game.MIN_PLAYERS + 1, "a replay is not a second player");
    const mine = done.total;
    assert.equal(curve.beaten, (crowd.filter((c) => c.total < mine).length) / curve.players, "strictly lower totals only");

    console.log("phoenix-ascent db checks passed");
  } finally {
    await db.delete(paRuns).where(eq(paRuns.puzzleVersionId, version!.id));
    await db.delete(paAnswerCounts).where(eq(paAnswerCounts.puzzleVersionId, version!.id));
    await db.delete(paPuzzleVersions).where(eq(paPuzzleVersions.id, version!.id));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
