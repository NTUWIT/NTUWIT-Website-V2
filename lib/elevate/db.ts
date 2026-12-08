import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elProfiles, elQuizSessions } from "@/lib/db/schema";
import type { ClassId, Modifiers } from "@/lib/elevate/classes";

/** The only module that issues Elevate SQL. Every function takes the session user id. */

export async function getProfile(userId: string) {
  const [row] = await db.select().from(elProfiles).where(eq(elProfiles.userId, userId)).limit(1);
  return row ?? null;
}

export async function saveSorting(input: {
  userId: string;
  bankVersion: number;
  answers: Record<string, string>;
  scores: Record<ClassId, number>;
  result: ClassId;
  chosen: ClassId;
  second: ClassId;
  modifiers: Modifiers;
  guidance: "more" | "less";
}) {
  const profile = {
    class: input.chosen,
    secondClass: input.second === input.chosen ? input.result : input.second,
    modifiers: input.modifiers,
    guidance: input.guidance,
    quizVersion: input.bankVersion,
    sortedAt: new Date(),
  };
  // neon-http has no interactive transactions; batch sends both in one round trip.
  await db.batch([
    db.insert(elQuizSessions).values({
      userId: input.userId,
      bankVersion: input.bankVersion,
      answers: input.answers,
      scores: input.scores,
      result: input.result,
      overriddenTo: input.chosen === input.result ? null : input.chosen,
    }),
    db.insert(elProfiles).values({ userId: input.userId, ...profile })
      .onConflictDoUpdate({ target: elProfiles.userId, set: profile }),
  ]);
}
