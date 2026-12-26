import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Built on first use, for the same reason as the database client: `next build`
 * imports route modules to read their config, and `Redis.fromEnv()` throws at
 * module scope when the build machine has no Upstash credentials.
 */

/**
 * Limits are keyed by Clerk user id, never by IP: an NTU lecture hall shares
 * egress addresses, so an IP-keyed limit would throttle the whole room at once.
 */
const LIMITS = {
  run: { limit: 10, window: "1 m" },
  submit: { limit: 5, window: "1 m" },
  // The one IP-keyed limit, applied only when a guest joins in `none` mode. It
  // has to admit a whole lecture hall behind one egress address, so it only
  // stops scripted floods of leaderboard names, not a busy room.
  guest: { limit: 30, window: "10 m" },
  rename: { limit: 5, window: "1 m" },
  // Beyond Binary matching, per user. There is no outside quota to protect, only our own database.
  match: { limit: 20, window: "1 m" },
  profile: { limit: 10, window: "1 m" },
  chat: { limit: 10, window: "1 m" },
  message: { limit: 12, window: "1 m" },
  report: { limit: 5, window: "10 m" },
} as const;

export type LimitName = keyof typeof LIMITS;

let client: Redis | null = null;

/** The shared Upstash client, created on first use. */
export function redis(): Redis {
  client ??= Redis.fromEnv();
  return client;
}

const limiters = new Map<LimitName, Ratelimit>();

function limiterFor(name: LimitName): Ratelimit {
  const existing = limiters.get(name);
  if (existing) return existing;

  const { limit, window } = LIMITS[name];
  const created = new Ratelimit({
    redis: redis(),
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix: `rl:${name}`,
    analytics: false,
  });
  limiters.set(name, created);
  return created;
}

/**
 * Matching must never run without a limit, because there it is people who get flooded, not a judge. If Upstash
 * cannot be reached, each server counts for itself.
 */
const STRICT = new Set<LimitName>(["match", "profile", "chat", "message", "report"]);
const counts = new Map<string, { n: number; until: number }>();
function countHere(name: LimitName, userId: string): boolean {
  const { limit, window } = LIMITS[name];
  const now = Date.now();
  if (counts.size > 5000) for (const [k, c] of counts) if (c.until <= now) counts.delete(k);
  const key = `${name}:${userId}`;
  const c = counts.get(key);
  if (!c || c.until <= now) {
    counts.set(key, { n: 1, until: now + parseInt(window) * 60_000 });
    return true;
  }
  return ++c.n <= limit;
}

/**
 * Upstash's free tier has no SLA, and an unguarded `limit()` call throws
 * straight past the route's error mapping into Next's default error response.
 * A participant would see an untyped 500 instead of the app's error contract.
 *
 * Fails open on purpose for the IDE (matching counts for itself instead, see above): during an event the limiter protects the judge from
 * accidental hammering, not from an attacker, so a brief Upstash outage should
 * not stop anybody submitting.
 */
export async function withinLimit(name: LimitName, userId: string): Promise<boolean> {
  try {
    const { success } = await limiterFor(name).limit(userId);
    return success;
  } catch {
    return STRICT.has(name) ? countHere(name, userId) : true;
  }
}
