import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import * as s from "@/lib/db/schema";

/**
 * Every Elevate table that holds a learner's data, for export and delete.
 * A new el_* table with a user_id must be added here (the settings page
 * promises "everything").
 */
const TABLES = {
  profile: s.elProfiles,
  quizSessions: s.elQuizSessions,
  enrolments: s.elEnrolments,
  progress: s.elProgress,
  attempts: s.elAttempts,
  layouts: s.elLayouts,
  xp: s.elXpEvents,
  streak: s.elStreaks,
  reviews: s.elReviews,
  signals: s.elSignals,
  emails: s.elEmailLog,
  notes: s.elNotes,
} as const;

export async function exportUser(userId: string) {
  const entries = await Promise.all(Object.entries(TABLES).map(async ([name, t]) => [name, await db.select().from(t).where(eq(t.userId, userId))] as const));
  return Object.fromEntries(entries);
}

export async function deleteUser(userId: string) {
  await db.batch(Object.values(TABLES).map((t) => db.delete(t).where(eq(t.userId, userId))) as unknown as Parameters<typeof db.batch>[0]);
}
