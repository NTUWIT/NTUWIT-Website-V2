import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/lib/db/client";
import { elAttempts, elEnrolments, elLayouts } from "@/lib/db/schema";
import type { Breakpoint } from "@/lib/elevate/cards";
import type { ClassId, LayoutItem } from "@/lib/elevate/classes";
import { getProfile } from "@/lib/elevate/db";
import { enrolment, listCourses, unlocked } from "@/lib/elevate/loader";
import type { PackNode } from "@/lib/elevate/pack-schema";
import { allProgress } from "@/lib/elevate/progress";

/**
 * Everything the cards share, read once per request (React cache). Each card
 * is an async server component that awaits this and streams in on its own.
 */
export const dashboard = cache(async (userId: string) => {
  const profile = await getProfile(userId);
  const [latest] = await db.select({ slug: elEnrolments.slug }).from(elEnrolments)
    .where(eq(elEnrolments.userId, userId)).orderBy(desc(elEnrolments.startedAt)).limit(1);
  const slug = latest?.slug ?? (await listCourses())[0]?.slug;
  const course = slug ? await enrolment(userId, slug) : null;
  if (!profile || !course || !slug) return { profile, course: null } as const;

  const progress = await allProgress(userId, course.versionId);
  const state = new Map(progress.map((p) => [p.nodeId, p]));
  const done = new Set(progress.filter((p) => p.state !== "open").map((p) => p.nodeId));
  const byId = new Map(course.pack.nodes.map((n) => [n.id, n]));
  const sequence = course.pack.units.flatMap((u) => u.nodeIds).map((id) => byId.get(id)!).filter(Boolean);
  const next: PackNode | undefined = sequence.find((n) => !done.has(n.id) && unlocked(n, done));
  return { profile, course: { slug, ...course }, state, done, sequence, next } as const;
});
export type Dashboard = Awaited<ReturnType<typeof dashboard>>;

export const href = (slug: string, nodeId: string) => `/elevate/learn/${slug}/${nodeId}`;

/** Singapore calendar day of a timestamp, as YYYY-MM-DD. */
export const sgDay = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);

/** Sorted more than two days ago. */
export const isStale = (d: Date) => Date.now() - d.getTime() > 2 * 86400_000;
export const weekAgo = () => new Date(Date.now() - 7 * 86400_000);
/** The last seven Singapore days, oldest first. */
export const lastSevenDays = () => Array.from({ length: 7 }, (_, k) => sgDay(new Date(Date.now() - (6 - k) * 86400_000)));

/** Days this week with at least one answer. ponytail: stand-in until el_streaks (task 5.3). */
export const activeDays = cache(async (userId: string) => {
  const since = weekAgo();
  const rows = await db.select({ at: elAttempts.createdAt }).from(elAttempts).where(and(eq(elAttempts.userId, userId), gte(elAttempts.createdAt, since)));
  return new Set(rows.map((r) => sgDay(r.at)));
});

export async function savedLayouts(userId: string, cls: ClassId) {
  const rows = await db.select().from(elLayouts).where(and(eq(elLayouts.userId, userId), eq(elLayouts.class, cls)));
  return Object.fromEntries(rows.map((r) => [r.breakpoint, r.layout as LayoutItem[]])) as Partial<Record<Breakpoint, LayoutItem[]>>;
}
