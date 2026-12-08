import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Signed links for unsubscribe and tone changes, so they work without signing in. */
const secret = () => {
  const s = process.env.CRON_SECRET;
  if (!s) throw new Error("CRON_SECRET is not set");
  return s;
};
export const sign = (userId: string) => createHmac("sha256", secret()).update(`elevate-email:${userId}`).digest("base64url");
export function verify(userId: string, token: string) {
  const a = Buffer.from(sign(userId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function emailLinks(origin: string, userId: string) {
  const q = (extra = "") => `?u=${encodeURIComponent(userId)}&t=${sign(userId)}${extra}`;
  return {
    unsubscribe: `${origin}/api/elevate/email${q()}`,
    gentle: `${origin}/api/elevate/email${q("&tone=gentle")}`,
    cheeky: `${origin}/api/elevate/email${q("&tone=cheeky")}`,
    off: `${origin}/api/elevate/email${q("&tone=off")}`,
  };
}
