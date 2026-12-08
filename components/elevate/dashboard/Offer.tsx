"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { post } from "@/components/elevate/player/post";
import { CLASSES, type ClassId } from "@/lib/elevate/classes";

type S = "open" | "switched" | "closed";

/** The one-time 14-day offer: one click to switch, one click to undo. */
export function Offer({ current, suggested }: { current: ClassId; suggested: ClassId }) {
  const router = useRouter();
  const [state, setState] = useState<S>("open");
  useEffect(() => { void post("/api/elevate/profile", { action: "offer-seen" }); }, []);
  if (state === "closed") return null;

  const act = async (body: object, next: S) => {
    if (await post("/api/elevate/profile", body)) { setState(next); router.refresh(); }
  };
  return (
    <div className="el-card flex flex-wrap items-center justify-between gap-4 p-5" data-active="true" role="region" aria-label="A suggestion">
      {state === "open" ? (
        <>
          <p className="el-body text-[var(--el-ink)]">You open the {CLASSES[suggested].name} way most. Start there instead?</p>
          <div className="flex items-center gap-4">
            <button type="button" className="el-link" onClick={() => setState("closed")}>Keep {CLASSES[current].name}</button>
            <button type="button" className="el-btn el-btn-sm" onClick={() => void act({ action: "class", class: suggested }, "switched")}>Switch to {CLASSES[suggested].name}</button>
          </div>
        </>
      ) : (
        <>
          <p className="el-body text-[var(--el-ink)]">Switched to {CLASSES[suggested].name}.</p>
          <button type="button" className="el-link" onClick={() => void act({ action: "undo-class" }, "closed")}>Undo</button>
        </>
      )}
    </div>
  );
}
