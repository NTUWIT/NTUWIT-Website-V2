"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/beyond-binary/gsap";
import { AWARDS_PATH, services, REGISTER_URL } from "@/lib/beyond-binary/data";
import { Button } from "@/components/beyond-binary/ui/Button";
import { InView } from "@/components/beyond-binary/ui/InView";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";

/**
 * c-sticky-carousel: a sticky heading, then full-width cards that pin and stack.
 * Each card shrinks and fades back as the next one slides over it.
 */
export function Services() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1000px)", () => {
        const cards = gsap.utils.toArray<HTMLElement>("[data-svc-card]");
        cards.forEach((card, i) => {
          const next = cards[i + 1];
          if (!next) return;
          const inner = card.querySelector("[data-svc-inner]");
          gsap
            .timeline({
              scrollTrigger: { trigger: next, start: "top bottom", end: "top 40px", scrub: true },
            })
            // the covered card pulls in from both sides (content reflows, like the
            // reference) while it sinks back and dims
            .fromTo(card, { marginLeft: "0%", marginRight: "0%" }, { marginLeft: "10%", marginRight: "10%", ease: "power1.in" }, 0)
            .to(card, { scale: 0.94, y: -10, ease: "none" }, 0)
            .to(inner, { opacity: 0.3, ease: "none" }, 0);
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="services" className="relative">
      <div className="sticky top-[100px] z-0 pb-[60px] text-center max-md:static max-md:pb-10">
        <Scramble
          as="h2"
          lines={[[services.heading[0]], [{ text: services.heading[1], className: "uline" }]]}
          className="text-h3 font-normal leading-[0.9] tracking-[-0.02em] max-md:text-h3-m"
        />
      </div>

      <div className="relative z-10 px-3">
        {services.items.map((s, i) => (
          <article
            key={s.index}
            data-svc-card
            className={cn(
              "sticky top-[40px] mb-3 origin-top overflow-hidden rounded-card will-change-transform max-md:static max-md:mb-3",
              s.bg,
              s.dark ? "text-white" : "text-ink",
              i === 0 ? "min-h-[867px]" : "min-h-[816px]",
              "max-md:min-h-0",
            )}
          >
            <InView threshold={0.05} className="h-full">
              <div data-svc-inner className="flex h-full min-h-[inherit] flex-col p-3">
                <header className="grid grid-cols-12 items-start max-md:grid-cols-1">
                  <span className="col-span-8 pt-[22px] text-index font-light leading-[0.6] tracking-[-0.02em] max-md:pt-4 max-md:text-[80px]">
                    {s.index}
                  </span>
                  <h3 className="col-span-4 pt-[18px] text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:mt-10 max-md:text-h4-m">
                    <Scramble lines={s.title} as="span" stagger={0.4} duration={0.4} />
                  </h3>
                </header>

                <div className="mt-auto grid grid-cols-12 gap-3 pt-[140px] max-md:grid-cols-1 max-md:pt-8">
                  <div className="col-span-7 max-md:order-2">
                    <MediaSlot
                      src={s.src}
                      poster={s.poster}
                      fill={s.fill}
                      overlay={s.fill}
                      label={`service-${s.index}`}
                      className="u-anim aspect-[823/527] w-full rounded-box"
                    />
                  </div>
                  <div className="col-span-1 max-md:hidden" />
                  <div className="col-span-4 max-md:order-1">
                    <p className={cn("u-anim -d1 max-w-[380px] text-p3 max-md:text-p3-m max-md:leading-[1.2]", s.dark ? "text-white/85" : "text-ink/65")}>
                      <span className={cn("font-normal", s.dark ? "text-white" : "text-ink")}>{s.lead}</span>
                      {s.text}
                    </p>
                    <div className="u-anim -d2 mt-8 flex flex-wrap gap-[3px] max-md:mt-6">
                      <Button label={s.cta} variant="dark" href={REGISTER_URL} />
                      {i === 0 && <Button label="See the awards" variant="pink" href={AWARDS_PATH} />}
                    </div>
                  </div>
                </div>
              </div>
            </InView>
          </article>
        ))}
      </div>
    </section>
  );
}
