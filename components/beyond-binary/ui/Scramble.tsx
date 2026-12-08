"use client";

import { useEffect, useRef, type ElementType } from "react";
import { gsap } from "@/lib/beyond-binary/gsap";
import { cn } from "@/lib/beyond-binary/cn";

type Segment = string | { text: string; className?: string };

type Props = {
  /** Each entry is a line; lines are joined by <br/> like the source markup. */
  lines: Segment[] | Segment[][];
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  /** "view" plays when scrolled in; "manual" waits for `play` */
  trigger?: "view" | "manual";
  play?: boolean;
  delay?: number;
  /** per-char fade duration (data-scramble-duration) */
  duration?: number;
  /** total random spread (data-scramble-stagger) */
  stagger?: number;
  /** remove <br/> between lines on small screens */
  softBreaks?: boolean;
  onDone?: () => void;
};

/**
 * Random-order character reveal used across the original site
 * (data-scramble-auto / data-module-scramble). Each glyph flickers in at a random
 * moment inside the stagger window, while underline spans (`.uline`) draw in after.
 */
export function Scramble({
  lines,
  as = "div",
  className,
  trigger = "view",
  play,
  delay = 0,
  duration = 0.4,
  stagger = 0.5,
  softBreaks,
  onDone,
}: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const played = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const run = () => {
    const el = ref.current;
    if (!el || played.current) return;
    played.current = true;
    const chars = el.querySelectorAll<HTMLElement>(".sc-char");
    gsap.set(chars, { opacity: 0 });
    gsap
      .timeline({
        delay,
        onStart: () => el.classList.add("is-inview"),
        onComplete: () => onDoneRef.current?.(),
      })
      .to(chars, {
        keyframes: { opacity: [0, 0.35, 0.1, 1] },
        duration,
        ease: "none",
        stagger: { amount: stagger, from: "random" },
      });
  };

  useEffect(() => {
    if (trigger !== "view") return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: "0px 0px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  useEffect(() => {
    if (trigger === "manual" && play) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, play]);

  const normalized: Segment[][] = (Array.isArray(lines[0]) ? lines : (lines as Segment[]).map((l) => [l])) as Segment[][];

  const content = normalized.map((line, li) => (
    <span key={li}>
      {li > 0 && <br className={softBreaks ? "max-md:hidden" : undefined} />}
      {li > 0 && softBreaks && <span className="md:hidden"> </span>}
      {line.map((seg, si) => {
        const text = typeof seg === "string" ? seg : seg.text;
        const cls = typeof seg === "string" ? undefined : seg.className;
        const words = text.split(/(\s+)/);
        return (
          <span key={si} className={cls}>
            {words.map((w, wi) =>
              /^\s+$/.test(w) ? (
                " "
              ) : (
                <span key={wi} className="sc-word">
                  {Array.from(w).map((c, ci) => (
                    <span key={ci} className="sc-char">
                      {c}
                    </span>
                  ))}
                </span>
              ),
            )}
          </span>
        );
      })}
    </span>
  ));

  const label = normalized.map((l) => l.map((s) => (typeof s === "string" ? s : s.text)).join("")).join(" ");

  const Tag = as as ElementType;
  return (
    <Tag ref={ref} className={cn(className)} aria-label={label}>
      <span aria-hidden="true">{content}</span>
    </Tag>
  );
}
