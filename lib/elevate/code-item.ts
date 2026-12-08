import "server-only";

import { getAllTests, getProblemBySlug } from "@/lib/db/queries";
import type { Language } from "@/lib/languages";
import { starterCodeFor } from "@/lib/problems/starter";
import { runTests } from "@/lib/judge/runner";

/** Starter code per language for a code item's problem, or null if the slug is unknown. */
export async function codeStarter(slug: string): Promise<Partial<Record<Language, string>> | null> {
  const p = await getProblemBySlug(slug).catch(() => null);
  return p ? { ...starterCodeFor(p.signature), ...p.starterCode } : null;
}

/**
 * Marks a code item with the existing judge against every test, hidden ones
 * included. Only counts come back: hidden test data never leaves the server.
 * Throws JudgeError when the judge is down.
 */
export async function judgeCode(slug: string, language: Language, source: string) {
  const p = await getProblemBySlug(slug);
  if (!p) return null;
  const tests = await getAllTests(p.id);
  if (!tests.length) return null;
  const r = await runTests({ language, source, signature: p.signature, tests, revealActual: false, timeLimitMs: p.timeLimitMs, memoryLimitKb: p.memoryLimitKb });
  return { correct: r.verdict === "accepted", verdict: r.verdict, passed: r.passedCount, total: r.totalCount };
}
