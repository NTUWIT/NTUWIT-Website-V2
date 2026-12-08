import { existsSync } from "node:fs";
import { join } from "node:path";

import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BlockView } from "@/components/elevate/player/Blocks";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { elCourseVersions } from "@/lib/db/schema";
import { readCourse } from "@/lib/elevate/assemble";
import { checkPack } from "@/lib/elevate/check-pack";
import { CLASS_IDS, CLASSES, type ClassId } from "@/lib/elevate/classes";
import type { Item, Pack } from "@/lib/elevate/pack-schema";

import { recordReviewer } from "./actions";

export const dynamic = "force-dynamic";

/** Human review: every node as any class, answers visible, second-pass flags, and a diff against the last published version. */
export default async function Review({ params, searchParams }: PageProps<"/admin/elevate/courses/[slug]/review">) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const as = (CLASS_IDS as readonly string[]).includes(String(sp.as)) ? (sp.as as ClassId) : "visualiser";
  const dir = join(process.cwd(), "content", "elevate", slug);
  if (!/^[a-z0-9-]+$/.test(slug) || !existsSync(dir)) notFound();

  const files = readCourse(dir);
  const { pack, errors, flags } = checkPack(files.pack, { outline: files.outline, secondPass: files.secondPass });
  const previous = pack ? await db.select({ version: elCourseVersions.version, content: elCourseVersions.content }).from(elCourseVersions)
    .where(and(eq(elCourseVersions.slug, slug))).orderBy(desc(elCourseVersions.version)).limit(1).then((r) => r[0] ?? null).catch(() => null) : null;
  const diff = pack && previous ? diffPacks(previous.content, pack) : null;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-xl font-semibold">Review {pack?.title ?? slug}</h1>
        <p className="text-sm text-ide-ink-3">{pack ? `Version ${pack.version} · reviewer: ${pack.review.reviewer ?? "none yet"}` : "Does not validate"}</p>
      </header>

      <section className="space-y-2">
        <h2 className="font-semibold">Checks</h2>
        {errors.length === 0 ? <p className="text-sm">No blocking problems.</p> : <ul className="list-disc space-y-1 pl-5 text-sm text-ide-fail">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        {flags.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ide-warn">{flags.map((f) => <li key={f}>{f}</li>)}</ul>}
        {!files.secondPass && <p className="text-sm text-ide-ink-3">No second-pass.json yet.</p>}
      </section>

      {diff && (
        <section className="space-y-2">
          <h2 className="font-semibold">Changes since version {previous!.version}</h2>
          <p className="text-sm">Added: {diff.added.join(", ") || "none"} · Removed: {diff.removed.join(", ") || "none"} · Changed: {diff.changed.join(", ") || "none"}</p>
        </section>
      )}

      {pack && (
        <>
          <nav aria-label="View as" className="flex flex-wrap gap-2">
            {CLASS_IDS.map((c) => (
              <Link key={c} href={`?as=${c}`} aria-current={c === as ? "page" : undefined}
                className={`rounded-control border px-3 py-1.5 text-sm ${c === as ? "border-ide-accent text-ide-ink" : "border-ide-hairline text-ide-ink-3"}`}>
                {CLASSES[c].name}
              </Link>
            ))}
          </nav>
          {pack.nodes.map((n) => (
            <article key={n.id} className="space-y-4 rounded-panel border border-ide-hairline p-5">
              <header>
                <h2 className="text-lg font-semibold">{n.title} <span className="font-mono text-sm text-ide-ink-3">{n.id}</span></h2>
                <p className="text-sm text-ide-ink-2">{n.why}</p>
                {diff?.changed.includes(n.id) && <p className="text-sm text-ide-warn">Changed since the last version</p>}
              </header>
              <details>
                <summary className="cursor-pointer text-sm">Core, key terms, misconception, gaps</summary>
                <div className="mt-2 space-y-2 text-sm">
                  <p>{n.core.explanation}</p>
                  <p>Key terms: {n.core.keyTerms.map((t) => t.term).join(", ")}</p>
                  <p>Misconception: {n.core.misconception}</p>
                  {n.gaps.length > 0 && <p>Gaps: {n.gaps.join("; ")}</p>}
                  {(n.resourceWishes.length > 0 || n.widgetWishes.length > 0) && <p>Wishes: {[...n.resourceWishes, ...n.widgetWishes].join("; ")}</p>}
                </div>
              </details>
              <div className="wit-elevate space-y-4 rounded-panel p-4" style={{ minHeight: 0 }}>
                {n.renditions[as].map((b, i) => <BlockView key={i} block={b} ctx={{ slug, nodeId: n.id, resources: pack.resources, videoMax: {}, labSteps: [] }} />)}
              </div>
              <ol className="space-y-3">
                {n.check.map((item) => <AnswerKey key={item.id} item={item} flagged={flags.some((f) => f.includes(`"${item.id}"`))} />)}
              </ol>
            </article>
          ))}
          <form action={recordReviewer.bind(null, slug)} className="flex flex-wrap items-center gap-3 rounded-panel border border-ide-hairline p-4">
            <label htmlFor="reviewer" className="text-sm">Reviewed by</label>
            <input id="reviewer" name="reviewer" required defaultValue={pack.review.reviewer ?? ""} className="rounded-control border border-ide-hairline bg-transparent px-3 py-1.5 text-sm" />
            <button className="rounded-control bg-ide-accent px-3 py-1.5 text-sm font-medium text-ide-on-accent">Record review</button>
          </form>
        </>
      )}
    </main>
  );
}

function AnswerKey({ item, flagged }: { item: Item; flagged: boolean }) {
  const key = (() => {
    switch (item.type) {
      case "mcq": return item.options.map((o) => `${o.id === item.answer ? "✓" : "·"} ${o.text}`).join("\n");
      case "multi": return item.options.map((o) => `${item.answer.includes(o.id) ? "✓" : "·"} ${o.text}`).join("\n");
      case "order": return item.answer.map((l, i) => `${i + 1}. ${l}`).join("\n") + (item.interchangeable.length ? `\nInterchangeable: ${item.interchangeable.map((g) => g.join(" / ")).join("; ")}` : "");
      case "match": return item.answer.map(([l, r]) => `${l} → ${r}`).join("\n");
      case "fill": return `Accepts: ${item.accept.join(" | ")}`;
      case "predict": return `${item.code}\n→ ${item.answer}`;
      case "spot": return item.lines.map((l) => `${l.id === item.answer ? "✗" : " "} ${l.code}`).join("\n");
      case "code": return `Judge problem: ${item.problem}`;
    }
  })();
  return (
    <li className={`space-y-1 rounded-control border p-3 text-sm ${flagged ? "border-ide-warn" : "border-ide-hairline"}`}>
      <p><span className="font-mono text-ide-ink-3">{item.id} · {item.type} · d{item.difficulty}{item.misconception ? ` · targets ${item.misconception}` : ""}</span></p>
      <p>{item.prompt}</p>
      <pre className="whitespace-pre-wrap font-mono text-xs">{key}</pre>
      <p className="text-ide-ink-2">{item.explanation}</p>
      {flagged && <p className="text-ide-warn">Second pass disagreed</p>}
    </li>
  );
}

function diffPacks(a: Pack, b: Pack) {
  const before = new Map(a.nodes.map((n) => [n.id, JSON.stringify(n)]));
  const after = new Map(b.nodes.map((n) => [n.id, JSON.stringify(n)]));
  return {
    added: [...after.keys()].filter((k) => !before.has(k)),
    removed: [...before.keys()].filter((k) => !after.has(k)),
    changed: [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k)),
  };
}
