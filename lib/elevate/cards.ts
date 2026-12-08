import { z } from "zod";

import type { CardId, LayoutItem } from "@/lib/elevate/classes";

/**
 * The one card list: presets, the tray and the layout validator all read it.
 * Sizes are on the 12-column grid. Hero cards go down to 4x4 so any class's
 * hero can sit in the second-wing slot (decision in Package 3).
 */
export const CARDS: Record<CardId, { title: string; min: [number, number]; size: [number, number] }> = {
  continue: { title: "Continue", min: [4, 2], size: [4, 2] },
  path: { title: "Path", min: [4, 4], size: [4, 4] },
  "visual-lab": { title: "Visual lab", min: [4, 4], size: [8, 6] },
  "video-roadmap": { title: "Video roadmap", min: [4, 4], size: [8, 6] },
  reader: { title: "Reader", min: [4, 4], size: [8, 6] },
  "lab-manual": { title: "Lab manual", min: [4, 4], size: [8, 6] },
  sandbox: { title: "Sandbox", min: [4, 4], size: [8, 6] },
  puzzles: { title: "Puzzles", min: [4, 4], size: [6, 4] },
  cohort: { title: "Cohort", min: [4, 4], size: [6, 4] },
  streak: { title: "Streak", min: [2, 2], size: [2, 2] },
  phoenix: { title: "Phoenix", min: [2, 2], size: [2, 2] },
  review: { title: "Review", min: [3, 2], size: [4, 2] },
  notes: { title: "Notes", min: [3, 3], size: [4, 3] },
  ask: { title: "Ask", min: [3, 2], size: [4, 2] },
  project: { title: "Project", min: [4, 3], size: [4, 3] },
  emblem: { title: "Emblem", min: [2, 2], size: [2, 2] },
};
export const CARD_IDS = Object.keys(CARDS) as CardId[];

export const BREAKPOINTS = { lg: 1024, md: 720, sm: 480, xs: 0 } as const;
export const COLS = { lg: 12, md: 8, sm: 4, xs: 1 } as const;
export type Breakpoint = keyof typeof COLS;

/** Clamp to minimum sizes and the column count; drop unknown and duplicate cards. */
export function clampLayout(items: LayoutItem[], cols: number): LayoutItem[] {
  const seen = new Set<string>();
  return items.flatMap((it) => {
    const card = CARDS[it.i];
    if (!card || seen.has(it.i)) return [];
    seen.add(it.i);
    const scale = cols / 12;
    const minW = Math.min(cols, Math.max(1, Math.round(card.min[0] * scale)));
    const w = Math.min(cols, Math.max(minW, Math.round(it.w)));
    const h = Math.max(card.min[1], Math.round(it.h));
    return [{ i: it.i, w, h, x: Math.min(Math.max(0, Math.round(it.x)), cols - w), y: Math.max(0, Math.round(it.y)) }];
  });
}

/** The 12-column preset fitted to a narrower grid: proportional on 8, stacked on 4 and 1. */
export function fitPreset(items: LayoutItem[], bp: Breakpoint): LayoutItem[] {
  const cols = COLS[bp];
  if (bp === "lg") return clampLayout(items, cols);
  if (bp === "md") return clampLayout(items.map((it) => ({ ...it, x: Math.round((it.x * cols) / 12), w: Math.round((it.w * cols) / 12) })), cols);
  const ordered = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  let y = 0;
  return clampLayout(ordered.map((it) => {
    const item = { ...it, x: 0, y, w: cols };
    y += it.h;
    return item;
  }), cols);
}

export const layoutSchema = z.array(z.object({
  i: z.enum(CARD_IDS as [CardId, ...CardId[]]),
  x: z.number().int().min(0).max(24),
  y: z.number().int().min(0).max(500),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(24),
})).max(CARD_IDS.length);
