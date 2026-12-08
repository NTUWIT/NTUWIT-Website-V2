"use client";

import { useState } from "react";

import type { Trace } from "@/lib/elevate/widgets/registry";
import { tutorUrls } from "@/lib/visualization/python-tutor";

import { BoxModel } from "./BoxModel";
import { FlexPlayground } from "./FlexPlayground";
import { ArrayStepper, GraphTraverse, PointerWalk, StackQueue, TreeBuilder } from "./Structures";
import { GitGraph, RequestLifecycle, SliderPlot, StateMachine } from "./Systems";
import { TruthTable } from "./TruthTable";

/**
 * Every widget: one thing to change, a visible consequence, and a prediction
 * before the reveal. The first change opens the prediction prompt; the
 * consequence stays hidden until the learner commits a guess.
 */
export type WidgetProps<P> = {
  params: P;
  /** False until the learner has predicted. Widgets hide their consequence. */
  revealed: boolean;
  /** Call on the first change. */
  onTouch: () => void;
  /** Step-by-step text of the current state, for the description panel. */
  onDescribe: (text: string) => void;
};

type Any = React.ComponentType<WidgetProps<never>>;
const COMPONENTS: Record<string, Any> = {
  "box-model": BoxModel as Any,
  "flex-playground": FlexPlayground as Any,
  "truth-table": TruthTable as Any,
  "array-stepper": ArrayStepper as Any,
  "pointer-walk": PointerWalk as Any,
  "stack-queue": StackQueue as Any,
  "tree-builder": TreeBuilder as Any,
  "graph-traverse": GraphTraverse as Any,
  "request-lifecycle": RequestLifecycle as Any,
  "git-graph": GitGraph as Any,
  "state-machine": StateMachine as Any,
  "slider-plot": SliderPlot as Any,
};

export function Widget({ widget, params, prompt }: { widget: string; params: Record<string, unknown>; prompt: string }) {
  const [phase, setPhase] = useState<"idle" | "predict" | "revealed">("idle");
  const [guess, setGuess] = useState("");
  const [description, setDescription] = useState("");
  // The validator rejects unknown and unbuilt widgets, so this only guards stale content.
  const C = COMPONENTS[widget];
  if (!C) return null;
  const trace = (params as { trace?: Trace }).trace;

  return (
    <figure className="el-card space-y-4 p-5" data-llm="content" data-llm-label={`Interactive: ${widget}`}>
      <C
        params={params as never}
        revealed={phase === "revealed"}
        onTouch={() => setPhase((p) => (p === "idle" ? "predict" : p))}
        onDescribe={setDescription}
      />
      {phase === "predict" && (
        <form
          className="space-y-2 border-t border-[var(--el-hairline)] pt-4"
          onSubmit={(e) => { e.preventDefault(); if (guess.trim()) setPhase("revealed"); }}
        >
          <label className="block text-sm text-[var(--el-ink)]" htmlFor={`guess-${widget}`}>{prompt}</label>
          <div className="flex gap-2">
            <input id={`guess-${widget}`} className="el-input flex-1" value={guess} onChange={(e) => setGuess(e.target.value)} autoFocus placeholder="Your prediction" />
            <button className="el-btn el-btn-sm" disabled={!guess.trim()}>Show me</button>
          </div>
        </form>
      )}
      {phase === "revealed" && guess && <p className="text-sm text-[var(--el-ink-3)]">You predicted: {guess}</p>}
      {phase === "idle" && <figcaption className="text-sm text-[var(--el-ink-3)]">{prompt}</figcaption>}
      {trace && <a href={tutorUrls(trace.code, trace.lang).externalUrl} target="_blank" rel="noopener noreferrer" className="el-link text-sm">Trace the code in Python Tutor <span className="el-arrow" aria-hidden>↗</span></a>}
      <details className="text-sm text-[var(--el-ink-2)]">
        <summary className="cursor-pointer text-[var(--el-ink-3)]">Describe this in words</summary>
        <p className="mt-2 whitespace-pre-line" aria-live="polite">{phase === "revealed" ? description : "Make a prediction first, then the description appears."}</p>
      </details>
    </figure>
  );
}

/** A labelled range input, the one control most widgets need. */
export function Slider({ label, value, min, max, step = 1, unit = "px", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-sm text-[var(--el-ink-2)]">
      <span className="w-20">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-[var(--el-pink)]" />
      <span className="el-mono w-12 text-right text-[var(--el-ink)]">{Math.round(value * 100) / 100}{unit}</span>
    </label>
  );
}
