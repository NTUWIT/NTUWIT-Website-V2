import { z } from "zod";
import { EMPTY_QUERY, isEmptyQuery, WORD_MAX, type Query } from "@/lib/beyond-binary/match/catalog";

/**
 * Past searches, kept in this browser and nowhere else. Only the words are kept, never who was found, so
 * opening one looks again and nobody who has since hidden themselves can turn up.
 */
const KEY = (userId: string) => `bb-searches-${userId}`;
const MAX = 20;
export type Saved = { id: number; query: Query };

const words = z.array(z.string().max(WORD_MAX)).max(8);
const shape = z.array(z.object({ id: z.number().int(), query: z.object({ roles: words, skills: words, traits: words, track: z.string().max(20).nullable() }) }));

export function readSearches(userId: string): Saved[] {
  try {
    const found = shape.safeParse(JSON.parse(localStorage.getItem(KEY(userId)) ?? "[]"));
    return found.success ? found.data.filter((s) => !isEmptyQuery({ ...EMPTY_QUERY, ...s.query })).slice(0, MAX) : [];
  } catch {
    return []; // private windows and full disks simply do not remember
  }
}

export function keepSearches(userId: string, all: Saved[]) {
  try {
    if (all.length) localStorage.setItem(KEY(userId), JSON.stringify(all.slice(0, MAX).map(({ id, query }) => ({ id, query }))));
    else localStorage.removeItem(KEY(userId));
  } catch {}
}

export function forgetSearches(userId: string) {
  keepSearches(userId, []);
  keepOpen(null);
}

/** Which search was open, for this tab only, so a refresh comes back to it. */
const OPEN = "bb-search-open";
export function keepOpen(id: number | null) {
  try {
    if (id === null) sessionStorage.removeItem(OPEN);
    else sessionStorage.setItem(OPEN, String(id));
  } catch {}
}
export function readOpen(): number | null {
  try {
    return Number(sessionStorage.getItem(OPEN)) || null;
  } catch {
    return null;
  }
}
