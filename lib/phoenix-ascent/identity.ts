import "server-only";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

import { sign, verify } from "./sign";

/**
 * Anonymous players: a signed `pa_<uuid>` in its own cookie, separate from
 * event guests. Clearing cookies escapes the one-run-a-day rule; that is
 * accepted for a low-stakes game and nothing claims otherwise.
 */
export const IDENTITY_COOKIE = "wit_pa";
const MAX_AGE = 400 * 24 * 60 * 60; // the browser ceiling

const secret = () => process.env.PHOENIX_ASCENT_COOKIE_SECRET;

export async function readIdentity(): Promise<string | null> {
  const id = verify("identity", (await cookies()).get(IDENTITY_COOKIE)?.value, secret());
  return id?.startsWith("pa_") ? id : null;
}

/** The existing identity, or a new one set on the response. Null if the secret is unusable. */
export async function ensureIdentity(): Promise<string | null> {
  const existing = await readIdentity();
  if (existing) return existing;
  const id = `pa_${randomUUID()}`;
  const value = sign("identity", id, secret());
  if (!value) {
    console.error("phoenix-ascent: PHOENIX_ASCENT_COOKIE_SECRET is missing or shorter than 32 bytes");
    return null;
  }
  (await cookies()).set(IDENTITY_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return id;
}

type Suggestion = { runId: string; idx: number; answerId: string; exp: number };

/** A correction token: proves the server offered this candidate for this round. */
export function signSuggestion(s: Suggestion): string | null {
  return sign("suggest", JSON.stringify(s), secret());
}

export function verifySuggestion(token: string, now: Date): Suggestion | null {
  const raw = verify("suggest", token, secret());
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Suggestion;
    return s.exp >= now.getTime() ? s : null;
  } catch {
    return null;
  }
}
