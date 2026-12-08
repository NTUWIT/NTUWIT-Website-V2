import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db/client";
import { elNotes } from "@/lib/db/schema";
import { fail, ok } from "@/lib/errors";
import { award } from "@/lib/elevate/activity";
import { elevateRoute } from "@/lib/elevate/api";
import { enrolment } from "@/lib/elevate/loader";
import { getNote, mine, nodeNote } from "@/lib/elevate/notes";

const id = z.uuid();
const doc = z.array(z.unknown()).max(2000).refine((d) => JSON.stringify(d).length <= 200_000, "too large");
const body = z.discriminatedUnion("action", [
  // base: the updatedAt this tab loaded; null when the tab thinks the note does not exist yet.
  z.object({ action: z.literal("save"), id: id.optional(), slug: z.string().max(80).optional(), nodeId: z.string().max(80).optional(), title: z.string().max(200).default(""), doc, base: z.iso.datetime().nullable() }),
  z.object({ action: z.literal("delete"), id }),
]);

/** GET ?id= or ?slug=&nodeId= → the author's note, or null. */
export async function GET(request: Request) {
  const guard = await elevateRoute(request);
  if ("denied" in guard) return guard.denied;
  const q = new URL(request.url).searchParams;
  const noteId = q.get("id");
  if (noteId) {
    if (!id.safeParse(noteId).success) return fail("INVALID");
    const n = await getNote(guard.userId, noteId);
    return n ? ok({ note: n }) : fail("NOT_FOUND");
  }
  const slug = q.get("slug"), nodeId = q.get("nodeId");
  if (!slug || !nodeId) return fail("INVALID");
  return ok({ note: await nodeNote(guard.userId, slug, nodeId) });
}

export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-note");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const b = parsed.data;
  const userId = guard.userId;

  if (b.action === "delete") {
    const gone = await db.delete(elNotes).where(mine(userId, b.id)).returning({ id: elNotes.id });
    return gone.length ? ok({}) : fail("NOT_FOUND");
  }

  // Millisecond timestamps set here, so the guard compares exactly what the client was given.
  const now = new Date();
  if (b.id) {
    if (!b.base) return fail("INVALID");
    const [row] = await db.update(elNotes).set({ title: b.title, doc: b.doc, updatedAt: now })
      .where(and(mine(userId, b.id), eq(elNotes.updatedAt, new Date(b.base)))).returning();
    if (row) return ok({ note: row });
    return (await getNote(userId, b.id)) ? fail("STALE") : fail("NOT_FOUND");
  }

  if (b.nodeId) {
    if (!b.slug || b.base) return fail("INVALID");
    const course = await enrolment(userId, b.slug);
    if (!course?.pack.nodes.some((n) => n.id === b.nodeId)) return fail("NOT_FOUND");
    const [row] = await db.insert(elNotes).values({ userId, slug: b.slug, nodeId: b.nodeId, title: b.title, doc: b.doc, updatedAt: now }).onConflictDoNothing().returning();
    if (!row) return fail("STALE"); // another tab created it first
    await award(userId, "note", `${b.slug}:${b.nodeId}`);
    return ok({ note: row });
  }

  const [row] = await db.insert(elNotes).values({ userId, slug: b.slug ?? null, nodeId: null, title: b.title, doc: b.doc, updatedAt: now }).returning();
  return ok({ note: row });
}
