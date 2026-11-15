import { z } from "zod";

import { fail, ok } from "@/lib/errors";
import { ensureIdentity, readIdentity } from "@/lib/phoenix-ascent/identity";
import { MAX_INPUT } from "@/lib/phoenix-ascent/match";
import { TIER_IDS } from "@/lib/phoenix-ascent/scoring";
import * as game from "@/lib/phoenix-ascent/service";
import { withinLimit } from "@/lib/ratelimit";

/**
 * Every Phoenix Ascent endpoint, dispatched on the last path segment. The
 * client is never trusted with time, matching or points: it sends what the
 * player typed and renders what comes back.
 */

type Ctx = { params: Promise<{ action: string }> };

const key = z.string().min(8).max(64);
const runId = z.uuid();
const bodies = {
  run: z.object({ mode: z.enum(["daily", "practice"]) }),
  round: z.object({ runId }),
  answer: z.object({ runId, idx: z.number().int().min(0).max(6), input: z.string().max(MAX_INPUT), key }),
  confirm: z.object({ runId, token: z.string().max(1000), raw: z.string().max(MAX_INPUT), key }),
  skip: z.object({ runId, idx: z.number().int().min(0).max(6), key }),
  report: z.object({ runId, promptId: z.string().max(60), text: z.string().trim().min(1).max(60) }),
};

/** Same-origin only: a browser always sends Origin on a cross-site POST. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function GET(request: Request, { params }: Ctx) {
  const { action } = await params;
  const url = new URL(request.url);
  const now = new Date();
  const identity = await readIdentity();

  try {
    if (action === "today") return ok({ ...(await game.today(identity, now)), now: now.toISOString() });

    if (!identity) return fail("UNAUTHENTICATED");
    const parsedId = runId.safeParse(url.searchParams.get("run"));
    if (!parsedId.success) return fail("INVALID");
    const run = await game.ownedRun(parsedId.data, identity);
    if (!run) return fail("NOT_FOUND");

    if (action === "results") return ok({ run: await game.results(run, now), now: now.toISOString() });
    if (action === "distribution") return ok({ distribution: await game.distribution(run, now) });

    if (action === "answers") {
      const filter = z
        .object({
          prompt: z.string().max(60),
          tier: z.enum(TIER_IDS).optional(),
          q: z.string().max(MAX_INPUT).optional(),
          cursor: z.coerce.number().int().min(0).default(0),
        })
        .safeParse(Object.fromEntries(url.searchParams));
      if (!filter.success) return fail("INVALID");
      const page = await game.answerPage(run, filter.data.prompt, filter.data, now);
      return page ? ok(page) : fail("FORBIDDEN");
    }
    return fail("NOT_FOUND");
  } catch (error) {
    console.error(`phoenix-ascent GET ${action}`, error);
    return fail("INTERNAL");
  }
}

export async function POST(request: Request, { params }: Ctx) {
  const { action } = await params;
  if (!(action in bodies)) return fail("NOT_FOUND");
  if (!sameOrigin(request)) return fail("FORBIDDEN");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("INVALID");
  }
  const now = new Date();

  try {
    if (action === "run") {
      const body = bodies.run.safeParse(raw);
      if (!body.success) return fail("INVALID");
      const identity = await ensureIdentity();
      if (!identity) return fail("INTERNAL");
      if (!(await withinLimit("pa-answer", identity))) return fail("RATE_LIMITED");
      const run = await game.startRun(identity, body.data.mode, now);
      return run ? ok({ run, now: now.toISOString() }) : fail("NOT_FOUND");
    }

    const identity = await readIdentity();
    if (!identity) return fail("UNAUTHENTICATED");
    const limit = action === "report" ? "pa-report" : "pa-answer";
    if (!(await withinLimit(limit, identity))) return fail("RATE_LIMITED");

    const target = z.object({ runId }).safeParse(raw);
    if (!target.success) return fail("INVALID");
    const run = await game.ownedRun(target.data.runId, identity);
    if (!run) return fail("NOT_FOUND");
    const stamp = { now: now.toISOString() };

    switch (action) {
      case "round": {
        return ok({ run: await game.startRound(run, now), ...stamp });
      }
      case "answer": {
        const body = bodies.answer.safeParse(raw);
        if (!body.success) return fail("INVALID");
        return ok({ ...(await game.answer(run, body.data.idx, body.data.input, body.data.key, now)), ...stamp });
      }
      case "confirm": {
        const body = bodies.confirm.safeParse(raw);
        if (!body.success) return fail("INVALID");
        const result = await game.confirm(run, body.data.token, body.data.raw, body.data.key, now);
        return result ? ok({ ...result, ...stamp }) : fail("INVALID");
      }
      case "skip": {
        const body = bodies.skip.safeParse(raw);
        if (!body.success) return fail("INVALID");
        return ok({ run: await game.skip(run, body.data.idx, body.data.key, now), ...stamp });
      }
      case "report": {
        const body = bodies.report.safeParse(raw);
        if (!body.success) return fail("INVALID");
        return (await game.reportMissing(run, body.data.promptId, body.data.text, now)) ? ok({}) : fail("FORBIDDEN");
      }
    }
    return fail("NOT_FOUND");
  } catch (error) {
    console.error(`phoenix-ascent POST ${action}`, error);
    return fail("INTERNAL");
  }
}
