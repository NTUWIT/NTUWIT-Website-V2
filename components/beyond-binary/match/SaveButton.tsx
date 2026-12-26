"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";

export type SaveState = "idle" | "saving" | "saved" | "failed";
const COLOUR: Record<SaveState, string> = { idle: "bg-pink hover:bg-pink-deep", saving: "bg-pink", saved: "bg-[#15803D]", failed: "bg-pink-deep" };
const SAY: Record<SaveState, string> = { idle: "", saving: "Saving", saved: "Saved", failed: "Not saved" };

/** One button that shows how the save went: a spinner, then a green tick that draws itself, or a shake. */
export function SaveButton({ state, onClick }: { state: SaveState; onClick: () => void }) {
  return (
    <>
      <motion.button
        type="button"
        onClick={onClick}
        aria-disabled={state === "saving" || state === "saved"}
        animate={state === "failed" ? { x: [0, -9, 8, -6, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.45 }}
        className={cn("relative h-[54px] w-full overflow-hidden rounded-btn text-p3 text-white transition-colors duration-500", COLOUR[state])}
      >
        {state === "saved" && (
          <motion.span aria-hidden="true" className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/35" initial={{ scale: 0, opacity: 1 }} animate={{ scale: 14, opacity: 0 }} transition={{ duration: 0.9, ease: "easeOut" }} />
        )}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={state === "failed" ? "idle" : state}
            className="relative flex items-center justify-center gap-3"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.2 }}
          >
            {state === "saving" ? (
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/35 border-t-white" />
            ) : state === "saved" ? (
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <motion.path d="M4.5 12.5 10 18 19.5 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.08, ease: "easeOut" }} />
              </svg>
            ) : (
              <>
                {state === "failed" && <Icon name="alert" width={2.4} />}
                Save
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <span role="status" className="sr-only">{SAY[state]}</span>
    </>
  );
}
