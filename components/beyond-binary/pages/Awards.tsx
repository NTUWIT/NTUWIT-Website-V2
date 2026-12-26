"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/beyond-binary/gsap";
import { awards, partners, TIMELINE_PATH } from "@/lib/beyond-binary/data";
import { useInView } from "@/components/beyond-binary/ui/InView";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { PartnerLogo, type Logo } from "@/components/beyond-binary/sections/Partners";
import { cn } from "@/lib/beyond-binary/cn";
import { RegisterCta } from "./RegisterCta";

const LOGOS = new Map<string, Logo>(partners.tiers.flatMap((t) => t.logos as Logo[]).map((l) => [l.name, l]));
const logo = (name: string) => LOGOS.get(name)!;

/** The prize pool, counted up once on arrival. The markup always holds the final figure. */
function Total() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const n = { v: 0 };
    const show = () => (el.textContent = Math.round(n.v).toLocaleString("en-SG"));
    const tween = gsap.to(n, { v: awards.total, duration: 2.2, ease: "power3.out", onUpdate: show, onComplete: show });
    return () => {
      tween.kill();
      n.v = awards.total;
      show();
    };
  }, []);
  return (
    <span ref={ref}>
      {awards.total.toLocaleString("en-SG")}
    </span>
  );
}

const tile = "u-anim bento relative flex flex-col rounded-card p-7 max-md:rounded-[18px] max-md:p-5";

function Money({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn("flex items-start font-normal leading-[0.82] tracking-[-0.055em]", className)}>
      <span className="mr-[0.14em] mt-[0.06em] text-[0.24em] leading-none tracking-[-0.02em]">SGD</span>
      {children}
    </p>
  );
}

/* ---------------------------- Special award graphics ---------------------------- */

/** ElevenLabs: a voice, drawn as a waveform. */
function Wave() {
  const bars = Array.from({ length: 44 }, (_, i) => {
    const x = i / 43;
    return Math.max(0.08, Math.sin(Math.PI * x) * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))));
  });
  return (
    <div aria-hidden="true" className="flex h-full w-full items-center justify-between gap-[3px]">
      {bars.map((h, i) => (
        <span
          key={i}
          className={cn("wave-bar w-full max-w-[7px] rounded-full bg-ink", i % 2 === 1 && "max-sm:hidden")}
          style={{ height: `${(h * 100).toFixed(1)}%`, animationDelay: `${((i * 137) % 900) - 900}ms` }}
        />
      ))}
    </div>
  );
}

