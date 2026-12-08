import { clerkClient } from "@clerk/nextjs/server";
import { and, eq, gte, ne } from "drizzle-orm";
import { Resend } from "resend";

import Nudge from "@/emails/elevate/Nudge";
import { SPRITES, spriteId } from "@/components/elevate/phoenix/sprites";
import { db } from "@/lib/db/client";
import { elAttempts, elEmailLog, elProfiles, elProgress } from "@/lib/db/schema";
import { streakRow } from "@/lib/elevate/activity";
import { dashboard, href, sgDay } from "@/lib/elevate/dashboard";
import { emailLinks } from "@/lib/elevate/email-token";
import { copy, trigger, TRIGGER_MOOD } from "@/lib/elevate/emails";
import { addDays, settle, sgToday, weekday } from "@/lib/elevate/streak";

export const maxDuration = 300;
const CHUNK = 10;

/**
 * Daily at 11:00 UTC (vercel.json). Claims (user, day) in el_email_log before
 * sending, so a retried run cannot send twice; a failed send releases its claim.
 * ponytail: a few queries per opted-in learner; batch them when the pilot grows.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const from = process.env.ELEVATE_EMAIL_FROM;
  const key = process.env.RESEND_API_KEY;
  if (!from || !key) return new Response("Email is not configured", { status: 500 });
  const resend = new Resend(key);
  const origin = process.env.ELEVATE_ORIGIN ?? new URL(request.url).origin;
  const today = sgToday();
  const monday = addDays(today, 1 - weekday(today));
  const mondayStart = new Date(`${monday}T00:00:00+08:00`);

  const people = await db.select().from(elProfiles).where(and(eq(elProfiles.emailOptIn, true), ne(elProfiles.tone, "off")));
  const clerk = await clerkClient();
  let sent = 0;

  for (let i = 0; i < people.length; i += CHUNK) {
    await Promise.all(people.slice(i, i + CHUNK).map(async (p) => {
      const tone = p.tone as "gentle" | "cheeky";
      const s = settle(await streakRow(p.userId), today, p.restDays);
      const [attempts, ideas] = await Promise.all([
        db.select({ at: elAttempts.createdAt }).from(elAttempts).where(and(eq(elAttempts.userId, p.userId), gte(elAttempts.createdAt, mondayStart))),
        db.select({ n: elProgress.nodeId }).from(elProgress).where(and(eq(elProgress.userId, p.userId), gte(elProgress.completedAt, mondayStart))),
      ]);
      const days = new Set(attempts.map((a) => sgDay(a.at))).size;
      const t = trigger(s, today, tone, days);
      if (!t) return;

      const mood = TRIGGER_MOOD[t];
      const [claim] = await db.insert(elEmailLog).values({ userId: p.userId, template: t, mood, day: today }).onConflictDoNothing().returning({ id: elEmailLog.id });
      if (!claim) return;
      try {
        const user = await clerk.users.getUser(p.userId);
        const to = user.primaryEmailAddress?.emailAddress;
        if (!to) throw new Error("no email address");
        const d = await dashboard(p.userId);
        const c = copy(t, tone, { streak: s.current, days, ideas: ideas.length });
        const links = emailLinks(origin, p.userId);
        const res = await resend.emails.send({
          from,
          to,
          subject: c.subject,
          react: Nudge({
            subject: c.subject,
            line: c.line,
            sprite: { src: SPRITES[spriteId(mood, "email")].src && `${origin}${SPRITES[spriteId(mood, "email")].src}`, alt: c.alt },
            next: d.course && d.next ? { title: d.next.title, minutes: d.next.estMinutes, url: `${origin}${href(d.course.slug, d.next.id)}` } : null,
            links,
          }),
          headers: { "List-Unsubscribe": `<${links.unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
        if (res.error) throw new Error(res.error.message);
        await db.update(elEmailLog).set({ providerId: res.data?.id ?? null }).where(eq(elEmailLog.id, claim.id));
        sent += 1;
      } catch (e) {
        // Release the claim so a retried run can send.
        await db.delete(elEmailLog).where(eq(elEmailLog.id, claim.id));
        console.error("elevate nudge failed", p.userId, e instanceof Error ? e.message : e);
      }
    }));
  }
  return Response.json({ ok: true, considered: people.length, sent });
}
