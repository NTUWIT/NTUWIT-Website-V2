import { CLASS_IDS, type ClassId } from "@/lib/elevate/classes";

export const OFFER_AFTER_DAYS = 14;

/**
 * After 14 days, if what the learner actually opens disagrees with their
 * class (one other rendition is at least half of all they finished, and at
 * least three), offer that class once. One click, and reversible.
 */
export function offerFor(p: { class: ClassId | null; sortedAt: Date | null; offerAt: Date | null }, renditionsDone: ClassId[][], now = new Date()): ClassId | null {
  if (!p.class || !p.sortedAt || p.offerAt) return null;
  if (now.getTime() - p.sortedAt.getTime() < OFFER_AFTER_DAYS * 86400_000) return null;
  const counts = new Map<ClassId, number>(CLASS_IDS.map((c) => [c, 0]));
  let total = 0;
  for (const list of renditionsDone) for (const c of list) { counts.set(c, counts.get(c)! + 1); total += 1; }
  const [top, n] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
  return top !== p.class && n >= 3 && n / total >= 0.5 ? top : null;
}
