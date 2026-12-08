import { sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { elLinkChecks } from "@/lib/db/schema";
import { listCourses, versionContent } from "@/lib/elevate/loader";
import { oembed } from "@/lib/elevate/video/oembed";

export const maxDuration = 300;

/** Weekly (vercel.json): re-check every video in the live versions; the admin console flags failures. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  let checked = 0;
  for (const c of await listCourses()) {
    const pack = await versionContent(c.id);
    for (const r of pack?.resources.filter((x) => x.kind === "video") ?? []) {
      const ok = (await oembed(r.url)) !== null;
      await db.insert(elLinkChecks).values({ slug: c.slug, resourceId: r.id, url: r.url, ok })
        .onConflictDoUpdate({ target: [elLinkChecks.slug, elLinkChecks.resourceId], set: { ok, url: r.url, checkedAt: sql`now()` } });
      checked += 1;
    }
  }
  return Response.json({ ok: true, checked });
}
