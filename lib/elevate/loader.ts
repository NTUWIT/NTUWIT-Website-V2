import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elCourseVersions, elEnrolments, elProgress } from "@/lib/db/schema";
import { publicItem } from "@/lib/elevate/mark";
import type { Pack, PackNode } from "@/lib/elevate/pack-schema";

/**
 * The only way course content reaches a page. Packs never ship to a client
 * whole: `publicNode` strips answer keys and explanations, which the attempt
 * route returns only after an answer.
 */

// Published versions are immutable, so caching by id is always correct.
// ponytail: unbounded per-process cache; fine for a handful of courses.
const cache = new Map<string, Pack>();

export async function versionContent(versionId: string): Promise<Pack | null> {
  const hit = cache.get(versionId);
  if (hit) return hit;
  const [row] = await db.select({ content: elCourseVersions.content }).from(elCourseVersions).where(eq(elCourseVersions.id, versionId));
  if (row) cache.set(versionId, row.content);
  return row?.content ?? null;
}

async function latest(slug: string) {
  const [row] = await db.select({ id: elCourseVersions.id, version: elCourseVersions.version }).from(elCourseVersions)
    .where(and(eq(elCourseVersions.slug, slug), isNull(elCourseVersions.withdrawnAt)))
    .orderBy(desc(elCourseVersions.version)).limit(1);
  return row ?? null;
}

export async function listCourses() {
  const rows = await db.select({ id: elCourseVersions.id, slug: elCourseVersions.slug, version: elCourseVersions.version }).from(elCourseVersions)
    .where(isNull(elCourseVersions.withdrawnAt)).orderBy(desc(elCourseVersions.version));
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.slug) && seen.add(r.slug));
}

/**
 * The version this learner is on, enrolling them on the newest if needed.
 * A newer version only takes over between units: when no unit is part-done.
 * Progress on nodes that still exist is carried across.
 */
export async function enrolment(userId: string, slug: string): Promise<{ versionId: string; pack: Pack } | null> {
  const newest = await latest(slug);
  const [current] = await db.select().from(elEnrolments).where(and(eq(elEnrolments.userId, userId), eq(elEnrolments.slug, slug)));

  if (!current) {
    if (!newest) return null;
    await db.insert(elEnrolments).values({ userId, slug, versionId: newest.id }).onConflictDoNothing();
    return { versionId: newest.id, pack: (await versionContent(newest.id))! };
  }

  const pack = await versionContent(current.versionId);
  if (!pack) return null;
  if (!newest || newest.id === current.versionId) return { versionId: current.versionId, pack };

  const progress = await db.select().from(elProgress).where(and(eq(elProgress.userId, userId), eq(elProgress.versionId, current.versionId)));
  const done = new Set(progress.filter((p) => p.state !== "open").map((p) => p.nodeId));
  const touched = new Set(progress.map((p) => p.nodeId));
  const midUnit = pack.units.some((u) => u.nodeIds.some((n) => touched.has(n)) && !u.nodeIds.every((n) => done.has(n)));
  if (midUnit) return { versionId: current.versionId, pack };

  const next = (await versionContent(newest.id))!;
  const keep = new Set(next.nodes.map((n) => n.id));
  const carried = progress.filter((p) => keep.has(p.nodeId)).map((p) => ({ ...p, versionId: newest.id }));
  await db.batch([
    db.update(elEnrolments).set({ versionId: newest.id }).where(and(eq(elEnrolments.userId, userId), eq(elEnrolments.slug, slug))),
    ...(carried.length ? [db.insert(elProgress).values(carried).onConflictDoNothing()] : []),
  ] as unknown as Parameters<typeof db.batch>[0]);
  return { versionId: newest.id, pack: next };
}

/** A node for the player: everything but the keys. */
export function publicNode(node: PackNode) {
  return { ...node, check: node.check.map(publicItem) };
}
export type PublicNode = ReturnType<typeof publicNode>;

export function findItem(pack: Pack, itemId: string) {
  for (const n of pack.nodes) {
    const item = n.check.find((i) => i.id === itemId);
    if (item) return { node: n, item };
  }
  return null;
}

/** Locked is derived, never stored: a node opens when all its prerequisites are done. */
export function unlocked(node: PackNode, done: Set<string>) {
  return node.prerequisites.every((p) => done.has(p));
}
