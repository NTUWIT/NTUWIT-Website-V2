import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elNotes } from "@/lib/db/schema";

export type NoteRow = typeof elNotes.$inferSelect;

/** Every query is scoped to the author: another learner's id simply is not found. */
export const mine = (userId: string, id: string) => and(eq(elNotes.userId, userId), eq(elNotes.id, id));

export async function nodeNote(userId: string, slug: string, nodeId: string) {
  const [row] = await db.select().from(elNotes).where(and(eq(elNotes.userId, userId), eq(elNotes.slug, slug), eq(elNotes.nodeId, nodeId)));
  return row ?? null;
}

export async function getNote(userId: string, id: string) {
  const [row] = await db.select().from(elNotes).where(mine(userId, id));
  return row ?? null;
}

export const listNotes = (userId: string) => db.select().from(elNotes).where(eq(elNotes.userId, userId)).orderBy(desc(elNotes.updatedAt));
export const freeNotes = (userId: string) => db.select().from(elNotes).where(and(eq(elNotes.userId, userId), isNull(elNotes.nodeId))).orderBy(desc(elNotes.updatedAt));

type B = { type?: string; props?: Record<string, unknown>; content?: unknown; children?: B[] };
const text = (c: unknown): string => (typeof c === "string" ? c : Array.isArray(c) ? c.map((x) => (typeof x === "object" && x && "text" in x ? String((x as { text: unknown }).text) : "")).join("") : "");

/** "Question for later" blocks across every note, for the dashboard list. */
export function questions(notes: NoteRow[]) {
  const out: { noteId: string; slug: string | null; nodeId: string | null; text: string }[] = [];
  const walk = (n: NoteRow, bs: B[]) => {
    for (const b of bs) {
      if (b.type === "question") { const t = text(b.content).trim(); if (t) out.push({ noteId: n.id, slug: n.slug, nodeId: n.nodeId, text: t }); }
      if (b.children?.length) walk(n, b.children);
    }
  };
  for (const n of notes) walk(n, n.doc as B[]);
  return out;
}
