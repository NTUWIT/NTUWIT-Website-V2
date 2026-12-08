"use client";

import { createElement, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/beyond-binary/cn";

/** Adds `is-inview` once the element enters the viewport (locomotive-style data-scroll). */
export function useInView<T extends Element>(opts: { threshold?: number; rootMargin?: string; once?: boolean } = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  const { threshold = 0.05, rootMargin = "0px 0px -2% 0px", once = true } = opts;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin, once]);

  return [ref, inView] as const;
}

type InViewProps = {
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  children?: React.ReactNode;
  id?: string;
  threshold?: number;
};

export function InView({ as = "div", className, children, id, threshold }: InViewProps) {
  const [ref, inView] = useInView<HTMLElement>({ threshold });
  return createElement(as, { ref, id, className: cn(className, inView && "is-inview") }, children);
}
