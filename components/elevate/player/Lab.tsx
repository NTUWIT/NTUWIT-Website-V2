"use client";

import { useState } from "react";

import { Markdown } from "./Markdown";
import { post } from "./post";

export type LabDoc = {
  title: string;
  intro?: string;
  sections: { title: string; prose?: string; steps: { id: string; instruction: string; file?: string; code?: string; lang?: string; expect: string }[] }[];
};

/**
 * A lab as a document you walk top to bottom. Ticks save per learner, so the
 * same steps are ticked on any device. Nothing here runs on Elevate.
 */
export function Lab({ doc, slug, nodeId, ticked: initial }: { doc: LabDoc; slug: string; nodeId: string; ticked: string[] }) {
  const [ticked, setTicked] = useState(() => new Set(initial));
  const all = doc.sections.flatMap((s) => s.steps.map((st) => st.id));
  const n = all.filter((id) => ticked.has(id)).length;

  const toggle = async (stepId: string, on: boolean) => {
    setTicked((t) => { const x = new Set(t); if (on) x.add(stepId); else x.delete(stepId); return x; });
    const r = await post<{ labSteps: string[] }>("/api/elevate/progress", { action: "lab", slug, nodeId, stepId, ticked: on });
    if (r) setTicked(new Set(r.labSteps));
  };

  return (
    <article className="el-card space-y-8 p-6 md:p-8" data-llm="content" data-llm-label={`Lab: ${doc.title}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="el-card-title text-xl">{doc.title}</h3>
        <span className="text-sm text-[var(--el-ink-3)]" aria-live="polite">{n} of {all.length} steps</span>
      </header>
      {doc.intro && <Markdown md={doc.intro} />}
      <div className="el-progress" aria-hidden><span style={{ transform: `scaleX(${all.length ? n / all.length : 0})` }} /></div>
      {doc.sections.map((s, si) => (
        <section key={si} className="space-y-4">
          <h4 className="el-card-title">{si + 1}. {s.title}</h4>
          {s.prose && <Markdown md={s.prose} />}
          <ol className="space-y-5">
            {s.steps.map((st) => (
              <li key={st.id} className="flex gap-3">
                <input
                  type="checkbox"
                  id={`step-${nodeId}-${st.id}`}
                  checked={ticked.has(st.id)}
                  onChange={(e) => void toggle(st.id, e.target.checked)}
                  className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--el-pink)]"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <label htmlFor={`step-${nodeId}-${st.id}`} className="block cursor-pointer">
                    <span className="el-mono mr-2 text-[var(--el-ink-3)]">{st.id}</span>
                    <Markdown md={st.instruction} inline />
                  </label>
                  {st.file && <p className="el-mono text-sm text-[var(--el-ink-3)]">{st.file}</p>}
                  {st.code && <CodeCopy code={st.code} />}
                  <p className="text-sm text-[var(--el-ink-2)]"><span className="text-[var(--el-ink-3)]">You should see: </span>{st.expect}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </article>
  );
}

export function CodeCopy({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre className="el-mono overflow-x-auto rounded-lg bg-[var(--el-surface-2)] p-3 pr-16 text-sm" data-llm="code"><code>{code}</code></pre>
      <button
        type="button"
        className="el-pill absolute right-2 top-2 bg-[var(--el-surface)] text-xs"
        onClick={() => navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
