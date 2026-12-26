import { hasWord, isBlock, labelOf, list, nearBy, wordOf, type Query } from "./catalog";
import type { FindResult, Match, ProfileInput, PublicProfile } from "./schema";

/**
 * Everything the matcher says, worked out from the same numbers it ranks by.
 * There is no language model here: the same request over the same profiles always gets the same answer.
 */

/** The score, out of 1. Weights must add up to 1; lib/match.ts uses them in SQL. */
export const WEIGHTS = { request: 0.8, tags: 0.2 } as const;

export type Scored = {
  person: PublicProfile;
  /** From 0 to 1, before weighting: how close the profile reads to the request, and the share of skills listed. */
  request: number;
  tags: number;
  /** How many people fit the request before the limit, not counting those already shown. */
  pool: number;
};

/**
 * Finds someone's own words inside what a person wrote about themselves, as whole words. Postgres and
 * JavaScript both read this pattern the same way. Null when every word is a block, since those are listed.
 */
export function mentionPattern(kind: "role" | "skill" | "trait", words: string[]): string | null {
  const own = words.filter((w) => !isBlock(kind, w)).map((w) => w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return own.length ? `(^|[^a-z0-9])(${own.join("|")})($|[^a-z0-9])` : null;
}

/** The words asked for that this person lists, or mentions. */
function hit(kind: "role" | "skill" | "trait", asked: string[], listed: string[], p: PublicProfile) {
  const wrote = `${p.tagline} ${p.about} ${p.building}`.toLowerCase();
  return asked.filter((w) => {
    if (hasWord(listed, w)) return true;
    const pattern = mentionPattern(kind, [w]);
    return pattern !== null && new RegExp(pattern).test(wrote);
  });
}

const skillNames = (ids: string[]) => list(ids.map((s) => wordOf("skill", s)));

export function toMatch({ person: p }: Scored, q: Query, me: ProfileInput): Match {
  const hits = { roles: hit("role", q.roles, p.roles, p), skills: hit("skill", q.skills, p.skills, p), traits: hit("trait", q.traits, p.traits, p) };
  const reasons: string[] = [];
  if (hits.roles.length) reasons.push(`Is ${list(hits.roles.map((r) => labelOf("role", r)))}`);
  if (hits.skills.length) reasons.push(`Knows ${skillNames(hits.skills)}`);
  // Nobody has to have written "Redis" for someone who knows SQL to be a good answer to it.
  for (const w of q.skills.filter((x) => !hasWord(hits.skills, x))) {
    const near = nearBy(w).filter((id) => p.skills.includes(id) && !hits.skills.includes(id));
    if (!near.length) continue;
    hits.skills.push(...near);
    reasons.push(`Knows ${skillNames(near)}, which is close to ${w}`);
  }
  if (hits.traits.length) reasons.push(`Is ${list(hits.traits.map((t) => labelOf("trait", t)))}`);
  if (!reasons.length) reasons.push("Their profile reads close to what you asked for");

  const shared = me.skills.filter((s) => hasWord(p.skills, s) && !hasWord(hits.skills, s)).slice(0, 3);
  if (shared.length) reasons.push(`You both know ${skillNames(shared)}`);
  if (p.track && p.track === me.track) reasons.push(`You are both joining ${labelOf("track", p.track)}`);
  return { person: p, hits, reasons };
}

const NUMBER = ["no", "one", "two", "three"];

export function resultReply(q: Query, matches: Match[], pool: number, seen: number): Omit<FindResult, "matches"> {
  const n = matches.length;
  const more = pool > seen + n;
  if (!n) return { more: false, reply: seen ? "That is everyone for now." : "Nobody is here yet. Check back soon." };
  const asked = q.roles.length + q.skills.length + q.traits.length > 0;
  const exact = matches.filter((m) => m.hits.roles.length + m.hits.skills.length + m.hits.traits.length > 0).length;
  if (asked && !exact) return { more, reply: "Nobody has written exactly that, so here is who comes closest." };
  return { more, reply: n === 1 ? "Here is someone who fits." : `Here are ${NUMBER[n] ?? n} people who fit${asked && exact < n ? ", best match first" : ""}.` };
}
