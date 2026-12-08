import { z } from "zod";

import { db } from "@/lib/db/client";
import { elAttempts } from "@/lib/db/schema";
import { fail, JudgeError, ok } from "@/lib/errors";
import { LANGUAGES } from "@/lib/languages";
import { withinLimit } from "@/lib/ratelimit";
import { judgeCode } from "@/lib/elevate/code-item";
import { elevateRoute } from "@/lib/elevate/api";
import { enrolment, findItem } from "@/lib/elevate/loader";
import { mark } from "@/lib/elevate/mark";
import { activity, award, reviewCard } from "@/lib/elevate/activity";
import { settle } from "@/lib/elevate/progress";

export const maxDuration = 60; // code items wait on the judge

const body = z.object({
  slug: z.string().max(80),
  itemId: z.string().max(120),
  // Shape depends on the item type; mark() treats anything malformed as wrong.
  response: z.unknown().refine((v) => JSON.stringify(v ?? null).length <= 24_000),
  hinted: z.boolean().default(false),
  ms: z.number().int().min(0).max(3_600_000).optional(),
});
const codeResponse = z.object({ language: z.enum(LANGUAGES), source: z.string().min(1).max(20_000) });

/** Marks one answer. The key and explanation leave the server only after an answer. */
export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-attempt");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const { slug, itemId, response, hinted, ms } = parsed.data;

  const course = await enrolment(guard.userId, slug);
  const found = course && findItem(course.pack, itemId);
  if (!course || !found) return fail("NOT_FOUND");

  let correct: boolean;
  let tests: { passed: number; total: number } | undefined;
  if (found.item.type === "code") {
    // The judge is shared with the IDE, so code items also spend the run budget.
    const code = codeResponse.safeParse(response);
    if (!code.success) return fail("INVALID");
    if (!(await withinLimit("run", guard.userId))) return fail("RATE_LIMITED");
    try {
      const r = await judgeCode(found.item.problem, code.data.language, code.data.source);
      if (!r) return fail("NOT_FOUND");
      ({ correct } = r);
      tests = { passed: r.passed, total: r.total };
    } catch (e) {
      return fail(e instanceof JudgeError ? "JUDGE_UNAVAILABLE" : "INTERNAL");
    }
  } else correct = mark(found.item, response);
  await db.insert(elAttempts).values({ userId: guard.userId, versionId: course.versionId, itemId, correct, response: response ?? null, hinted, ms });
  const { state, changed } = await settle({ userId: guard.userId, versionId: course.versionId, nodeId: found.node.id }, found.node);
  await reviewCard(guard.userId, course.versionId, itemId, { correct, hinted, ms });
  let newStreak = false;
  if (changed) {
    await award(guard.userId, "check", found.node.id);
    if (state === "gold") await award(guard.userId, "firstTime", found.node.id);
    ({ newStreak } = await activity(guard.userId, "check"));
  }
  return ok({ correct, explanation: found.item.explanation, state, newStreak, tests });
}
