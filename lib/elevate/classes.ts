/**
 * The seven learning classes. A class picks the door, not the house: it sets
 * what a learner sees first and what the dashboard leads with, nothing else.
 */

export const CLASS_IDS = ["visualiser", "watcher", "scribe", "builder", "tinkerer", "puzzler", "collaborator"] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export type CardId =
  | "continue" | "path" | "visual-lab" | "video-roadmap" | "reader" | "lab-manual" | "sandbox" | "puzzles"
  | "cohort" | "streak" | "phoenix" | "review" | "notes" | "ask" | "project" | "emblem";

export type LearningClass = {
  id: ClassId;
  name: string;
  /** "I get it when..." */
  when: string;
  hero: CardId;
  /** Crystal form, also the class's shape wherever it is shown. */
  form: string;
};

export const CLASSES: Record<ClassId, LearningClass> = {
  visualiser: { id: "visualiser", name: "Visualiser", when: "I can see it", hero: "visual-lab", form: "Flat radial compass" },
  watcher: { id: "watcher", name: "Watcher", when: "someone explains it", hero: "video-roadmap", form: "Concentric ripples" },
  scribe: { id: "scribe", name: "Scribe", when: "I read it and write it down", hero: "reader", form: "Tall quill" },
  builder: { id: "builder", name: "Builder", when: "I follow the steps and it works", hero: "lab-manual", form: "Symmetrical lotus" },
  tinkerer: { id: "tinkerer", name: "Tinkerer", when: "I poke it and see what breaks", hero: "sandbox", form: "Uneven shard burst" },
  puzzler: { id: "puzzler", name: "Puzzler", when: "I crack a problem myself", hero: "puzzles", form: "Faceted bud that unlocks" },
  collaborator: { id: "collaborator", name: "Collaborator", when: "we talk it through", hero: "cohort", form: "Seven small blooms" },
};

export type Modifiers = {
  structure: "map" | "steps";
  company: "lantern" | "bonfire";
  /** Sprint (a few minutes most days) or stroll (a longer sitting). */
  pace: "sprint" | "stroll";
};

/** T0, unscored. Sets starting guidance and the first week's tone. */
export const TEMPERATURES = ["never-tried", "got-stuck", "basics", "comfortable"] as const;
export type Temperature = (typeof TEMPERATURES)[number];
export const guidanceFor = (t: Temperature): "more" | "less" => (t === "never-tried" || t === "got-stuck" ? "more" : "less");

export type LayoutItem = { i: CardId; x: number; y: number; w: number; h: number };

// The one thing each class puts in its second row, beside the second wing.
const SECOND_ROW: Record<ClassId, { card: CardId; w: number }> = {
  visualiser: { card: "path", w: 4 },
  watcher: { card: "notes", w: 8 },
  scribe: { card: "notes", w: 4 },
  builder: { card: "project", w: 4 },
  tinkerer: { card: "puzzles", w: 4 },
  puzzler: { card: "review", w: 4 },
  collaborator: { card: "video-roadmap", w: 4 },
};

/**
 * The shared skeleton on 12 columns: hero 8x6 top left, continue and streak
 * top right, the second wing's hero 4x4 under it, then review, notes and ask.
 * The grid compacts upwards, so cards left out leave no holes.
 */
export function preset(primary: ClassId, second: ClassId, mods: Pick<Modifiers, "company">): LayoutItem[] {
  const hero = CLASSES[primary].hero;
  const row = SECOND_ROW[primary];
  const items: LayoutItem[] = [
    { i: hero, x: 0, y: 0, w: 8, h: 6 },
    { i: "continue", x: 8, y: 0, w: 4, h: 2 },
    { i: "streak", x: 8, y: 2, w: 2, h: 2 },
    { i: "phoenix", x: 10, y: 2, w: 2, h: 2 },
    { i: "review", x: 8, y: 4, w: 4, h: 2 },
    { i: CLASSES[second].hero, x: 0, y: 6, w: 4, h: 4 },
    { i: row.card, x: 4, y: 6, w: row.w, h: 4 },
    { i: "notes", x: 8, y: 6, w: 4, h: 3 },
    // A wide second-row card (Watcher's notes) takes the right column, so ask moves under the second wing.
    row.w > 4 ? { i: "ask", x: 0, y: 10, w: 4, h: 2 } : { i: "ask", x: 8, y: 9, w: 4, h: 2 },
  ];
  // Puzzler's enlarged review moves out of the top-right column.
  if (primary === "puzzler") items[4] = { i: "emblem", x: 8, y: 4, w: 4, h: 2 };
  const seen = new Set<CardId>();
  return items.filter(({ i }) => {
    if (seen.has(i)) return false;
    seen.add(i);
    // Company: Lantern learners get no cohort card unless it is their hero.
    return !(i === "cohort" && mods.company === "lantern" && hero !== "cohort");
  });
}
