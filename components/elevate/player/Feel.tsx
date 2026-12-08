"use client";

import { useState } from "react";

import { post } from "./post";

const OPTIONS = ["Clear", "Hard but fine", "Lost"] as const;

/** One tap, private, after a lesson is done. */
export function Feel({ nodeId }: { nodeId: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="How did that lesson feel?">
      <span className="text-sm text-[var(--el-ink-3)]">How did that feel?</span>
      {OPTIONS.map((o) => (
        <button key={o} type="button" className="el-pill" aria-pressed={picked === o} disabled={!!picked && picked !== o}
          onClick={() => { if (picked) return; setPicked(o); void post("/api/elevate/profile", { action: "signal", kind: "lesson-feel", ref: nodeId, value: o }); }}>
          {o}
        </button>
      ))}
    </div>
  );
}
