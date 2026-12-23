"use client";

import { useEffect } from "react";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";

/** The header and scrolling wait for the event page's intro; pages without one release them straight away. */
export function IntroSkip() {
  const { setIntroDone } = useUI();
  useEffect(() => setIntroDone(true), [setIntroDone]);
  return null;
}
