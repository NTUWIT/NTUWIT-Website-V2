"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { labSections, type Block } from "@/lib/elevate/pack-schema";
import { Widget } from "@/components/elevate/widgets/Widget";

import { Pills } from "@/components/elevate/ask/Pills";

import { Lab } from "./Lab";
import { Markdown } from "./Markdown";
import type { PublicResource } from "./types";
import { VideoBlock } from "./Video";

const Workspace = dynamic(() => import("./Workspace"), { ssr: false, loading: () => <div className="h-[26rem] animate-pulse rounded-xl bg-[var(--el-surface-2)]" /> });

export type BlockContext = {
  slug: string;
  nodeId: string;
  resources: PublicResource[];
  videoMax: Record<string, number>;
  labSteps: string[];
};

const CALLOUT = { tip: "Tip", warning: "Watch out", misconception: "People often think…" } as const;

/** Every block carries data-llm so the prompt collector can read the lesson in order. */
export function BlockView({ block, ctx }: { block: Block; ctx: BlockContext }) {
  switch (block.type) {
    case "prose":
      return <div data-llm="content"><Markdown md={block.md} /></div>;
    case "callout":
      return (
        <aside data-llm="content" className="rounded-lg border border-[var(--el-hairline)] bg-[var(--el-pink-wash)] px-4 py-3">
          <p className="el-caption mb-1 text-[var(--el-ink-2)]">{CALLOUT[block.tone]}</p>
          <Markdown md={block.md} />
        </aside>
      );
    case "interactive":
      return <Widget widget={block.widget} params={block.params} prompt={block.prompt} />;
    case "diagram":
      return <Diagram steps={block.steps} />;
    case "video": {
      const r = ctx.resources.find((x) => x.id === block.resource);
      return r ? <VideoBlock slug={ctx.slug} nodeId={ctx.nodeId} resource={r} start={block.start} end={block.end} watchFor={block.watchFor} saved={ctx.videoMax[r.id] ?? 0} /> : null;
    }
    case "reading": {
      const r = ctx.resources.find((x) => x.id === block.resource);
      if (!r) return null;
      return (
        <section data-llm="content" className="el-card space-y-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="el-caption">Read</p>
              <p className="el-card-title">{r.title}</p>
              <p className="text-sm text-[var(--el-ink-3)]">{r.provider}</p>
            </div>
            <a href={r.url} target="_blank" rel="noopener noreferrer" className="el-link">Open <span className="el-arrow" aria-hidden>↗</span></a>
          </div>
          <div>
            <p className="el-caption mb-2">Sections to read</p>
            <ul className="list-disc space-y-1 pl-5 text-[var(--el-ink-2)]">{block.sections.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
          {block.questions.length > 0 && (
            <div>
              <p className="el-caption mb-2">Keep these in mind</p>
              <ol className="list-decimal space-y-1 pl-5 text-[var(--el-ink-2)]">{block.questions.map((q) => <li key={q}>{q}</li>)}</ol>
            </div>
          )}
        </section>
      );
    }
    case "lab":
      return <Lab doc={{ title: block.title, intro: block.intro, sections: labSections(block) }} slug={ctx.slug} nodeId={ctx.nodeId} ticked={ctx.labSteps} />;
    case "sandbox":
      return <Sandbox block={block} />;
    case "challenge":
      return (
        <section data-llm="content" className="el-card space-y-3 p-5">
          <p className="el-caption">Challenge</p>
          {block.prompt && <Markdown md={block.prompt} />}
          {block.problem && <Link href={`/ide?problem=${encodeURIComponent(block.problem)}`} className="el-link">Open it in the WIT IDE <span className="el-arrow" aria-hidden>→</span></Link>}
        </section>
      );
    case "discussion":
      return (
        <section data-llm="content" className="el-card space-y-4 p-5">
          <div>
            <p className="el-caption mb-1">Talk it through</p>
            <Markdown md={block.question} />
          </div>
          <div>
            <p className="el-caption mb-1">Teach it back</p>
            <Markdown md={block.teachBack} />
          </div>
        </section>
      );
  }
}

function Diagram({ steps }: { steps: { caption: string; md?: string }[] }) {
  const [i, setI] = useState(0);
  const s = steps[i]!;
  return (
    <figure data-llm="content" className="el-card space-y-4 p-5">
      <div aria-live="polite" className="min-h-24">
        {s.md && <Markdown md={s.md} />}
        <figcaption className="mt-3 text-[var(--el-ink)]">{s.caption}</figcaption>
      </div>
      {steps.length > 1 && (
        <div className="flex items-center gap-3">
          <button type="button" className="el-pill" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
          <span className="text-sm text-[var(--el-ink-3)]">Step {i + 1} of {steps.length}</span>
          <button type="button" className="el-pill" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>Next</button>
        </div>
      )}
    </figure>
  );
}

function Sandbox({ block }: { block: Extract<Block, { type: "sandbox" }> }) {
  const [open, setOpen] = useState(false);
  return (
    <section data-llm="content" data-llm-sandbox className="space-y-3">
      {open ? (
        <>
          <Workspace lang={block.lang} files={block.files} goals={block.goals} breakIt={block.breakIt} />
          <Pills scope="sandbox" />
        </>
      ) : (
        <div className="el-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="el-caption">Sandbox</p>
            <p className="el-mono text-sm text-[var(--el-ink-2)]">{block.files.map((f) => f.name).join("  ")}</p>
          </div>
          <button type="button" className="el-btn el-btn-sm" onClick={() => setOpen(true)}>Open the editor</button>
        </div>
      )}
    </section>
  );
}
