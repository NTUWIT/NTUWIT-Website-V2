import type { ClassId, Modifiers, Temperature } from "@/lib/elevate/classes";

/**
 * Question bank, version 2. Class tags are for scoring only: the client gets
 * `publicBank()`, which drops them. Edit an option's text freely; change its
 * class and `check-elevate-quiz` will tell you if the design is broken.
 *
 * Writing rules (checked where a machine can): every option must be a way a
 * capable person really does handle the situation, so none is the "right"
 * answer; the situation must not dictate a method (a leaflet in the box, a
 * recipe on the packet); ask about what the learner did or would do, not what
 * they admire; keep options in one question to a similar length and tone.
 */
export const BANK_VERSION = 2;

type Opt<T> = { id: string; text: string; value: T };
export type Scenario = { id: string; kind: "scenario"; title: string; options: Opt<ClassId>[] };
export type Interlude = { id: string; kind: "modifier"; key: keyof Modifiers; title: string; options: Opt<string>[] };
export type TempQ = { id: string; kind: "temperature"; title: string; options: Opt<Temperature>[] };
export type Question = Scenario | Interlude | TempQ;

const S = (id: string, title: string, ...opts: [ClassId, string][]): Scenario => ({
  id,
  kind: "scenario",
  title,
  options: opts.map(([value, text], n) => ({ id: `${id}-${n + 1}`, text, value })),
});
const M = (id: string, key: keyof Modifiers, title: string, ...opts: [string, string][]): Interlude => ({
  id,
  kind: "modifier",
  key,
  title,
  options: opts.map(([value, text], n) => ({ id: `${id}-${n + 1}`, text, value })),
});

export const T0: TempQ = {
  id: "t0",
  kind: "temperature",
  title: "How does coding feel right now?",
  options: [
    { id: "t0-1", text: "Never tried it", value: "never-tried" },
    { id: "t0-2", text: "Tried it and got stuck", value: "got-stuck" },
    { id: "t0-3", text: "Fine with the basics", value: "basics" },
    { id: "t0-4", text: "Comfortable", value: "comfortable" },
  ],
};

export const ROUND_1: Scenario[] = [
  S("q1", "Think of the last app or tool you had to get good at quickly. How did you actually get going?",
    ["builder", "I worked through its getting-started tour in order."],
    ["tinkerer", "I clicked around until I saw how things behaved."],
    ["puzzler", "I picked one real task and worked out how to do it."],
    ["collaborator", "I got someone who used it to figure it out with me."]),
  S("q2", "You have one evening to get your head around a topic everyone else seems to know already.",
    ["watcher", "Find a clear talk and let someone walk me through it."],
    ["scribe", "Read a good write-up and make my own notes."],
    ["puzzler", "Find practice questions and learn from the ones I miss."],
    ["collaborator", "Get a friend who knows it on a call and talk it over."]),
  S("q3", "You borrow a camera with far more settings than you need, and have a week to take decent photos.",
    ["watcher", "Watch a few people use one and explain their settings."],
    ["scribe", "Read up on the settings that matter and jot the key ones down."],
    ["builder", "Follow a beginner's guide that sets it up one step at a time."],
    ["tinkerer", "Take lots of shots, changing one setting each time."]),
  S("q4", "Your first day on a new campus, with an hour before your first class.",
    ["visualiser", "Study the campus map until the layout makes sense."],
    ["scribe", "Read the building guide and note where my rooms are."],
    ["tinkerer", "Walk around and find my way by exploring."],
    ["collaborator", "Find a classmate and explore it together."]),
  S("q5", "A new strategy game, and ten minutes before your first round. How do you spend them?",
    ["visualiser", "Looking over the board until I see how it all fits together."],
    ["scribe", "Reading the rules and noting the ones that seem to matter."],
    ["builder", "Running through the sample turn on the quick-start card."],
    ["puzzler", "Studying how scoring works and planning a way to win."]),
  S("q6", "Think of something tricky you finally understood. What made it click?",
    ["visualiser", "Seeing it drawn out as a diagram."],
    ["watcher", "Hearing someone explain it a different way."],
    ["tinkerer", "Changing something and seeing what happened."],
    ["puzzler", "Working at a problem until I got it on my own."]),
  S("q7", "You are taking over a club role from someone. What would you most want from them?",
    ["visualiser", "A one-page picture of how everything connects."],
    ["watcher", "To shadow them while they do it once."],
    ["builder", "A checklist for my first few tasks."],
    ["collaborator", "To work through the first few weeks together."]),
];

export const INTERLUDE: Interlude[] = [
  M("m1", "structure", "Map or footsteps?", ["map", "See the whole route first"], ["steps", "Show me the next step"]),
  M("m2", "company", "Lantern or bonfire?", ["lantern", "On my own"], ["bonfire", "With others"]),
  M("m3", "pace", "Sprint or stroll?", ["sprint", "A few minutes most days"], ["stroll", "A longer sitting, less often"]),
];

export const ROUND_2: Scenario[] = [
  S("q8", "Your first web page shows a blank white screen. What do you do first?",
    ["builder", "Retrace the tutorial's steps to find the one I missed."],
    ["tinkerer", "Change one thing at a time until something appears."],
    ["puzzler", "Read the error and reason out what it is telling me."],
    ["collaborator", "Look at it with someone and talk it through."]),
  S("q9", "Someone explains recursion and it does not land. What do you try next?",
    ["watcher", "A different person explaining it, ideally on video."],
    ["scribe", "Reading about it and writing it out in my own words."],
    ["puzzler", "Five small problems, in order of difficulty."],
    ["collaborator", "Asking them to work one example with me."]),
  S("q10", "A free Saturday to start learning Git. Which would you pick?",
    ["watcher", "A well-reviewed video course."],
    ["scribe", "A good written tutorial, with my own notes."],
    ["builder", "A guided lab that tells me what to type next."],
    ["tinkerer", "A throwaway folder and a lot of trying commands."]),
  S("q11", "A month later, which notes would you still go back to?",
    ["visualiser", "A sketch with arrows."],
    ["scribe", "A written summary in my own words."],
    ["tinkerer", "A scratch file of things I tried."],
    ["collaborator", "The chat where we figured it out."]),
  S("q12", "Someone hands you working code you do not understand. Where do you start?",
    ["visualiser", "Sketch what calls what."],
    ["scribe", "Read it top to bottom with the docs open."],
    ["builder", "Retype it line by line, running each bit."],
    ["puzzler", "Predict what it prints, then check."]),
  S("q13", "One workshop slot left. Which title do you sign up for?",
    ["visualiser", "“How the internet works, in pictures”"],
    ["watcher", "“Live: watch an app get built from scratch”"],
    ["tinkerer", "“Break this app: a sandbox hour”"],
    ["puzzler", "“Ten puzzles, no lecture”"]),
  S("q14", "You are about to start your first real project. What would help you begin?",
    ["visualiser", "Seeing the whole plan on one page."],
    ["watcher", "Watching someone build something similar first."],
    ["builder", "A guide that takes me through it in order."],
    ["collaborator", "A partner to build it with."]),
];

/** Ceremony order: T0, Q1–Q7, M1–M3, Q8–Q14. */
export const BANK: Question[] = [T0, ...ROUND_1, ...INTERLUDE, ...ROUND_2];

/** What the browser gets: no class tags on scenario options. */
export function publicBank() {
  return BANK.map((q) => ({
    id: q.id,
    kind: q.kind,
    title: q.title,
    options: q.options.map((o) => ({ id: o.id, text: o.text })),
  }));
}
export type PublicQuestion = ReturnType<typeof publicBank>[number];
