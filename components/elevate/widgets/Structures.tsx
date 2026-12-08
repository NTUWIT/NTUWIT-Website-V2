"use client";

import { useEffect, useState } from "react";

import type { WidgetProps } from "./Widget";

/* Data-structure widgets. Each shows the starting state, hides the consequence
   ("?") until the learner predicts, and describes itself in words. */

const Q = "?";
const Step = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" className="el-pill" disabled={disabled} onClick={onClick}>{children}</button>
);
const Cell = ({ v, on, label }: { v: React.ReactNode; on?: boolean; label?: string }) => (
  <div className="flex flex-col items-center gap-1">
    <span className={`el-mono flex h-10 min-w-10 items-center justify-center rounded-md border px-2 ${on ? "border-[var(--el-pink)] bg-[var(--el-pink-wash)]" : "border-[var(--el-hairline)]"}`}>{v}</span>
    <span className="el-mono h-4 text-xs text-[var(--el-pink)]">{label}</span>
  </div>
);

/* ---------- array-stepper ---------- */
const FOLD = { sum: (a: number, b: number) => a + b, max: (a: number, b: number) => Math.max(a, b), min: (a: number, b: number) => Math.min(a, b) };
export function ArrayStepper({ params, revealed, onTouch, onDescribe }: WidgetProps<{ values: number[]; op: keyof typeof FOLD }>) {
  const [i, setI] = useState(-1);
  const acc = i < 0 ? null : params.values.slice(0, i + 1).reduce(FOLD[params.op]);
  useEffect(() => {
    onDescribe(params.values.map((v, k) => `Index ${k}, value ${v}: the ${params.op} so far is ${params.values.slice(0, k + 1).reduce(FOLD[params.op])}.`).join("\n"));
  }, [params, onDescribe]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{params.values.map((v, k) => <Cell key={k} v={v} on={k === i} label={k === i ? "i" : ""} />)}</div>
      <p className="el-mono text-sm">{params.op} = {acc === null ? "—" : revealed ? acc : Q}</p>
      <div className="flex gap-2">
        <Step disabled={i >= params.values.length - 1} onClick={() => { onTouch(); setI(i + 1); }}>Step</Step>
        <Step disabled={i < 0} onClick={() => setI(-1)}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- pointer-walk ---------- */
export function PointerWalk({ params, revealed, onTouch, onDescribe }: WidgetProps<{ values: number[]; target: number }>) {
  const n = params.values.length;
  const [[l, r], set] = useState<[number, number]>([0, n - 1]);
  const sum = params.values[l]! + params.values[r]!;
  const verdict = sum === params.target ? "found it" : sum < params.target ? "too small, move left pointer right" : "too big, move right pointer left";
  useEffect(() => {
    onDescribe(`Left pointer at index ${l} (${params.values[l]}), right pointer at index ${r} (${params.values[r]}). Their sum is ${sum}; the target is ${params.target}: ${verdict}.`);
  }, [l, r, sum, verdict, params, onDescribe]);
  const move = (d: [number, number]) => { onTouch(); set(d); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{params.values.map((v, k) => <Cell key={k} v={v} on={k === l || k === r} label={k === l && k === r ? "L R" : k === l ? "L" : k === r ? "R" : ""} />)}</div>
      <p className="el-mono text-sm">{params.values[l]} + {params.values[r]} = {revealed ? `${sum} (${verdict})` : Q} · target {params.target}</p>
      <div className="flex flex-wrap gap-2">
        <Step disabled={l + 1 >= r} onClick={() => move([l + 1, r])}>Move L right</Step>
        <Step disabled={r - 1 <= l} onClick={() => move([l, r - 1])}>Move R left</Step>
        <Step onClick={() => set([0, n - 1])}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- stack-queue ---------- */
export function StackQueue({ params, revealed, onTouch, onDescribe }: WidgetProps<{ kind: "stack" | "queue"; push: string[] }>) {
  const [items, setItems] = useState<string[]>([]);
  const [next, setNext] = useState(0);
  const [out, setOut] = useState<string[]>([]);
  const stack = params.kind === "stack";
  useEffect(() => {
    onDescribe(`A ${params.kind} holding ${items.length ? items.join(", ") : "nothing"} (${stack ? "top is last" : "front is first"}). Popped so far: ${out.join(", ") || "nothing"}.`);
  }, [items, out, stack, params.kind, onDescribe]);
  const pop = () => { onTouch(); const v = stack ? items.at(-1)! : items[0]!; setItems(stack ? items.slice(0, -1) : items.slice(1)); setOut([...out, v]); };
  return (
    <div className="space-y-4">
      <div className="flex min-h-16 flex-wrap items-end gap-2" aria-label={params.kind}>
        {items.map((v, k) => <Cell key={`${v}-${k}`} v={v} label={stack ? (k === items.length - 1 ? "top" : "") : k === 0 ? "front" : ""} />)}
        {!items.length && <span className="text-sm text-[var(--el-ink-3)]">Empty</span>}
      </div>
      <p className="el-mono text-sm">popped: {out.map((v, k) => (k === out.length - 1 && !revealed ? Q : v)).join(", ") || "—"}</p>
      <div className="flex flex-wrap gap-2">
        <Step disabled={next >= params.push.length} onClick={() => { setItems([...items, params.push[next]!]); setNext(next + 1); }}>Push {params.push[next] ?? ""}</Step>
        <Step disabled={!items.length} onClick={pop}>Pop</Step>
        <Step onClick={() => { setItems([]); setNext(0); setOut([]); }}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- tree-builder ---------- */
type T = { v: number; l?: T; r?: T };
const insert = (t: T | undefined, v: number): T => (!t ? { v } : v < t.v ? { ...t, l: insert(t.l, v) } : { ...t, r: insert(t.r, v) });
function place(t: T | undefined, depth = 0, out: { v: number; x: number; y: number; parent?: number }[] = [], parent?: number) {
  if (!t) return out;
  place(t.l, depth + 1, out, t.v);
  out.push({ v: t.v, x: out.length, y: depth, parent });
  place(t.r, depth + 1, out, t.v);
  return out;
}
const pathTo = (t: T | undefined, v: number, at: string[] = []): string[] => (!t ? at : v === t.v ? at : v < t.v ? pathTo(t.l, v, [...at, `left of ${t.v}`]) : pathTo(t.r, v, [...at, `right of ${t.v}`]));

export function TreeBuilder({ params, revealed, onTouch, onDescribe }: WidgetProps<{ values: number[] }>) {
  const [k, setK] = useState(0);
  const all = params.values.slice(0, k).reduce<T | undefined>(insert, undefined);
  const shown = revealed ? all : params.values.slice(0, Math.max(0, k - 1)).reduce<T | undefined>(insert, undefined);
  const nodes = place(shown);
  const pos = new Map(nodes.map((n) => [n.v, n]));
  const W = Math.max(1, nodes.length) * 44 + 20;
  const H = (Math.max(0, ...nodes.map((n) => n.y)) + 1) * 56 + 10;
  useEffect(() => {
    onDescribe(params.values.slice(0, k).map((v, i) => { const t = params.values.slice(0, i).reduce<T | undefined>(insert, undefined); const p = pathTo(t, v); return `${v} goes ${p.length ? p.join(", then ") : "at the root"}.`; }).join("\n") || "The tree is empty.");
  }, [k, params.values, onDescribe]);
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        {nodes.length ? (
          <svg width={W} height={H} role="img" aria-label="Binary search tree">
            {nodes.map((n) => n.parent !== undefined && pos.get(n.parent) && (
              <line key={`e${n.v}`} x1={30 + n.x * 44} y1={25 + n.y * 56} x2={30 + pos.get(n.parent)!.x * 44} y2={25 + pos.get(n.parent)!.y * 56} stroke="var(--el-hairline)" strokeWidth="2" />
            ))}
            {nodes.map((n) => (
              <g key={n.v}>
                <circle cx={30 + n.x * 44} cy={25 + n.y * 56} r="18" fill="var(--el-surface-2)" stroke={n.v === params.values[k - 1] ? "var(--el-pink)" : "var(--el-hairline)"} strokeWidth="2" />
                <text x={30 + n.x * 44} y={30 + n.y * 56} textAnchor="middle" className="el-mono" fontSize="13" fill="var(--el-ink)">{n.v}</text>
              </g>
            ))}
          </svg>
        ) : <p className="text-sm text-[var(--el-ink-3)]">Empty tree</p>}
      </div>
      {!revealed && k > 0 && <p className="el-mono text-sm">Where does {params.values[k - 1]} go? {Q}</p>}
      <div className="flex flex-wrap gap-2">
        <Step disabled={k >= params.values.length} onClick={() => { onTouch(); setK(k + 1); }}>Insert {params.values[k] ?? ""}</Step>
        <Step disabled={!k} onClick={() => setK(0)}>Reset</Step>
      </div>
    </div>
  );
}

/* ---------- graph-traverse ---------- */
export function traverse(p: { nodes: string[]; edges: [string, string][]; start: string; mode: "bfs" | "dfs" }) {
  const adj = new Map(p.nodes.map((n) => [n, [] as string[]]));
  for (const [a, b] of p.edges) { adj.get(a)!.push(b); adj.get(b)!.push(a); }
  for (const l of adj.values()) l.sort();
  const steps: { visit: string; frontier: string[] }[] = [];
  const seen = new Set<string>();
  const front = [p.start];
  while (front.length) {
    const v = p.mode === "bfs" ? front.shift()! : front.pop()!;
    if (seen.has(v)) continue;
    seen.add(v);
    const next = adj.get(v)!.filter((w) => !seen.has(w));
    front.push(...(p.mode === "bfs" ? next : [...next].reverse()));
    steps.push({ visit: v, frontier: [...front].filter((w, i, a) => !seen.has(w) && a.indexOf(w) === i) });
  }
  return steps;
}

export function GraphTraverse({ params, revealed, onTouch, onDescribe }: WidgetProps<{ nodes: string[]; edges: [string, string][]; start: string; mode: "bfs" | "dfs" }>) {
  const steps = traverse(params);
  const [k, setK] = useState(0);
  const visited = steps.slice(0, k).map((s) => s.visit);
  const frontier = k ? steps[k - 1]!.frontier : [params.start];
  const R = 110, C = 130;
  const at = (n: string) => { const a = (2 * Math.PI * params.nodes.indexOf(n)) / params.nodes.length - Math.PI / 2; return [C + R * Math.cos(a), C + R * Math.sin(a)] as const; };
  useEffect(() => {
    onDescribe(steps.map((s, i) => `Step ${i + 1}: visit ${s.visit}. ${params.mode === "bfs" ? "Queue" : "Stack"}: ${s.frontier.join(", ") || "empty"}.`).join("\n"));
  }, [steps, params.mode, onDescribe]);
  return (
    <div className="space-y-4">
      <svg viewBox="0 0 260 260" className="mx-auto w-full max-w-xs" role="img" aria-label={`Graph, ${params.mode.toUpperCase()} from ${params.start}`}>
        {params.edges.map(([a, b]) => { const [x1, y1] = at(a); const [x2, y2] = at(b); return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--el-hairline)" strokeWidth="2" />; })}
        {params.nodes.map((n) => {
          const [x, y] = at(n);
          const order = visited.indexOf(n);
          const lit = revealed ? order >= 0 : n === params.start && k > 0;
          return (
            <g key={n}>
              <circle cx={x} cy={y} r="18" fill={lit ? "var(--el-pink-wash)" : "var(--el-surface-2)"} stroke={lit ? "var(--el-pink)" : "var(--el-hairline)"} strokeWidth="2" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fill="var(--el-ink)">{n}</text>
              {revealed && order >= 0 && <text x={x + 20} y={y - 14} fontSize="11" fill="var(--el-pink)">{order + 1}</text>}
            </g>
          );
        })}
      </svg>
      <p className="el-mono text-sm">visited: {revealed ? visited.join(" → ") || "—" : k ? Q : "—"} · {params.mode === "bfs" ? "queue" : "stack"}: {revealed || !k ? frontier.join(", ") || "empty" : Q}</p>
      <div className="flex gap-2">
        <Step disabled={k >= steps.length} onClick={() => { onTouch(); setK(k + 1); }}>Step</Step>
        <Step disabled={!k} onClick={() => setK(0)}>Reset</Step>
      </div>
    </div>
  );
}
