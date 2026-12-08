import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { count, eq, isNotNull, sql } from "drizzle-orm";
import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { elAttempts, elCourseVersions, elLinkChecks, elProfiles, elQuizSessions } from "@/lib/db/schema";
import { CLASSES, type ClassId } from "@/lib/elevate/classes";

export const dynamic = "force-dynamic";
export const metadata = { title: "Elevate" };

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "n/a");

/** Learner statistics and course links. Aggregates only: no learner is named here. */
export default async function ElevateAdmin() {
  await requireAdmin();
  const [classes, [quiz], [switched], items, dead, versions] = await Promise.all([
    db.select({ cls: elProfiles.class, n: count() }).from(elProfiles).groupBy(elProfiles.class),
    db.select({ total: count(), overridden: count(elQuizSessions.overriddenTo) }).from(elQuizSessions),
    // ponytail: counts any switch, not only within 14 days (no switch timestamp yet).
    db.select({ n: count() }).from(elProfiles).where(isNotNull(elProfiles.previousClass)),
    db.select({ itemId: elAttempts.itemId, n: count(), right: sql<number>`sum(case when ${elAttempts.correct} then 1 else 0 end)::int` })
      .from(elAttempts).groupBy(elAttempts.itemId).having(sql`count(*) >= 5`).orderBy(sql`sum(case when ${elAttempts.correct} then 1 else 0 end)::float / count(*)`).limit(20),
    db.select().from(elLinkChecks).where(eq(elLinkChecks.ok, false)),
    db.select({ slug: elCourseVersions.slug, version: elCourseVersions.version, reviewer: elCourseVersions.reviewer, publishedAt: elCourseVersions.publishedAt }).from(elCourseVersions).orderBy(elCourseVersions.slug, elCourseVersions.version),
  ]);
  const sorted = classes.reduce((a, c) => a + (c.cls ? c.n : 0), 0);
  const contentDir = join(process.cwd(), "content", "elevate");
  const drafts = existsSync(contentDir) ? readdirSync(contentDir).filter((d) => statSync(join(contentDir, d)).isDirectory()) : [];

  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8">
      <h1 className="text-xl font-semibold">WIT Elevate</h1>

      <section className="space-y-2">
        <h2 className="font-semibold">Courses</h2>
        <ul className="space-y-1 text-sm">
          {drafts.map((slug) => (
            <li key={slug}>
              <Link href={`/admin/elevate/courses/${slug}/review`} className="underline">{slug}</Link>
              <span className="text-ide-ink-3"> · published: {versions.filter((v) => v.slug === slug).map((v) => `v${v.version} (${v.reviewer})`).join(", ") || "none"}</span>
            </li>
          ))}
          {drafts.length === 0 && <li className="text-ide-ink-3">No course folders in content/elevate.</li>}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Learners</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
          <dt className="text-ide-ink-3">Sorted</dt><dd>{sorted}</dd>
          <dt className="text-ide-ink-3">Override rate</dt><dd>{pct(quiz?.overridden ?? 0, quiz?.total ?? 0)}</dd>
          <dt className="text-ide-ink-3">Switched class</dt><dd>{pct(switched?.n ?? 0, sorted)}</dd>
        </dl>
        <table className="text-sm">
          <tbody>
            {classes.filter((c) => c.cls).sort((a, b) => b.n - a.n).map((c) => (
              <tr key={c.cls}><td className="pr-6">{CLASSES[c.cls as ClassId].name}</td><td className="pr-6">{c.n}</td><td className="text-ide-ink-3">{pct(c.n, sorted)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Hardest items</h2>
        {items.length === 0 ? <p className="text-sm text-ide-ink-3">Not enough answers yet (5 per item).</p> : (
          <table className="text-sm">
            <tbody>
              {items.map((i) => <tr key={i.itemId}><td className="pr-6 font-mono">{i.itemId}</td><td className="pr-6">{pct(i.right, i.n)} right</td><td className="text-ide-ink-3">{i.n} answers</td></tr>)}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Dead video links</h2>
        {dead.length === 0 ? <p className="text-sm text-ide-ink-3">None at the last weekly check.</p> : (
          <ul className="space-y-1 text-sm text-ide-fail">
            {dead.map((d) => <li key={`${d.slug}-${d.resourceId}`}>{d.slug} · {d.resourceId} · {d.url} (checked {d.checkedAt.toISOString().slice(0, 10)})</li>)}
          </ul>
        )}
      </section>
    </main>
  );
}
