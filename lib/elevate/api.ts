import "server-only";

import { fail } from "@/lib/errors";
import { requireElevate } from "@/lib/auth";
import { withinLimit, type LimitName } from "@/lib/ratelimit";

/**
 * The guard every /api/elevate route (except cron) starts with. Returns the
 * session learner, or the Response to send. Order: flag, Origin on mutations,
 * rate limit, all before any read or write.
 */
export async function elevateRoute(
  request: Request,
  limit?: LimitName,
): Promise<{ userId: string } | { denied: Response }> {
  const userId = await requireElevate().catch(() => null);
  if (!userId) return { denied: fail("FORBIDDEN") };
  if (request.method !== "GET" && !sameOrigin(request)) return { denied: fail("FORBIDDEN") };
  if (limit && !(await withinLimit(limit, userId))) return { denied: fail("RATE_LIMITED") };
  return { userId };
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
