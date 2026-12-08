"use client";

import { useEffect, useState } from "react";

import { Slider, type WidgetProps } from "./Widget";

/* Systems widgets: same rules as Structures.tsx. */

const Q = "?";
const Step = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" className="el-pill" disabled={disabled} onClick={onClick}>{children}</button>
);

/* ---------- request-lifecycle ---------- */
const STATUS: Record<number, [string, string]> = {
  200: ["OK", "The browser shows the page."],
  201: ["Created", "The new thing exists; the browser shows a confirmation."],
  301: ["Moved Permanently", "The browser follows the Location header and asks again."],
  404: ["Not Found", "The browser shows the server's not-found page."],
  500: ["Internal Server Error", "The browser shows an error page; the bug is on the server."],
};
export function RequestLifecycle({ params, revealed, onTouch, onDescribe }: WidgetProps<{ method: "GET" | "POST"; path: string; status: number }>) {
  const [text, result] = STATUS[params.status]!;
  const stages = [
    ["Browser", `Builds a ${params.method} request for ${params.path}.`],
    ["DNS", "Looks up the server's IP address from its name."],
    ["Connection", "Opens a TCP connection and agrees on TLS encryption."],
    ["Request", `Sends ${params.method} ${params.path} with its headers${params.method === "POST" ? " and a body" : ""}.`],
    ["Server", "Runs code, maybe reads a database, and builds a reply."],
    ["Response", `Replies ${params.status} ${text}.`],
    ["Browser", result],
  ] as const;
  const [k, setK] = useState(0);
  const hidden = (i: number) => !revealed && i >= 5;
  useEffect(() => { onDescribe(stages.map(([who, what], i) => `${i + 1}. ${who}: ${what}`).join("\n")); }, [params, onDescribe]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <ol className="space-y-2">
        {stages.slice(0, k + 1).map(([who, what], i) => (
          <li key={i} className={`flex gap-3 rounded-lg border p-3 text-sm ${i === k ? "border-[var(--el-pink)]" : "border-[var(--el-hairline)]"}`}>
            <span className="el-caption w-24 shrink-0 pt-0.5">{who}</span>
            <span className="text-[var(--el-ink-2)]">{hidden(i) ? Q : what}</span>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Step disabled={k >= stages.length - 1} onClick={() => { onTouch(); setK(k + 1); }}>Next stage</Step>
        <Step disabled={!k} onClick={() => setK(0)}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- git-graph ---------- */
type Commit = { id: number; lane: 0 | 1; parents: number[] };
export function GitGraph({ params, revealed, onTouch, onDescribe }: WidgetProps<{ branch: string }>) {
  const START = { commits: [{ id: 0, lane: 0, parents: [] }] as Commit[], heads: { main: 0 } as Record<string, number>, on: "main" };
  const [g, setG] = useState(START);
  const lane = (b: string): 0 | 1 => (b === "main" ? 0 : 1);
  const names = ["main", params.branch];
  const commit = (parents: number[]) => {
    onTouch();
    const id = g.commits.length;
    setG({ ...g, commits: [...g.commits, { id, lane: lane(g.on), parents }], heads: { ...g.heads, [g.on]: id } });
  };
  const other = g.on === "main" ? params.branch : "main";
  // Merging only makes sense when the other branch has commits this one lacks.
  const ancestors = (id: number): Set<number> => new Set([id, ...g.commits[id]!.parents.flatMap((p) => [...ancestors(p)])]);
  const ahead = g.heads[other] !== undefined && !ancestors(g.heads[g.on]!).has(g.heads[other]!);
  const last = g.commits.at(-1)!;
  const shown = revealed ? g.commits : g.commits.filter((c) => c.id !== last.id || c.id === 0);
  const x = (c: Commit) => 24 + c.id * 48, y = (c: Commit) => 24 + c.lane * 48;
  useEffect(() => {
    onDescribe(`On ${g.on}. ${names.filter((b) => g.heads[b] !== undefined).map((b) => `${b} points at commit ${g.heads[b]}`).join("; ")}. ` +
      g.commits.slice(1).map((c) => `Commit ${c.id} on ${names[c.lane]}${c.parents.length > 1 ? ` merges ${c.parents.join(" and ")}` : ""}.`).join(" "));
  }, [g, onDescribe]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <svg width={Math.max(200, 48 * g.commits.length + 24)} height={100} role="img" aria-label="Commit graph">
          {shown.flatMap((c) => c.parents.map((p) => { const pc = g.commits[p]!; return <line key={`${c.id}-${p}`} x1={x(c)} y1={y(c)} x2={x(pc)} y2={y(pc)} stroke="var(--el-hairline)" strokeWidth="2" />; }))}
          {shown.map((c) => (
            <g key={c.id}>
              <circle cx={x(c)} cy={y(c)} r="12" fill="var(--el-surface-2)" stroke={names.some((b) => g.heads[b] === c.id && b === g.on) ? "var(--el-pink)" : "var(--el-hairline)"} strokeWidth="2" />
              <text x={x(c)} y={y(c) + 4} textAnchor="middle" fontSize="10" fill="var(--el-ink-2)">{c.id}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="el-mono text-sm">on {g.on} · {names.filter((b) => g.heads[b] !== undefined).map((b) => `${b} → ${!revealed && g.heads[b] === last.id && last.id ? Q : g.heads[b]}`).join(" · ")}</p>
      <div className="flex flex-wrap gap-2">
        <Step onClick={() => commit([g.heads[g.on]!])}>Commit</Step>
        {g.heads[params.branch] === undefined
          ? <Step onClick={() => { onTouch(); setG({ ...g, heads: { ...g.heads, [params.branch]: g.heads.main! }, on: params.branch }); }}>Branch {params.branch}</Step>
          : <Step onClick={() => setG({ ...g, on: other })}>Switch to {other}</Step>}
        <Step disabled={!ahead} onClick={() => commit([g.heads[g.on]!, g.heads[other]!])}>Merge {other}</Step>
        <Step onClick={() => setG(START)}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- state-machine ---------- */
type Tr = { from: string; event: string; to: string };
export function StateMachine({ params, revealed, onTouch, onDescribe }: WidgetProps<{ states: string[]; start: string; transitions: Tr[] }>) {
  const [path, setPath] = useState<{ event: string; to: string }[]>([]);
  const current = path.at(-1)?.to ?? params.start;
  const events = params.transitions.filter((t) => t.from === current);
  const shownCurrent = revealed || !path.length ? current : Q;
  useEffect(() => {
    onDescribe(params.transitions.map((t) => `In ${t.from}, the event ${t.event} moves to ${t.to}.`).join("\n"));
  }, [params, onDescribe]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {params.states.map((s) => (
          <span key={s} className={`rounded-full border px-3 py-1 text-sm ${(revealed || !path.length) && s === current ? "border-[var(--el-pink)] bg-[var(--el-pink-wash)] text-[var(--el-ink)]" : "border-[var(--el-hairline)] text-[var(--el-ink-2)]"}`}>{s}</span>
        ))}
      </div>
      <p className="el-mono text-sm">{[params.start, ...path.map((p, i) => `${p.event} → ${i === path.length - 1 ? shownCurrent : p.to}`)].join(" · ")}</p>
      <div className="flex flex-wrap gap-2">
        {revealed || !path.length
          ? events.map((t) => <Step key={t.event} onClick={() => { onTouch(); setPath([...path, { event: t.event, to: t.to }]); }}>{t.event}</Step>)
          : <span className="text-sm text-[var(--el-ink-3)]">Predict where it went to keep going.</span>}
        {revealed && !events.length && <span className="text-sm text-[var(--el-ink-3)]">No events leave {current}.</span>}
        <Step disabled={!path.length} onClick={() => setPath([])}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- slider-plot ---------- */
const FN = { linear: (a: number, x: number) => a * x, power: (a: number, x: number) => x ** a, exponential: (a: number, x: number) => a ** x };
const FORMULA = { linear: (a: string) => `y = ${a}·x`, power: (a: string) => `y = x^${a}`, exponential: (a: string) => `y = ${a}^x` };
export function SliderPlot({ params, revealed, onTouch, onDescribe }: WidgetProps<{ fn: keyof typeof FN; label: string; min: number; max: number; value: number; xMax: number }>) {
  const [a, setA] = useState(params.value);
  const shown = revealed ? a : params.value; // the curve moves only after the prediction
  const f = (p: number, x: number) => FN[params.fn](p, x);
  const W = 280, H = 160, N = 40;
  const yMax = Math.max(1e-9, ...[params.min, params.max, params.value].flatMap((p) => Array.from({ length: N + 1 }, (_, i) => Math.abs(f(p, (params.xMax * i) / N)))).filter(Number.isFinite));
  const pts = Array.from({ length: N + 1 }, (_, i) => { const x = (params.xMax * i) / N; const y = Math.max(-yMax, Math.min(yMax, f(shown, x))); return `${(W * i) / N},${H - (H * y) / yMax}`; }).join(" ");
  const round = (v: number) => String(Math.round(v * 100) / 100);
  useEffect(() => {
    onDescribe(`${FORMULA[params.fn](round(shown))}. At x = ${params.xMax}, y is ${round(f(shown, params.xMax))}.`);
  }, [shown, params, onDescribe]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md rounded-lg bg-[var(--el-surface-2)]" role="img" aria-label={FORMULA[params.fn](round(shown))}>
        <polyline points={pts} fill="none" stroke="var(--el-pink)" strokeWidth="2" />
      </svg>
      <p className="el-mono text-sm">{FORMULA[params.fn](round(a))} · at x = {params.xMax}, y = {revealed ? round(f(a, params.xMax)) : a === params.value ? round(f(a, params.xMax)) : Q}</p>
      <Slider label={params.label} value={a} min={params.min} max={params.max} step={(params.max - params.min) / 100} unit="" onChange={(v) => { onTouch(); setA(v); }} />
    </div>
  );
}
