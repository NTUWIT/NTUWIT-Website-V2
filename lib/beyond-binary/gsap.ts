"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  gsap.defaults({ ease: "power2.out", duration: 1.2 });
}

/** easeOutCubic / easeInOutCubic — the two curves the source stylesheet uses */
export const EASE_OUT = "power2.out";
export const EASE_IN_OUT = "power2.inOut";
export const BEZ_OUT = [0.215, 0.61, 0.355, 1] as const;
export const BEZ_IN_OUT = [0.645, 0.045, 0.355, 1] as const;

export { gsap, ScrollTrigger, useGSAP };
