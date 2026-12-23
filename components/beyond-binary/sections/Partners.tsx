"use client";

import { partners } from "@/lib/beyond-binary/data";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";

export type Logo = { name: string; logo: string; ratio: number; withName?: boolean };

/**
 * A partner logo drawn in currentColor through a mask, so every brand sits in the
 * same ink. Sizes are balanced by area, so long wordmarks don't dwarf square marks.
 */
export function PartnerLogo({ l, area, className }: { l: Logo; area: number; className?: string }) {
  const h = Math.min(area * 0.6, Math.max(18, Math.sqrt((area * area) / 1.6 / l.ratio)));
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2", className)} title={l.name}>
      <span
        role="img"
        aria-label={l.name}
        className="block shrink-0 bg-current"
        style={{
          height: h,
          width: h * l.ratio,
          WebkitMask: `url(/beyond-binary/partners/${l.logo}.png) center / contain no-repeat`,
          mask: `url(/beyond-binary/partners/${l.logo}.png) center / contain no-repeat`,
        }}
      />
      {l.withName && (
        <span aria-hidden="true" className="font-medium leading-none tracking-[-0.02em]" style={{ fontSize: h * 0.72 }}>
          {l.name}
        </span>
      )}
    </span>
  );
}

/**
 * 2027 partners. Platinum partners get their own cells beside the heading, split by
 * fine dividers; everyone else travels along a slow banner underneath, grouped by tier.
 */
export function Partners() {
  const [platinum, ...rest] = partners.tiers as [(typeof partners.tiers)[number], ...(typeof partners.tiers)[number][]];
  const banner = rest.flatMap((t) => [{ tier: t.tier } as const, ...t.logos.map((l) => ({ logo: l }))]);

  return (
    <section id="partners" className="mt-big px-3 max-md:mt-big-m">
      <InView className="grid grid-cols-[minmax(0,729fr)_minmax(0,358fr)_minmax(0,358fr)] border-t border-tag max-md:grid-cols-2">
        <div className="px-6 pt-10 max-md:col-span-2 max-md:px-3 max-md:pb-8">
          <Scramble
            as="h2"
            lines={[[partners.heading[0]], [{ text: partners.heading[1], className: "uline" }]]}
            className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
          />
        </div>

        {platinum.logos.map((l, i) => (
          <div
            key={l.name}
            className={cn(
              "u-anim grid min-h-[240px] place-items-center border-l border-tag px-6 py-12 text-ink max-md:min-h-[128px] max-md:border-t max-md:px-3 max-md:py-8",
              i ? "-d2" : "-d1 max-md:border-l-0",
            )}
          >
            <PartnerLogo l={l} area={118} className="max-w-[80%] max-md:max-w-full max-md:[zoom:0.56]" />
          </div>
        ))}
      </InView>

      <InView>
        <div className="u-anim -d2 marquee overflow-hidden border-y border-tag py-10 text-ink max-md:py-8">
          <div className="marquee-track flex w-max items-center max-md:[zoom:0.72]">
            {[0, 1].map((copy) => (
              <div key={copy} aria-hidden={copy === 1 ? "true" : undefined} className="flex shrink-0 items-center gap-16 pr-16 max-md:gap-10 max-md:pr-10">
                {banner.map((b, i) =>
                  "tier" in b ? (
                    <span key={`t${i}`} className="shrink-0 text-[14px] text-muted">
                      {b.tier}
                    </span>
                  ) : (
                    <PartnerLogo key={b.logo.name} l={b.logo} area={60} className="opacity-80 transition-opacity duration-500 hover:opacity-100" />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      </InView>
    </section>
  );
}
