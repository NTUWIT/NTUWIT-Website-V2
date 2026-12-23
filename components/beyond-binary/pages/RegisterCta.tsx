"use client";

import { REGISTER_URL } from "@/lib/beyond-binary/data";
import { Button } from "@/components/beyond-binary/ui/Button";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

/** Closing row shared by the timeline and awards pages, on the site's fine-divider grid. */
export function RegisterCta({ text, next }: { text: string; next: { label: string; href: string } }) {
  return (
    <section className="mt-big px-3 pb-big max-md:mt-big-m max-md:pb-big-m">
      <InView className="grid grid-cols-[minmax(0,729fr)_minmax(0,717fr)] border-t border-tag max-md:grid-cols-1">
        <div className="px-6 pt-10 max-md:px-3 max-md:pb-8">
          <Scramble
            as="h2"
            lines={[["Ready to"], [{ text: "claim your spot?", className: "uline" }]]}
            className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
          />
        </div>
        <div className="mt-10 border-l border-tag pl-3 max-md:mt-0 max-md:border-l-0">
          <p className="u-anim -d1 max-w-[420px] text-p3 text-muted max-md:text-p3-m max-md:leading-[1.3]">{text}</p>
          <div className="u-anim -d2 mt-8 flex flex-wrap gap-[3px]">
            <Button label="Register Now" variant="pink" href={REGISTER_URL} />
            <Button label={next.label} variant="dark" href={next.href} />
          </div>
        </div>
      </InView>
    </section>
  );
}
