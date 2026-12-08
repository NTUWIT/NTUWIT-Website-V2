import "server-only";

import { and, asc, count, eq, lte } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elReviews } from "@/lib/db/schema";
import { SESSION_CAP } from "@/lib/elevate/review";

export async function dueItems(userId: string, versionId: string, limit = SESSION_CAP) {
  return db.select({ itemId: elReviews.itemId }).from(elReviews)
    .where(and(eq(elReviews.userId, userId), eq(elReviews.versionId, versionId), lte(elReviews.dueAt, new Date())))
    .orderBy(asc(elReviews.dueAt)).limit(limit);
}

export async function dueCount(userId: string, versionId: string) {
  const [row] = await db.select({ n: count() }).from(elReviews)
    .where(and(eq(elReviews.userId, userId), eq(elReviews.versionId, versionId), lte(elReviews.dueAt, new Date())));
  return row?.n ?? 0;
}
