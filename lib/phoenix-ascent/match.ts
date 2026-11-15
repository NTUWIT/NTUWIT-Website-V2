/**
 * Deterministic, prompt-scoped answer matching. Pure: asserted directly by
 * scripts/check-phoenix-ascent.ts.
 *
 * Symbols are meaningful (C, C++, C#, .NET, ==, ===), so only spaces, hyphens
 * and underscores are ignored; nothing is stemmed or compared semantically. Typos get a suggestion only, never points.
 */
import type { Prompt } from "./content-schema";

export const MAX_INPUT = 120;

export function normalize(input: string): string {
  return input.slice(0, MAX_INPUT).normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
}

/** Optimal string alignment distance: Levenshtein plus adjacent transposition. */
export function osaDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

export type MatchResult =
  | { kind: "exact"; answerId: string }
  | { kind: "suggest"; answerId: string }
  | { kind: "none" };

const ALPHA = /^\p{L}+$/u;
const MIN_FUZZY = 4;

/** Spaces, hyphens and underscores never change which answer was meant. */
const squash = (name: string) => name.replace(/[\s_-]/g, "");

// ponytail: the index is rebuilt per call; at ≤2000 answers a prompt this is
// microseconds. Cache by prompt id if catalogues grow by orders of magnitude.
function index(prompt: Prompt) {
  const names = new Map<string, string>();
  // Squashed forms; null where two answers squash alike.
  const loose = new Map<string, string | null>();
  for (const answer of prompt.answers) {
    for (const name of [answer.label, ...answer.aliases]) {
      const n = normalize(name);
      names.set(n, answer.id);
      const key = squash(n);
      loose.set(key, loose.has(key) && loose.get(key) !== answer.id ? null : answer.id);
    }
  }
  return { names, loose };
}

export function match(prompt: Prompt, input: string): MatchResult {
  const needle = normalize(input);
  if (!needle) return { kind: "none" };
  const { names, loose } = index(prompt);
  const exact = names.get(needle) ?? loose.get(squash(needle));
  if (exact) return { kind: "exact", answerId: exact };

  const key = squash(needle);
  if (!ALPHA.test(key) || key.length < MIN_FUZZY) return { kind: "none" };

  // Best distance per canonical answer, so an answer's own aliases never tie
  // with each other.
  const best = new Map<string, number>();
  for (const [name, id] of loose) {
    if (!id || !ALPHA.test(name) || name.length < MIN_FUZZY) continue;
    const dist = osaDistance(key, name);
    const allowed = dist === 1 || (dist === 2 && name.length >= 10 && 1 - dist / Math.max(name.length, key.length) >= 0.85);
    if (!allowed) continue;
    best.set(id, Math.min(best.get(id) ?? Infinity, dist));
  }
  const ranked = [...best].sort((a, b) => a[1] - b[1]);
  const [first, second] = ranked;
  if (!first) return { kind: "none" };
  // Distance 1 must be unique; distance 2 needs the runner-up two edits farther.
  const gap = first[1] === 1 ? 1 : 2;
  if (second && second[1] - first[1] < gap) return { kind: "none" };
  return { kind: "suggest", answerId: first[0] };
}
