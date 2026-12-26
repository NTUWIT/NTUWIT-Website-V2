"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/beyond-binary/cn";
import { labelOf, tagOf, wordOf, type Kind } from "@/lib/beyond-binary/match/catalog";

/** Each kind of block keeps one colour everywhere: shelf, sentence, chat and profile. */
export const TONES: Record<Kind, string> = {
  role: "bg-pink-deep text-white",
  skill: "bg-night-soft text-white",
  trait: "bg-[#FFD3B8] text-ink",
  track: "bg-[#C9D7F0] text-ink",
};

const EASE = [0.215, 0.61, 0.355, 1] as const;

type Props = {
  kind: Kind;
  id: string;
  /** Mid-sentence wording ("a designer") or a standalone tag ("Designer"). */
  as?: "word" | "tag";
  onClick?: () => void;
  /** Shows a cross and reads out as a remove button. */
  removable?: boolean;
  /** Blocks sharing a scope fly between the shelf and the sentence. */
  scope?: string;
  /** White, for blocks on offer in the profile form. */
  plain?: boolean;
  className?: string;
};

export function Block({ kind, id, as = "tag", onClick, removable, scope, plain, className }: Props) {
  const text = as === "word" ? wordOf(kind, id) : tagOf(kind, id);
  const cls = cn(
    "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-btn px-[14px] text-[15px] leading-none tracking-[-0.01em]",
    plain ? "bg-white text-ink" : TONES[kind],
    className,
  );
  if (!onClick) return <span className={cls}>{text}</span>;
  return (
    <motion.button
      type="button"
      layout
      layoutId={scope && `${scope}-${kind}-${id}`}
      transition={{ duration: 0.45, ease: EASE }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-label={removable ? `Remove ${labelOf(kind, id)}` : `Add ${labelOf(kind, id)}`}
      className={cn(cls, "transition-[filter] duration-300", plain ? "hover:brightness-95" : "hover:brightness-110")}
    >
      {text}
      <svg viewBox="0 0 10 10" className="h-[9px] w-[9px] opacity-70" fill="none" aria-hidden="true">
        <path d={removable ? "M1 1l8 8M9 1 1 9" : "M5 0.5v9M0.5 5h9"} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </motion.button>
  );
}
