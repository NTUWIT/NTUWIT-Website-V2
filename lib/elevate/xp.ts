/** XP amounts and levels. Levels mark progress for the learner only; nothing is ranked. */
export const XP = {
  rendition: 5, // once per node per class
  check: 10, // passing a node's check
  firstTime: 5, // bonus when every item was right first time
  review: 5, // a five-item review session
  secondRendition: 3, // trying a second way into a node
  note: 2, // once per node
  milestone: 25,
} as const;
export type XpKind = keyof typeof XP;

export const LEVELS = [
  { name: "Ember", from: 0 },
  { name: "Spark", from: 100 },
  { name: "Flame", from: 300 },
  { name: "Blaze", from: 700 },
  { name: "Phoenix", from: 1500 },
] as const;

export function level(total: number) {
  const i = LEVELS.findLastIndex((l) => total >= l.from);
  const cur = LEVELS[i]!;
  const next = LEVELS[i + 1];
  return { name: cur.name, total, next: next?.name ?? null, toNext: next ? next.from - total : 0, progress: next ? (total - cur.from) / (next.from - cur.from) : 1 };
}