/** Mobbin: a fan of app screens. */
function Screens() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-full w-[230px]">
      {["fill-peach-glow", "fill-pink-soft", "fill-pink-glow"].map((fill, i) => (
        <div
          key={fill}
          className="screen absolute left-1/2 top-2 h-[210px] w-[104px] rounded-[16px] bg-white p-[5px] shadow-[0_24px_40px_-18px_rgba(8,11,31,.55)]"
          style={{ "--r": `${(i - 1) * 13}deg`, "--x": `${(i - 1) * 62}px`, zIndex: i === 1 ? 2 : 1 } as React.CSSProperties}
        >
          <div className={cn("fill-sm h-[92px] rounded-[12px]", fill)} />
          <div className="mt-3 space-y-[6px] px-2">
            <div className="h-[7px] w-3/4 rounded-full bg-ink/80" />
            <div className="h-[5px] w-full rounded-full bg-ink/15" />
            <div className="h-[5px] w-2/3 rounded-full bg-ink/15" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Momen: blocks joined up, no code in sight. */
function Blocks() {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 190" className="h-full w-full" fill="none">
      <path className="flow" d="M88 48h42c22 0 22 47 44 47h34M88 142h42c22 0 22-47 44-47" stroke="rgba(8,11,31,.35)" strokeWidth="1.5" strokeDasharray="5 6" />
      {[
        [16, 26, 72, 44],
        [16, 120, 72, 44],
      ].map(([x, y, w, h]) => (
        <g key={y}>
          <rect x={x} y={y} width={w} height={h} rx="10" fill="#fff" />
          <rect x={x! + 12} y={y! + 14} width="34" height="5" rx="2.5" fill="rgba(8,11,31,.8)" />
          <rect x={x! + 12} y={y! + 25} width="46" height="5" rx="2.5" fill="rgba(8,11,31,.18)" />
        </g>
      ))}
      <rect x="208" y="55" width="96" height="80" rx="14" fill="#fff" />
      <g transform="translate(233.5 73) scale(40)">
        <path d="M0.5775 0 C0.5775 0.5333 0.693 0.7333 1.155 1 C0.693 0.7333 0.462 0.7333 0 1 C0.462 0.7333 0.5775 0.5333 0.5775 0 Z" fill="#EE4A5E" />
      </g>
    </svg>
  );
}

/* ------------------------------------ Page ------------------------------------ */

export function Awards() {
  const [cash, cashIn] = useInView<HTMLDivElement>({ threshold: 0.04 });
  const [special, specialIn] = useInView<HTMLDivElement>({ threshold: 0.04 });
  const { champion, runnerUp, tracks, everyone } = awards;
  const s = awards.special;

  return (
    <>
      {/* The figure, full bleed */}
      <section className="h-[100svh] max-h-[1000px] min-h-[600px] p-3 max-md:max-h-[860px] max-md:min-h-[560px] max-md:p-[6px]">
        <div data-tone="pink" className="fill-hero flex h-full flex-col justify-end rounded-box p-6 text-white max-md:p-5">
          <h1 aria-label="SGD 18,000 in cash prizes, and then some.">
            <span aria-hidden="true" className="block text-[clamp(1.5rem,2.6vw,2.6rem)] leading-none tracking-[-0.02em]">
              SGD
            </span>
            <span aria-hidden="true" className="-ml-[0.05em] block text-[31vw] font-normal leading-[0.86] tracking-[-0.055em] min-[1700px]:text-[33rem]">
              <Total />
            </span>
          </h1>
          <div className="mt-8 grid grid-cols-12 items-end border-t border-white/35 pt-6 max-md:block">
            <p aria-hidden="true" className="col-span-7 text-h4 leading-[1] tracking-[-0.02em] max-md:text-h4-m">
              {awards.heading[0]}
              <br />
              {awards.heading[1]}
            </p>
            <p className="col-span-5 max-w-[470px] justify-self-end text-p3 text-white max-md:justify-self-start max-md:mt-6 max-md:text-p3-m max-md:leading-[1.3]">
              {awards.intro}
            </p>
          </div>
        </div>
      </section>

      {/* Cash */}
      <section className="mt-big px-3 max-md:mt-big-m max-md:px-[6px]">
        <Scramble
          as="h2"
          lines={[[awards.cashHeading[0]], [{ text: awards.cashHeading[1], className: "uline" }]]}
          className="pb-20 text-center text-h3 font-normal leading-[0.95] tracking-[-0.02em] max-md:pb-10 max-md:text-h3-m"
        />
        <div ref={cash} className={cn("grid grid-cols-12 gap-3 max-md:gap-[6px]", cashIn && "is-inview")}>
          <article className={cn(tile, "fill-ember col-span-7 row-span-2 min-h-[600px] justify-between text-white max-md:col-span-12 max-md:min-h-[400px]")}>
            <Star className="bento-star pointer-events-none absolute -right-[8%] -top-[6%] !h-[86%] max-w-none text-white/10" />
            <h3 className="relative text-h5 font-normal leading-[1] tracking-[-0.02em] max-md:text-h5-m">{champion.label}</h3>
            <div className="relative">
              <Money className="text-[clamp(6rem,15.5vw,16rem)] max-md:text-[27vw]">{champion.amount}</Money>
              <p className="mt-7 max-w-[300px] text-p2 leading-[1.25] text-white max-md:mt-5 max-md:text-p3">{champion.text}</p>
            </div>
          </article>

          <article className={cn(tile, "fill-peach-glow -d1 col-span-5 min-h-[294px] justify-between text-ink max-md:col-span-12 max-md:min-h-[250px]")}>
            <h3 className="text-h5 font-normal leading-[1] tracking-[-0.02em] max-md:text-h5-m">{runnerUp.label}</h3>
            <div>
              <Money className="text-[clamp(4.5rem,8.6vw,9rem)] max-md:text-[clamp(4.5rem,22vw,7rem)]">{runnerUp.amount}</Money>
              <p className="mt-5 max-w-[300px] text-p4 leading-[1.3]">{runnerUp.text}</p>
            </div>
          </article>

          <div className="u-anim -d2 col-span-5 min-h-[294px] overflow-hidden rounded-card max-md:col-span-12 max-md:min-h-[230px] max-md:rounded-[18px]">
            <MediaSlot
              src="/beyond-binary/bb26/prizes.mp4"
              poster="/beyond-binary/bb26/prizes.jpg"
              fill="fill-ember"
              overlay="fill-ember"
              label="awards-prizes"
              className="h-full min-h-[inherit] w-full"
            />
          </div>

          {tracks.map((t, i) => (
            <article
              key={t.title}
              className={cn(
                tile,
                i ? "-d2 bg-tag text-ink" : "-d1 fill-night-glow text-white",
                "col-span-6 min-h-[380px] justify-between max-md:col-span-12 max-md:min-h-[330px]",
              )}
            >
              <div className="flex items-start justify-between gap-4 max-sm:flex-col">
                <div>
                  <h3 className="text-h5 font-normal leading-[1] tracking-[-0.02em] max-md:text-h5-m">{t.title}</h3>
                  <p className={cn("mt-3 text-p4 leading-[1.3]", i ? "text-muted" : "text-white/75")}>{t.text}</p>
                </div>
                <Money className="text-[3.6rem] max-md:text-[3rem]">{t.amount}</Money>
              </div>
              <ul className="mt-10 grid grid-cols-2 gap-[6px]">
                {t.statements.map((p) => (
                  <li key={p} className={cn("rounded-box p-4", i ? "bg-white" : "bg-white/10")}>
                    <p className={cn("text-[14px] leading-[1.3]", i ? "text-muted" : "text-white/75")}>{p}</p>
                    <dl className="mt-4 text-[14px] leading-none">
                      {[champion, runnerUp].map((a) => (
                        <div key={a.label} className={cn("flex flex-wrap justify-between gap-x-2 gap-y-1 border-t py-3 last:pb-0", i ? "border-tag" : "border-white/20")}>
                          <dt>{a.label}</dt>
                          <dd className="tabular-nums">{a.amount}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Special awards */}
      <section className="mt-huge px-3 max-md:mt-huge-m max-md:px-[6px]">
        <Scramble
          as="h2"
          lines={[[awards.specialHeading[0]], [{ text: awards.specialHeading[1], className: "uline" }]]}
          className="pb-20 text-center text-h3 font-normal leading-[0.95] tracking-[-0.02em] max-md:pb-10 max-md:text-h3-m"
        />
        <div ref={special} className={cn("grid grid-cols-12 gap-3 max-md:gap-[6px]", specialIn && "is-inview")}>
          <SpecialTile
            name="ElevenLabs"
            award={s.elevenlabs}
            className="fill-dusk-glow col-span-12 min-h-[420px] text-ink"
            graphic={<Wave />}
            graphicClass="h-[150px] max-md:h-[110px]"
            wide
          />
          <SpecialTile
            name="Mobbin"
            award={s.mobbin}
            white
            className="fill-ember -d1 col-span-6 min-h-[560px] text-white max-md:col-span-12 max-md:min-h-[500px]"
            graphic={<Screens />}
            graphicClass="h-[240px]"
          />
          <SpecialTile
            name="Momen"
            award={s.momen}
            className="bg-tag -d2 col-span-6 min-h-[560px] text-ink max-md:col-span-12 max-md:min-h-[480px]"
            graphic={<Blocks />}
            graphicClass="h-[220px]"
          />
          <article className={cn(tile, "-d3 col-span-12 bg-tag text-ink")}>
            <div className="grid grid-cols-12 items-end gap-y-6">
              <h3 className="col-span-7 text-h5 font-normal leading-[1] tracking-[-0.02em] max-md:col-span-12 max-md:text-h5-m">{everyone.title}</h3>
              <p className="col-span-5 max-w-[420px] text-p4 leading-[1.35] text-muted max-md:col-span-12">{everyone.text}</p>
            </div>
            <ul className="mt-12 flex flex-wrap items-center justify-between gap-x-10 gap-y-7 border-t border-ink/10 pt-8 max-md:mt-8 max-md:justify-start max-md:gap-x-8">
              {everyone.logos.map((n) => (
                <li key={n} className="flex">
                  <PartnerLogo l={logo(n)} area={62} className="max-md:[zoom:0.8]" />
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <RegisterCta
        text="Teams have three to five members and include at least one woman. Choose the Hackathon or the Ideathon, and we will see you in February."
        next={{ label: "See the timeline", href: TIMELINE_PATH }}
      />
    </>
  );
}

type SpecialProps = {
  name: string;
  award: { title: string; reward: string; text: string };
  className: string;
  graphic: React.ReactNode;
  graphicClass: string;
  wide?: boolean;
  /** draw the partner's one-colour white logo */
  white?: boolean;
};

function SpecialTile({ name, award, className, graphic, graphicClass, wide, white }: SpecialProps) {
  return (
    <article className={cn(tile, className)}>
      <PartnerLogo l={logo(name)} area={64} white={white} className="self-start" />
      <div className={cn("my-auto w-full py-8", graphicClass, "box-content")}>{graphic}</div>
      <div className={cn(wide && "grid grid-cols-12 items-end max-md:block")}>
        <h3 className="col-span-7 text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m">{award.title}</h3>
        <p className={cn("max-w-[400px] text-p3 leading-[1.3] max-md:mt-4 max-md:text-p4", wide ? "col-span-5" : "mt-5")}>
          <span className="font-medium">{award.reward}</span> {award.text}
        </p>
      </div>
    </article>
  );
}
