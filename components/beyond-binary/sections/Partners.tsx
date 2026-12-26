"use client";

import { partners } from "@/lib/beyond-binary/data";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";

export type Logo = { name: string; logo: string; ratio: number };

/**
 * A partner's own approved logo, in its own colours. `white` draws the one-colour white
 * version instead, for dark or colourful backgrounds; only use it for partners whose brand
 * kit includes one (ElevenLabs, Lovable, Mobbin and n8n do; Google, Momen and Agora do not).
 * Sizes are balanced by area, so long wordmarks don't dwarf square marks.
 */
export function PartnerLogo({ l, area, white, className }: { l: Logo; area: number; white?: boolean; className?: string }) {
  const height = Math.min(area * 0.6, Math.max(18, Math.sqrt((area * area) / 1.6 / l.ratio)));
  const size = { height, width: height * l.ratio };
  const src = `/beyond-binary/partners/${l.logo}.png`;
  if (white) {
    const mask = `url(${src}) center / contain no-repeat`;
    return <span role="img" aria-label={l.name} title={l.name} className={cn("block shrink-0 bg-white", className)} style={{ ...size, WebkitMask: mask, mask }} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small, already sized, and never recompressed
    <img src={src} alt={l.name} title={l.name} width={Math.round(size.width)} height={Math.round(height)} style={size} className={cn("block shrink-0 object-contain", className)} />
  );
}

/**
 * 2027 partners. Platinum partners get their own cells beside the heading, split by
 * fine dividers; everyone else travels along a slow banner underneath, one group per tier.
 */
export function Partners() {
  const [platinum, ...rest] = partners.tiers;

  return (
    <section id="partners" className="mt-big px-3 max-md:mt-big-m">
      <InView className="grid grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,1fr))] border-t border-tag max-md:grid-cols-1">
        <div className="px-6 pt-10 max-md:px-3 max-md:pb-8">
          <Scramble
            as="h2"
            lines={[[partners.heading[0]], [{ text: partners.heading[1], className: "uline" }]]}
            className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
          />
        </div>

        {platinum!.logos.map((l, i) => (
          <div
            key={l.name}
            className={cn(
              `u-anim -d${i + 1} grid min-h-[240px] place-items-center border-l border-tag px-6 py-12`,
              "max-md:min-h-[132px] max-md:border-l-0 max-md:border-t max-md:py-8",
            )}
          >
            <PartnerLogo l={l} area={118} className="max-w-full" />
          </div>
        ))}
      </InView>

      <InView>
        <div className="u-anim -d2 marquee overflow-hidden border-y border-tag">
          <div className="marquee-track flex w-max items-stretch max-md:[zoom:0.72]">
            {[0, 1].map((copy) => (
              <div key={copy} aria-hidden={copy === 1 ? "true" : undefined} className="flex shrink-0 items-stretch">
                {rest.map((t) => (
                  <div key={t.tier} role="group" aria-label={t.tier} className="flex shrink-0 items-center gap-16 border-r border-tag px-10 py-10">
                    <span className="shrink-0 text-[14px] text-muted">{t.tier}</span>
                    {t.logos.map((l) => (
                      <PartnerLogo key={l.name} l={l} area={64} />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </InView>
    </section>
  );
}
