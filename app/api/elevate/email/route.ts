import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elProfiles } from "@/lib/db/schema";
import { verify } from "@/lib/elevate/email-token";

/**
 * Footer links. GET shows a one-button page (link scanners prefetch GETs, so
 * GET never changes anything); POST applies it. A POST with no tone is the
 * RFC 8058 one-click unsubscribe that mail clients send.
 */
const TONES = ["gentle", "cheeky", "off"] as const;

function parse(url: URL) {
  const u = url.searchParams.get("u") ?? "";
  const t = url.searchParams.get("t") ?? "";
  const tone = url.searchParams.get("tone");
  return { u, t, tone: TONES.find((x) => x === tone) ?? null, ok: !!u && !!t && verify(u, t) };
}

const page = (title: string, body: string) =>
  new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font-family:system-ui;max-width:28rem;margin:4rem auto;padding:0 1rem;color-scheme:light dark">${body}</body>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });

export async function GET(request: Request) {
  const url = new URL(request.url);
  const p = parse(url);
  if (!p.ok) return page("Link expired", "<p>This link is not valid.</p>");
  const label = p.tone === null ? "Unsubscribe from Elevate emails" : p.tone === "off" ? "Turn Elevate emails off" : `Switch to the ${p.tone} tone`;
  return page(label, `<h1 style="font-size:1.25rem">${label}</h1><form method="post"><button style="font-size:1rem;padding:.6rem 1rem">Confirm</button></form>`);
}

export async function POST(request: Request) {
  const p = parse(new URL(request.url));
  if (!p.ok) return new Response("Invalid link", { status: 403 });
  const set = p.tone === null || p.tone === "off" ? { emailOptIn: p.tone === null ? false : undefined, tone: p.tone ?? undefined } : { tone: p.tone };
  await db.update(elProfiles).set(Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined))).where(eq(elProfiles.userId, p.u));
  return page("Done", p.tone === null || p.tone === "off" ? "<p>You will get no more Elevate emails.</p>" : `<p>Tone set to ${p.tone}.</p>`);
}
