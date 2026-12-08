import { z } from "zod";

import { fail, ok } from "@/lib/errors";
import { elevateRoute } from "@/lib/elevate/api";
import { CLASS_IDS } from "@/lib/elevate/classes";
import { getProfile, saveSorting } from "@/lib/elevate/db";
import { BANK_VERSION } from "@/lib/elevate/quiz/bank";
import { resolve, score } from "@/lib/elevate/quiz/score";

const classId = z.enum(CLASS_IDS);
const body = z.object({
  // "score" reads only; "save" writes the session and the profile.
  action: z.enum(["score", "save"]),
  answers: z.record(z.string().max(8), z.string().max(12)).refine((a) => Object.keys(a).length <= 20),
  // Resolves a hatstall. Ignored unless it is one of the contenders.
  pick: classId.optional(),
  // The class the learner settles on at the reveal (override, skip or keep-old).
  chosen: classId.optional(),
});

/** Scoring lives here, so class tags never reach the browser. The user id comes from the session only. */
export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-quiz");
  if ("denied" in guard) return guard.denied;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const { action, answers, pick, chosen } = parsed.data;

  const scored = score(answers);
  const needsPick = scored.hatstall && !(pick && scored.contenders.includes(pick));
  const { primary, second, guidance } = resolve(scored, pick);

  if (action === "score") {
    const previous = (await getProfile(guard.userId))?.class ?? null;
    return ok(needsPick ? { hatstall: true, contenders: scored.contenders, previous } : { hatstall: false, primary, second, previous });
  }

  if (needsPick && !chosen) return fail("INVALID");
  await saveSorting({
    userId: guard.userId,
    bankVersion: BANK_VERSION,
    answers,
    scores: scored.scores,
    result: primary,
    chosen: chosen ?? primary,
    second,
    modifiers: scored.modifiers,
    guidance,
  });
  return ok({ class: chosen ?? primary });
}
