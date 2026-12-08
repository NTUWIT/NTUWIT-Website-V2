"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { post } from "@/components/elevate/player/post";
import { ClassGlyph } from "@/components/elevate/ui/ClassGlyph";
import { CLASS_IDS, CLASSES, type ClassId } from "@/lib/elevate/classes";

export type SettingsProps = { cls: ClassId; previousClass: ClassId | null; emailOptIn: boolean; restDays: number[]; showClass: boolean };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// ponytail: draft PDPA consent wording, pending the advisor's confirmation (task 5.9).
const CONSENT = "Email me reminders about my Elevate streak and lessons. I can turn this off at any time, and every email has an unsubscribe link.";

export function Settings(p: SettingsProps) {
  const router = useRouter();
  const [cls, setCls] = useState(p.cls);
  const [s, setS] = useState({ emailOptIn: p.emailOptIn, restDays: p.restDays, showClass: p.showClass });
  const [status, setStatus] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");

  const save = async (patch: Partial<typeof s>) => {
    const next = { ...s, ...patch };
    setS(next);
    setStatus((await post("/api/elevate/profile", { action: "settings", ...patch })) ? "Saved" : "That did not save. Try again.");
  };
  const switchTo = async (c: ClassId) => {
    if (await post("/api/elevate/profile", { action: "class", class: c })) { setCls(c); setStatus(`Switched to ${CLASSES[c].name}`); router.refresh(); }
  };
  const undo = async () => {
    const r = await post<{ class: ClassId }>("/api/elevate/profile", { action: "undo-class" });
    if (r) { setCls(r.class); setStatus(`Back to ${CLASSES[r.class].name}`); router.refresh(); }
  };
  const remove = async () => {
    if (await post("/api/elevate/profile", { action: "delete", confirm })) router.push("/elevate");
    else setStatus("That did not go through. Try again.");
  };

  return (
    <div className="space-y-12">
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-[var(--el-ink-3)]">{status}</p>

      <section className="space-y-4" aria-labelledby="s-class">
        <h2 id="s-class" className="el-card-title">Class</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {CLASS_IDS.map((c) => (
            <button key={c} type="button" aria-pressed={cls === c} onClick={() => void switchTo(c)} className="el-card flex items-center gap-3 p-3 text-left" data-active={cls === c}>
              <ClassGlyph cls={c} className="h-8 w-8 shrink-0" />
              <span><span className="block text-[var(--el-ink)]">{CLASSES[c].name}</span><span className="text-sm text-[var(--el-ink-3)]">I get it when {CLASSES[c].when}</span></span>
            </button>
          ))}
        </div>
        {p.previousClass && <button type="button" className="el-link" onClick={() => void undo()}>Undo last switch</button>}
      </section>

      <section className="space-y-3" aria-labelledby="s-rest">
        <h2 id="s-rest" className="el-card-title">Rest days</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="s-rest">
          {DAYS.map((d, i) => {
            const n = i + 1;
            const on = s.restDays.includes(n);
            return (
              <button key={d} type="button" className="el-pill" aria-pressed={on} disabled={!on && s.restDays.length >= 2}
                onClick={() => void save({ restDays: on ? s.restDays.filter((x) => x !== n) : [...s.restDays, n] })}>
                {d}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="s-email">
        <h2 id="s-email" className="el-card-title">Email</h2>
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={s.emailOptIn} onChange={(e) => void save({ emailOptIn: e.target.checked })} className="mt-1 h-4 w-4 accent-[var(--el-pink)]" />
          <span className="el-body">{CONSENT}</span>
        </label>
      </section>

      <section className="space-y-3" aria-labelledby="s-cohort">
        <h2 id="s-cohort" className="el-card-title">Cohort</h2>
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={s.showClass} onChange={(e) => void save({ showClass: e.target.checked })} className="h-4 w-4 accent-[var(--el-pink)]" />
          <span className="el-body">Show my class on the cohort card</span>
        </label>
      </section>

      <section className="space-y-4" aria-labelledby="s-data">
        <h2 id="s-data" className="el-card-title">Your data</h2>
        <a href="/api/elevate/profile" download className="el-btn el-btn-sm">Download my data</a>
        <div className="space-y-2">
          <label htmlFor="s-del" className="block text-sm text-[var(--el-ink-2)]">Type <code>delete my elevate data</code> to delete everything, including your sorting answers</label>
          <div className="flex flex-wrap gap-2">
            <input id="s-del" className="el-input flex-1" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            <button type="button" className="el-btn el-btn-sm" disabled={confirm !== "delete my elevate data"} onClick={() => void remove()}>Delete</button>
          </div>
        </div>
      </section>
    </div>
  );
}
