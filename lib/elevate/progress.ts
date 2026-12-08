import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elAttempts, elProgress } from "@/lib/db/schema";
import type { ClassId } from "@/lib/elevate/classes";
import type { PackNode } from "@/lib/elevate/pack-schema";

/**
 * Node states: locked (derived) → open (first visit) → done (every item has a
 * correct answer) → gold (every item right on the first try). Never downgraded.
 * ponytail: read-then-write on jsonb columns; two tabs racing can drop one
 * tick. Move to jsonb SQL operators if that ever shows up.
 */
type Key = { userId: string; versionId: string; nodeId: string };
const where = (k: Key) => and(eq(elProgress.userId, k.userId), eq(elProgress.versionId, k.versionId), eq(elProgress.nodeId, k.nodeId));

export async function nodeProgress(k: Key) {
  const [row] = await db.select().from(elProgress).where(where(k));
  return row ?? null;
}

export async function allProgress(userId: string, versionId: string) {
  return db.select().from(elProgress).where(and(eq(elProgress.userId, userId), eq(elProgress.versionId, versionId)));
}

/** Creates the row on first visit; exactly one row per user, version and node. */
export async function openNode(k: Key) {
  await db.insert(elProgress).values(k).onConflictDoNothing();
  return (await nodeProgress(k))!;
}

async function patch(k: Key, set: Partial<typeof elProgress.$inferInsert>) {
  await db.insert(elProgress).values({ ...k, ...set }).onConflictDoUpdate({ target: [elProgress.userId, elProgress.versionId, elProgress.nodeId], set });
}

export async function markRendition(k: Key, rendition: ClassId) {
  const row = await openNode(k);
  if (row.renditionsDone.includes(rendition)) return row.renditionsDone;
  const next = [...row.renditionsDone, rendition];
  await patch(k, { renditionsDone: next });
  return next;
}

export async function markVideo(k: Key, resource: string, seconds: number) {
  const row = await openNode(k);
  if ((row.videoMax[resource] ?? 0) < seconds) await patch(k, { videoMax: { ...row.videoMax, [resource]: seconds } });
}

export async function markLabStep(k: Key, stepId: string, ticked: boolean) {
  const row = await openNode(k);
  const steps = new Set(row.labSteps);
  if (ticked) steps.add(stepId);
  else steps.delete(stepId);
  await patch(k, { labSteps: [...steps] });
  return [...steps];
}

/** Recomputes done/gold from the attempt log after an answer. */
export async function settle(k: Key, node: PackNode) {
  // ponytail: `code` items need the judge (task 8.6); until then they do not gate completion.
  const ids = node.check.filter((i) => i.type !== "code").map((i) => i.id);
  const attempts = await db.select({ itemId: elAttempts.itemId, correct: elAttempts.correct }).from(elAttempts)
    .where(and(eq(elAttempts.userId, k.userId), eq(elAttempts.versionId, k.versionId), inArray(elAttempts.itemId, ids)))
    .orderBy(asc(elAttempts.createdAt));
  const first = new Map<string, boolean>();
  const solved = new Set<string>();
  for (const a of attempts) {
    if (!first.has(a.itemId)) first.set(a.itemId, a.correct);
    if (a.correct) solved.add(a.itemId);
  }
  const row = await openNode(k);
  if (!ids.every((id) => solved.has(id))) return { state: row.state, changed: false };
  const state = ids.every((id) => first.get(id)) || row.state === "gold" ? "gold" : "done";
  if (state !== row.state) await patch(k, { state, completedAt: row.completedAt ?? new Date() });
  return { state, changed: state !== row.state };
}
