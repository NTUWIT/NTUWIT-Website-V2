/**
 * HMAC signing for the game identity cookie and correction tokens:
 * `<base64url payload>.<base64url HMAC-SHA256>`. The `purpose` is mixed into
 * the MAC so a correction token can never pass as an identity, or vice versa.
 *
 * Only `node:crypto`, so the check script asserts it directly.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const MIN_SECRET_BYTES = 32;

type Purpose = "identity" | "suggest";

const usable = (secret: string | undefined): secret is string =>
  typeof secret === "string" && Buffer.byteLength(secret) >= MIN_SECRET_BYTES;

const mac = (purpose: Purpose, payload: string, secret: string) =>
  createHmac("sha256", secret).update(`${purpose}:${payload}`).digest();

export function sign(purpose: Purpose, value: string, secret: string | undefined): string | null {
  if (!usable(secret)) return null;
  const payload = Buffer.from(value).toString("base64url");
  return `${payload}.${mac(purpose, payload, secret).toString("base64url")}`;
}

/** The signed value, or null. Never throws. */
export function verify(purpose: Purpose, token: string | undefined, secret: string | undefined): string | null {
  if (!usable(secret) || !token) return null;
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  const given = Buffer.from(sig, "base64url");
  const expected = mac(purpose, payload, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Buffer.from(payload, "base64url").toString("utf8");
}
