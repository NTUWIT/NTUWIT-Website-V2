"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, ScrollTrigger } from "@/lib/beyond-binary/gsap";
import { useUI } from "./UIProvider";

/** Lenis smooth scrolling driven by GSAP's ticker so ScrollTrigger stays in sync. */
export function SmoothScroll() {
  const { lenisRef, introDone } = useUI();

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.14,
      smoothWheel: true,
      wheelMultiplier: 1.25,
      touchMultiplier: 1.8,
    });
    lenisRef.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    lenis.stop();

    // Images, videos and fonts settle after the first layout (much later on a phone connection), which
    // shifts every section below them. Re-measure ScrollTriggers whenever the page height changes.
    let lastH = document.body.scrollHeight;
    let t = 0;
    const ro = new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (Math.abs(h - lastH) < 2) return;
      lastH = h;
      window.clearTimeout(t);
      t = window.setTimeout(() => ScrollTrigger.refresh(), 200);
    });
    ro.observe(document.body);

    return () => {
      ro.disconnect();
      window.clearTimeout(t);
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [lenisRef]);

  useEffect(() => {
    const l = lenisRef.current;
    if (!l) return;
    if (introDone) {
      l.start();
      document.documentElement.classList.remove("is-loading");
      ScrollTrigger.refresh();
      const { hash } = window.location;
      if (hash.length > 1 && document.getElementById(hash.slice(1))) l.scrollTo(hash, { immediate: true, force: true });
    } else {
      l.stop();
      document.documentElement.classList.add("is-loading");
    }
  }, [introDone, lenisRef]);

  return null;
}
