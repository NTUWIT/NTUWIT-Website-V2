import { CLASS_IDS, guidanceFor, type ClassId, type Modifiers, type Temperature } from "@/lib/elevate/classes";

import { BANK, type Question } from "./bank";

/** Answers are option ids keyed by question id. Display order never matters. */
export type Answers = Record<string, string>;

export type Scored = {
  scores: Record<ClassId, number>;
  /** Highest-scoring classes. One means a clear winner, more means the learner picks (hatstall). */
  contenders: ClassId[];
  hatstall: boolean;
  modifiers: Modifiers;
  temperature: Temperature | null;
};

const byId = new Map<string, Question>(BANK.map((q) => [q.id, q]));

function valueOf(questionId: string, optionId: string | undefined): string | null {
  return byId.get(questionId)?.options.find((o) => o.id === optionId)?.value ?? null;
}

/** 1 point per scenario choice, no weights. Unknown ids are ignored. */
export function score(answers: Answers): Scored {
  const scores = Object.fromEntries(CLASS_IDS.map((c) => [c, 0])) as Record<ClassId, number>;
  for (const q of BANK) {
    if (q.kind !== "scenario") continue;
    const v = valueOf(q.id, answers[q.id]) as ClassId | null;
    if (v) scores[v] += 1;
  }
  const ranked = [...CLASS_IDS].sort((a, b) => scores[b] - scores[a]);
  const top = scores[ranked[0]!];
  const tied = ranked.filter((c) => scores[c] === top);
  // Hatstall: top two within one point. Three or more at the top all go through.
  const contenders = tied.length >= 2 ? tied : scores[ranked[1]!] >= top - 1 ? ranked.slice(0, 2) : [ranked[0]!];

  return {
    scores,
    contenders,
    hatstall: contenders.length > 1,
    modifiers: {
      structure: (valueOf("m1", answers.m1) ?? "steps") as Modifiers["structure"],
      company: (valueOf("m2", answers.m2) ?? "bonfire") as Modifiers["company"],
      pace: (valueOf("m3", answers.m3) ?? "sprint") as Modifiers["pace"],
    },
    temperature: valueOf("t0", answers.t0) as Temperature | null,
  };
}

/**
 * The final result. `pick` resolves a hatstall and must be one of the
 * contenders; the second wing is the best remaining class.
 */
export function resolve(scored: Scored, pick?: ClassId): { primary: ClassId; second: ClassId; guidance: "more" | "less" } {
  const primary = pick && scored.contenders.includes(pick) ? pick : scored.contenders[0]!;
  const second = [...CLASS_IDS]
    .filter((c) => c !== primary)
    .sort((a, b) => scored.scores[b] - scored.scores[a] || CLASS_IDS.indexOf(a) - CLASS_IDS.indexOf(b))[0]!;
  return { primary, second, guidance: guidanceFor(scored.temperature ?? "got-stuck") };
}
