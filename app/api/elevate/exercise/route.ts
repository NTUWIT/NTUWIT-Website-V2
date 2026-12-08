import { z } from "zod";

import { JudgeError, fail, ok } from "@/lib/errors";
import { elevateRoute } from "@/lib/elevate/api";
import { LANGUAGES } from "@/lib/languages";
import { MAX_OUTPUT_BYTES } from "@/lib/judge/limits";
import { execute } from "@/lib/judge/piston";

export const maxDuration = 60;

const body = z.object({
  language: z.enum(LANGUAGES),
  // The judge takes one source file; sandbox blocks for judge languages have one (validator).
  source: z.string().min(1).max(64_000),
});

/**
 * Free runs for Elevate sandboxes. Same runner and `run` limit as the IDE, but
 * no problem set and no session window: nothing is compared or scored.
 */
export async function POST(request: Request) {
  const guard = await elevateRoute(request, "run");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");

  try {
    const r = await execute({ ...parsed.data, stdin: "", timeLimitMs: 3_000, memoryLimitKb: 256_000 });
    const cut = (s: string) => (s.length > MAX_OUTPUT_BYTES ? `${s.slice(0, MAX_OUTPUT_BYTES)}\n(output cut short)` : s);
    return ok({ stdout: cut(r.stdout), stderr: cut(r.stderr), compileError: r.compileError, exitCode: r.exitCode, timedOut: r.signal === "SIGKILL" });
  } catch (e) {
    if (e instanceof JudgeError) return fail("JUDGE_UNAVAILABLE");
    throw e;
  }
}
