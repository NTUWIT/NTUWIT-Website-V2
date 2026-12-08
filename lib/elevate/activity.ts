import "server-only";

import { and, eq, sum } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elProfiles, elReviews, elStreaks, elXpEvents } from "@/lib/db/schema";
import { rating, schedule } from "@/lib/elevate/review";
import { EMPTY, record, settle, sgToday, type Activity, type StreakState } from "@/lib/elevate/streak";
import { XP, type XpKind } from "@/lib/elevate/xp";

/** XP pays once per (user, kind, ref): the unique index drops a double submit. */
export async function award(userId: string, kind: XpKind, ref: string) {
  await db.insert(elXpEvents).values({ userId, kind, ref, amount: XP[kind] }).onConflictDoNothing();
}

export async function xpTotal(userId: string) {
  const [row] = await db.select({ total: sum(elXpEvents.amount) }).from(elXpEvents).where(eq(elXpEvents.userId, userId));
  return Number(row?.total ?? 0);
}

async function restDays(userId: string) {
  const [p] = await db.select({ restDays: elProfiles.restDays }).from(elProfiles).where(eq(elProfiles.userId, userId));
  return p?.restDays ?? [];
}

export async function streakRow(userId: string): Promise<StreakState> {
  const [row] = await db.select().from(elStreaks).where(eq(elStreaks.userId, userId));
  if (!row) return EMPTY;
  const { userId: _u, ...s } = row;
  void _u;
  return s;
}

/** The streak as of today, settled in memory only (a visit never writes). */
export async function streakToday(userId: string) {
  return settle(await streakRow(userId), sgToday(), await restDays(userId));
}

/**
 * A qualifying action. Returns whether a new streak started (prompt for a goal).
 * ponytail: read-modify-write; two actions in the same instant can race, but
 * record() is idempotent per day so the worst case is a lost freeze grant.
 */
export async function activity(userId: string, kind: Activity) {
  const before = await streakRow(userId);
  const { state, newStreak } = record(before, sgToday(), kind, await restDays(userId));
  if (state === before) return { newStreak: false };
  await db.insert(elStreaks).values({ userId, ...state }).onConflictDoUpdate({ target: elStreaks.userId, set: state });
  return { newStreak };
}

/** Every answered item becomes (or updates) a ts-fsrs card. */
export async function reviewCard(userId: string, versionId: string, itemId: string, r: { correct: boolean; hinted: boolean; ms?: number }) {
  const [row] = await db.select({ card: elReviews.card }).from(elReviews).where(and(eq(elReviews.userId, userId), eq(elReviews.itemId, itemId)));
  const card = schedule(row?.card ?? null, rating(r.correct, r.hinted, r.ms));
  await db.insert(elReviews).values({ userId, itemId, versionId, card, dueAt: card.due })
    .onConflictDoUpdate({ target: [elReviews.userId, elReviews.itemId], set: { card, dueAt: card.due, versionId } });
}
