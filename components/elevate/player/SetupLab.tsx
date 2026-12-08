"use client";

import { useState, useSyncExternalStore } from "react";

import { setupStepIds, type Setup } from "@/lib/elevate/pack-schema";

import { CodeCopy } from "./Lab";
import { Markdown } from "./Markdown";
import { post } from "./post";

type OS = "macos" | "windows" | "linux";
const OS_LABEL: Record<OS, string> = { macos: "macOS", windows: "Windows", linux: "Linux" };

/** "Set up your computer": one step per tool, install per OS, a check command and its expected output. */
export function SetupLab({ setup, slug, ticked: initial, back }: { setup: Setup; slug: string; ticked: string[]; back?: string }) {
  const detected = useSyncExternalStore(noop, detectOs, () => "macos" as OS);
  const [chosen, setOs] = useState<OS | null>(null);
  const os = chosen ?? detected;
  const [ticked, setTicked] = useState(() => new Set(initial));
  const ids = setupStepIds(setup);
  const n = ids.filter((id) => ticked.has(id)).length;
  const toggle = async (stepId: string, on: boolean) => {
    setTicked((t) => { const x = new Set(t); if (on) x.add(stepId); else x.delete(stepId); return x; });
    const r = await post<{ labSteps: string[] }>("/api/elevate/progress", { action: "lab", slug, nodeId: "setup", stepId, ticked: on });
    if (r) setTicked(new Set(r.labSteps));
  };

  return (
    <article className="el-card space-y-8 p-6 md:p-8" data-llm="content" data-llm-label="Set up your computer">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="el-h2">{setup.title}</h2>
        <span className="text-sm text-[var(--el-ink-3)]" aria-live="polite">{n} of {ids.length} steps</span>
      </header>
      <div role="tablist" aria-label="Your operating system" className="flex gap-2">
        {(Object.keys(OS_LABEL) as OS[]).map((o) => (
          <button key={o} role="tab" type="button" aria-selected={os === o} className="el-pill" onClick={() => setOs(o)}>{OS_LABEL[o]}</button>
        ))}
      </div>
      <ol className="space-y-8">
        {setup.tools.map((t, i) => (
          <Step ticked={ticked} toggle={toggle} key={t.name} id={`tool-${i + 1}`} title={`${i + 1}. ${t.name}`}>
            <p className="el-body">{t.why}</p>
            <Markdown md={t.install[os]} />
            <p className="el-caption">Check it worked</p>
            <CodeCopy code={t.check.command} />
            <p className="text-sm text-[var(--el-ink-2)]"><span className="text-[var(--el-ink-3)]">You should see: </span>{t.check.expect}</p>
          </Step>
        ))}
        {setup.envFile && (
          <Step ticked={ticked} toggle={toggle} id="env" title={`${setup.tools.length + 1}. Keep your secrets in ${setup.envFile.name}`}>
            <p className="el-body">Create <code>{setup.envFile.name}</code> in your project folder. Never commit it, and never paste its values into Elevate.</p>
            <CodeCopy code={setup.envFile.vars.map((v) => `${v.name}=`).join("\n")} />
            <ul className="space-y-1 text-sm text-[var(--el-ink-2)]">
              {setup.envFile.vars.map((v) => <li key={v.name}><code>{v.name}</code>: {v.where}</li>)}
            </ul>
          </Step>
        )}
      </ol>
      {back && <a href={back} className="el-link">Back to the lesson <span className="el-arrow" aria-hidden>→</span></a>}
    </article>
  );
}

const noop = () => () => {};
function detectOs(): OS {
  const ua = navigator.userAgent;
  return /Windows/.test(ua) ? "windows" : /Linux|X11/.test(ua) && !/Android/.test(ua) ? "linux" : "macos";
}

function Step({ id, title, ticked, toggle, children }: { id: string; title: string; ticked: Set<string>; toggle: (id: string, on: boolean) => Promise<void>; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <input type="checkbox" id={`setup-${id}`} checked={ticked.has(id)} onChange={(e) => void toggle(id, e.target.checked)} className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--el-pink)]" />
      <div className="min-w-0 flex-1 space-y-3">
        <label htmlFor={`setup-${id}`} className="el-card-title block cursor-pointer">{title}</label>
        {children}
      </div>
    </li>
  );
}
