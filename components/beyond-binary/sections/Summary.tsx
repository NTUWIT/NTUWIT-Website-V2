"use client";

import { summary } from "@/lib/beyond-binary/data";
import { InView } from "@/components/beyond-binary/ui/InView";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

export function Summary() {
  return (
    <section id="home-summary" className="mt-huge max-md:mt-huge-m">
      <div className="pl-[120px] pr-[150px] max-lg:pr-12 max-md:px-3">
        <Scramble
          as="p"
          lines={[summary.statement]}
          duration={0.4}
          stagger={0.6}
          className="max-w-[1200px] font-serif text-h3 font-[340] leading-[0.95] tracking-[-0.02em] max-md:text-h3-m max-md:leading-[1]"
        />
      </div>

      <InView
        threshold={0.05}
        className="mt-big grid grid-cols-[46.4%_26.6%_1fr_17.3%] items-start pl-[120px] pr-3 text-ink max-md:mt-big-m max-md:grid-cols-1 max-md:gap-6 max-md:pl-[24%] max-md:pr-3"
      >
        <p className="u-anim pt-1 text-tiny uppercase">{summary.label}</p>
        <div className="max-md:order-2">
          <span className="u-anim -d1 inline-block rounded-pill bg-tag px-4 py-3 text-tiny">{summary.tag}</span>
          <div className="mt-[52px] max-w-[356px] text-p3 text-muted max-md:mt-6 max-md:text-p3-m max-md:leading-[1.2]">
            <p className="u-anim -d2">
              <span className="font-normal text-ink">{summary.lead}</span>
              {summary.body}
            </p>
            <p className="u-anim -d3 mt-[1.2em]">{summary.body2}</p>
          </div>
        </div>
        <div className="max-md:hidden" />
        <div className="u-anim -d2 max-md:order-3">
          <MediaSlot
            src="/beyond-binary/bb26/summary.mp4"
            poster="/beyond-binary/bb26/summary.jpg"
            fill="fill-pink-glow"
            overlay="fill-pink-glow"
            label="summary-video"
            className="aspect-[231/269] w-full rounded-box max-md:aspect-square"
          />
        </div>
      </InView>
    </section>
  );
}
