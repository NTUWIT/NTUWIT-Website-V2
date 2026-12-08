"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

const FINE = "(hover: hover) and (pointer: fine)";
const subscribeFine = (cb: () => void) => {
  const mq = window.matchMedia(FINE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const readFine = () => window.matchMedia(FINE).matches;
import { gsap } from "@/lib/beyond-binary/gsap";
import { cn } from "@/lib/beyond-binary/cn";

/**
 * Circular cursor that trails the pointer inside a zone (c-cursor).
 * Used for "Play Reel" on the hero/footer and "← Drag →" on testimonials.
 */
export function FollowCursor({
  zoneRef,
  children,
  className,
  size = 130,
}: {
  zoneRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
  size?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const fine = useSyncExternalStore(subscribeFine, readFine, () => false);

  useEffect(() => {
    const zone = zoneRef.current;
    const c = el.current;
    if (!zone || !c || !fine) return;
    gsap.set(c, { xPercent: -50, yPercent: -50, scale: 0, opacity: 0 });
    const xTo = gsap.quickTo(c, "x", { duration: 0.6, ease: "power3.out" });
    const yTo = gsap.quickTo(c, "y", { duration: 0.6, ease: "power3.out" });
    let inside = false;

    const move = (e: PointerEvent) => {
      const r = zone.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (!inside) {
        gsap.set(c, { x, y });
      }
      xTo(x);
      yTo(y);
    };
    const enter = (e: PointerEvent) => {
      move(e);
      inside = true;
      gsap.to(c, { scale: 1, opacity: 1, duration: 0.6, ease: "power3.out" });
    };
    const leave = () => {
      inside = false;
      gsap.to(c, { scale: 0, opacity: 0, duration: 0.5, ease: "power3.out" });
    };
    const down = () => gsap.to(c, { scale: 0.85, duration: 0.3 });
    const up = () => inside && gsap.to(c, { scale: 1, duration: 0.4 });
    zone.addEventListener("pointermove", move);
    zone.addEventListener("pointerenter", enter);
    zone.addEventListener("pointerleave", leave);
    zone.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      zone.removeEventListener("pointermove", move);
      zone.removeEventListener("pointerenter", enter);
      zone.removeEventListener("pointerleave", leave);
      zone.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, [zoneRef, fine]);

  if (!fine) return null;

  return (
    <div
      ref={el}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-30 grid place-items-center rounded-full text-[14px] text-white opacity-0 glass",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </div>
  );
}
