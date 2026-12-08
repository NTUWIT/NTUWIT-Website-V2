"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/beyond-binary/gsap";
import { cn } from "@/lib/beyond-binary/cn";

/**
 * Hover label: on pointer-enter of the nearest `.group` ancestor, every glyph
 * flickers out and back in at a random moment, the same scramble feel as the
 * hero headline. (Name kept as `Roll` so every button picks it up.)
 */
export function Roll({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const host = (el.closest(".group") as HTMLElement | null) ?? el.parentElement;
    if (!host) return;
    const chars = el.querySelectorAll<HTMLElement>("[data-fc]");
    let tl: gsap.core.Timeline | null = null;
    const play = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      tl?.kill();
      tl = gsap.timeline();
      tl.to(chars, {
        keyframes: { opacity: [1, 0, 0.25, 0, 1] },
        duration: 0.42,
        ease: "none",
        stagger: { amount: 0.3, from: "random" },
      });
    };
    host.addEventListener("pointerenter", play);
    host.addEventListener("focusin", play);
    return () => {
      host.removeEventListener("pointerenter", play);
      host.removeEventListener("focusin", play);
      tl?.kill();
    };
  }, [text]);

  return (
    <span ref={ref} className={cn("inline-flex whitespace-pre leading-none", className)} aria-label={text}>
      {Array.from(text).map((c, i) => (
        <span key={i} aria-hidden="true" data-fc className="inline-block whitespace-pre">
          {c}
        </span>
      ))}
    </span>
  );
}
