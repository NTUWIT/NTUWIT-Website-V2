import { and, eq, gte, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db/client";
import { elAttempts } from "@/lib/db/schema";
import { fail, ok } from "@/lib/errors";
import { activity, award } from "@/lib/elevate/activity";
import { elevateRoute } from "@/lib/elevate/api";
import { SESSION_XP_AT } from "@/lib/elevate/review";
import { sgToday } from "@/lib/elevate/streak";

const body = z.object({ action: z.literal("complete"), itemIds: z.array(z.string().max(120)).min(SESSION_XP_AT).max(10) });

/**
 * Closes a review session. Answers already went through /api/elevate/attempt
 * (which reschedules each card); this only checks that five of them really
 * happened in the last hour, then pays the session XP and counts the day.
 */
export async function POST(request: Request) {
  const guard = await elevateRoute(request, "el-attempt");
  if ("denied" in guard) return guard.denied;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("INVALID");
  const ids = [...new Set(parsed.data.itemIds)];

  const rows = await db.selectDistinct({ itemId: elAttempts.itemId }).from(elAttempts)
    .where(and(eq(elAttempts.userId, guard.userId), inArray(elAttempts.itemId, ids), gte(elAttempts.createdAt, new Date(Date.now() - 3600_000))));
  if (rows.length < SESSION_XP_AT) return fail("INVALID");

  await award(guard.userId, "review", `${sgToday()}:${[...ids].sort().join(",")}`);
  const { newStreak } = await activity(guard.userId, "review");
  return ok({ newStreak });
}
