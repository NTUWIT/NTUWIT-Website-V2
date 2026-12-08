"use client";

import { CLASSES, CLASS_IDS, type ClassId } from "@/lib/elevate/classes";
import { Arrow } from "@/components/elevate/ui/TopBar";

export type RevealView =
  | { kind: "result"; primary: ClassId }
  | { kind: "others"; exclude?: ClassId; title: string }
  | { kind: "keep"; previous: ClassId; next: ClassId }
  | { kind: "hatstall"; contenders: ClassId[] };

/** The reveal, the "show me the others" list, the keep-old-class offer and the hatstall. */
export function Reveal({ view, onPick, onOthers, busy }: { view: RevealView; onPick: (id: ClassId) => void; onOthers: () => void; busy: boolean }) {
  if (view.kind === "result") {
    const c = CLASSES[view.primary];
    return (
      <div className="flex flex-col items-center gap-5 text-center" aria-live="polite">
        <p className="el-caption">Your starting point</p>
        <h1 className="el-hero">{c.name}</h1>
        <p className="el-caption">{c.form}</p>
        <p className="el-body max-w-md">This is how you told us you like to start. Nothing here is locked.</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-6">
          <button type="button" className="el-btn" disabled={busy} onClick={() => onPick(view.primary)}>
            This is my starting point <Arrow />
          </button>
          <button type="button" className="el-link" onClick={onOthers}>Show me the others <Arrow /></button>
        </div>
      </div>
    );
  }
  if (view.kind === "keep") {
    return (
      <div className="flex flex-col items-center gap-6 text-center" aria-live="polite">
        <h1 className="el-h2">You were a {CLASSES[view.previous].name}. This time, {CLASSES[view.next].name}.</h1>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="el-pill" disabled={busy} onClick={() => onPick(view.previous)}>Keep {CLASSES[view.previous].name}</button>
          <button type="button" className="el-pill" disabled={busy} onClick={() => onPick(view.next)}>Switch to {CLASSES[view.next].name}</button>
        </div>
      </div>
    );
  }
  const ids = view.kind === "hatstall" ? view.contenders : CLASS_IDS.filter((id) => id !== view.exclude);
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-6 text-center" aria-live="polite">
      <h1 className="el-h2">{view.kind !== "hatstall" ? view.title
          : view.contenders.length === 2 ? "You are close to two. Which sounds more like you?"
          : "You are close to a few. Which sounds most like you?"}</h1>
      <div className="grid w-full gap-3 sm:grid-cols-2">
        {ids.map((id) => (
          <button key={id} type="button" disabled={busy} data-option onClick={() => onPick(id)} className="el-card p-4 text-left">
            <span className="el-card-title block">{CLASSES[id].name}</span>
            <span className="el-body mt-1 block text-sm">I get it when {CLASSES[id].when}.</span>
            <span className="el-caption mt-2 block">{CLASSES[id].form}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
