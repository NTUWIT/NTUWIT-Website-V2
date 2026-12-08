"use client";

import { Scramble } from "@/components/beyond-binary/ui/Scramble";

// Same look as the event page's first-load screen (Hero loader).
const titleCls =
  "text-center text-hero font-normal tracking-[-0.01em] max-md:text-[2.25rem] max-md:leading-[1.02] max-sm:text-[2rem]";

const MATCH_LINES = ["We're hard at work", "bringing this to you.", "Arriving 10 December."];

export function ComingSoon({ lines = MATCH_LINES }: { lines?: string[] }) {
  return (
    <main className="relative grid h-dvh place-items-center overflow-hidden bg-intro px-6 text-ink">
      <a href="/beyond-binary" className="absolute left-6 top-6 text-[14px] underline-offset-2 hover:underline">
        ← Beyond Binary
      </a>
      <Scramble
        as="h1"
        duration={0.6}
        stagger={1.4}
        lines={lines}
        className={titleCls}
      />
      <p className="absolute inset-x-0 bottom-[22px] text-center text-[12px] tabular-nums">[ coming soon ]</p>
    </main>
  );
}
