"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { CLASS_IDS, CLASSES, type ClassId } from "@/lib/elevate/classes";
import type { PublicNode } from "@/lib/elevate/loader";

import { Pills } from "@/components/elevate/ask/Pills";

import { BlockView, type BlockContext } from "./Blocks";
import { Feel } from "./Feel";
import { CheckItem } from "./Items";
import { Markdown } from "./Markdown";
import { post } from "./post";
import type { PublicResource } from "./types";

type State = "open" | "done" | "gold";

export type PlayerProps = {
  slug: string;
  node: PublicNode;
  primary: ClassId;
  resources: PublicResource[];
  progress: { state: State; labSteps: string[]; videoMax: Record<string, number>; renditionsDone: ClassId[] };
  setupHref?: string;
  next?: { href: string; title: string };
  /** The notepad rail, mounted only once opened. */
  notes?: React.ReactNode;
};

/**
 * Meet it → Say it back → Check it → Use it. Changing rendition changes only
 * "Meet it"; the check is the same for every class.
 */
export function Player({ slug, node, primary, resources, progress, setupHref, next, notes }: PlayerProps) {
  const order: ClassId[] = [primary, ...CLASS_IDS.filter((c) => c !== primary)];
  const [rendition, setRendition] = useState<ClassId>(primary);
  const [state, setState] = useState<State>(progress.state);
  const [railOpen, setRailOpen] = useState(false);
  const ctx: BlockContext = { slug, nodeId: node.id, resources, videoMax: progress.videoMax, labSteps: progress.labSteps };

  // A rendition counts once the learner reaches its end.
  const end = useRef<HTMLDivElement>(null);
  const counted = useRef(new Set(progress.renditionsDone));
  useEffect(() => {
    const el = end.current;
    if (!el || counted.current.has(rendition)) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || counted.current.has(rendition)) return;
      counted.current.add(rendition);
      void post("/api/elevate/progress", { action: "rendition", slug, nodeId: node.id, rendition });
    });
    io.observe(el);
    return () => io.disconnect();
  }, [rendition, slug, node.id]);

  const tabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const c = order[(i + d + order.length) % order.length]!;
    setRendition(c);
    document.getElementById(`tab-${c}`)?.focus();
  };

  return (
    <div className={`el-frame grid gap-10 py-10 ${notes && railOpen ? "lg:grid-cols-[1fr_20rem]" : ""}`}>
      <main className="min-w-0 space-y-12">
        <header className="space-y-3">
          <h1 className="el-h2">{node.title}</h1>
          <p className="el-body text-[var(--el-ink)]" data-llm="objective">{node.why}</p>
          {state !== "open" && <p className="text-sm text-[var(--el-pink)]">{state === "gold" ? "Gold: right first time" : "Done"}</p>}
        </header>

        {setupHref && (
          <div className="el-card flex flex-wrap items-center justify-between gap-4 p-5" data-active="true">
            <p className="el-card-title">Set up your computer first</p>
            <Link href={setupHref} className="el-btn el-btn-sm">Open the setup lab</Link>
          </div>
        )}

        <section aria-labelledby="meet" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="meet" className="el-caption">1 · Meet it</h2>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-[var(--el-ink-3)]">Try it another way</p>
            <div role="tablist" aria-label="Try it another way" className="flex flex-wrap gap-2">
              {order.map((c, i) => (
                <button
                  key={c}
                  id={`tab-${c}`}
                  role="tab"
                  type="button"
                  aria-selected={rendition === c}
                  aria-controls="rendition"
                  tabIndex={rendition === c ? 0 : -1}
                  onClick={() => setRendition(c)}
                  onKeyDown={(e) => tabKey(e, i)}
                  className="el-pill"
                >
                  {CLASSES[c].name}
                </button>
              ))}
            </div>
          </div>
          <div id="rendition" role="tabpanel" aria-labelledby={`tab-${rendition}`} className="space-y-6">
            {node.renditions[rendition].map((b, i) => <BlockView key={`${rendition}-${i}`} block={b} ctx={ctx} />)}
            <div ref={end} aria-hidden />
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-[var(--el-ink-3)]">Key terms</summary>
            <dl className="mt-3 space-y-2" data-llm="content">
              {node.core.keyTerms.map((t) => (
                <div key={t.term}><dt className="inline text-[var(--el-ink)]">{t.term}: </dt><dd className="inline text-[var(--el-ink-2)]">{t.definition}</dd></div>
              ))}
            </dl>
          </details>
          <Pills scope="lesson" />
        </section>

        <section aria-labelledby="say" className="space-y-3">
          <h2 id="say" className="el-caption">2 · Say it back</h2>
          <div data-llm="content"><Markdown md={node.sayItBack} /></div>
          {notes && !railOpen && <button type="button" className="el-link" onClick={() => setRailOpen(true)}>Open your notes <span className="el-arrow" aria-hidden>→</span></button>}
        </section>

        <section aria-labelledby="check" className="space-y-4">
          <h2 id="check" className="el-caption">3 · Check yourself</h2>
          {node.check.map((item, i) => <CheckItem key={item.id} item={item} slug={slug} index={i} onState={(s) => setState((x) => (x === "gold" ? x : s))} />)}
        </section>

        <section aria-labelledby="use" className="space-y-3">
          <h2 id="use" className="el-caption">4 · Use it</h2>
          <div data-llm="content"><Markdown md={node.useIt} /></div>
        </section>

        {state !== "open" && progress.state === "open" && <Feel nodeId={node.id} />}
        {next && state !== "open" && (
          <Link href={next.href} className="el-btn">Next: {next.title} <span className="el-arrow" aria-hidden>→</span></Link>
        )}
      </main>

      {notes && railOpen && (
        <aside aria-label="Notes" className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-center justify-between">
            <h2 className="el-caption">Notes</h2>
            <button type="button" className="el-link" onClick={() => setRailOpen(false)}>Hide</button>
          </div>
          {/* a lone child: a server-made element as an array sibling trips React's key check */}
          <div>{notes}</div>
        </aside>
      )}
    </div>
  );
}
