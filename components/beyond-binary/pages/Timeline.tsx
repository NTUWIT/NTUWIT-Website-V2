"use client";

import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/beyond-binary/gsap";
import { AWARDS_PATH, timeline, type Day, type Session } from "@/lib/beyond-binary/data";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";
import { RegisterCta } from "./RegisterCta";

const DAYS = timeline.days;
const LAST = DAYS.length - 1;

/* The arc is a quadratic curve in percentages of its box. With the control point centred, x is linear in t. */
const X0 = 9;
const X1 = 91;
const Y_EDGE = 84;
const Y_CTRL = -4;
const arcX = (t: number) => X0 + (X1 - X0) * t;
const arcY = (t: number) => Y_EDGE * ((1 - t) ** 2 + t ** 2) + 2 * t * (1 - t) * Y_CTRL;
const ARC = `M${X0} ${Y_EDGE} Q50 ${Y_CTRL} ${X1} ${Y_EDGE}`;

function SessionBlock({ s }: { s: Session }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-white/70">
        <span className="rounded-pill bg-white/15 px-3 py-[6px] leading-none text-white">{s.track}</span>
        {s.when}
      </p>
      <h3 className="mt-5 text-p0 font-normal leading-[1.1] tracking-[-0.015em] max-md:mt-4 max-md:text-p1">{s.title}</h3>
      <p className="mt-3 max-w-[330px] text-p4 leading-[1.35] text-white/75 max-md:max-w-none max-md:text-[15px]">{s.text}</p>
      <p className="mt-4 flex items-center gap-2 text-[14px] text-white">
        <Star className="h-[9px] text-pink-hot" />
        {s.where}
      </p>
    </>
  );
}

/**
 * Desktop: the week as one night sky. The star climbs and sets along an arc as you scroll,
 * the sky warms behind it, and each day's programme takes its turn underneath.
 */
function Sky() {
  const { scrollTo } = useUI();
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1000px)", () => {
        const q = gsap.utils.selector(root);
        const [star] = q("[data-star]");
        const [glow] = q("[data-glow]");
        const [lit] = q("[data-lit]");
        const [dawn] = q("[data-dawn]");
        const place = (t: number) => {
          const left = `${arcX(t)}%`;
          const top = `${arcY(t)}%`;
          gsap.set([star!, glow!], { left, top });
          gsap.set(lit!, { clipPath: `inset(-10% ${100 - arcX(t)}% -10% 0)` });
          gsap.set(dawn!, { opacity: t });
        };
        place(0);
        ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          end: "bottom bottom",
          onUpdate: ({ progress }) => {
            // each day rests for a while before the star moves on to the next one
            const p = progress * DAYS.length;
            const i = Math.min(LAST, Math.floor(p));
            const f = i === LAST ? 0 : gsap.utils.clamp(0, 1, (p - i - 0.45) / 0.55);
            const t = (i + gsap.parseEase("power1.inOut")(f)) / LAST;
            place(t);
            setActive(Math.round(t * LAST));
          },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const goTo = (i: number) => {
    const el = root.current;
    if (!el) return;
    const travel = el.offsetHeight - window.innerHeight;
    scrollTo(el.getBoundingClientRect().top + window.scrollY + (travel * (i + 0.2)) / DAYS.length);
  };

  return (
    <div ref={root} className="relative h-[480vh] max-md:hidden">
      <div className="sticky top-0 h-[100svh] min-h-[620px] p-3">
        <div data-tone="dark" className="relative h-full overflow-hidden rounded-box bg-night text-white">
          {/* sky */}
          <div data-dawn className="sky-dawn absolute inset-0 opacity-0" aria-hidden="true" />
          <div className="absolute inset-x-0 top-[88px] h-[36%]">
            <div data-glow className="sky-glow absolute h-0 w-0" style={{ left: `${X0}%`, top: `${Y_EDGE}%` }} aria-hidden="true" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" fill="none" aria-hidden="true">
              <path d={ARC} stroke="rgba(255,255,255,.22)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>
            <svg
              data-lit
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              style={{ clipPath: `inset(-10% ${100 - X0}% -10% 0)` }}
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="bb-arc" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#FF5C70" />
                  <stop offset="1" stopColor="#FFE0BC" />
                </linearGradient>
              </defs>
              <path d={ARC} stroke="url(#bb-arc)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>

            {DAYS.map((d, i) => (
              <button
                key={d.date}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`${d.weekday} ${d.date} February`}
                aria-current={i === active ? "step" : undefined}
                className="group absolute -ml-10 -mt-3 flex w-20 flex-col items-center"
                style={{ left: `${arcX(i / LAST)}%`, top: `${arcY(i / LAST)}%` }}
              >
                <span className="grid h-6 w-6 place-items-center">
                  <span
                    className={cn(
                      "h-[9px] w-[9px] rounded-full transition-all duration-500 ease-out-cubic group-hover:scale-150",
                      i < active ? "bg-pink-soft" : i === active ? "scale-0 bg-white" : "bg-[#7f83a3]",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "mt-4 text-[14px] leading-none tabular-nums transition-colors duration-500",
                    i === active ? "text-white" : "text-white/60 group-hover:text-white",
                  )}
                >
                  {d.date} Feb
                </span>
              </button>
            ))}

            <div data-star className="pointer-events-none absolute h-0 w-0" style={{ left: `${X0}%`, top: `${Y_EDGE}%` }} aria-hidden="true">
              <Star className="absolute left-0 top-0 !h-[46px] max-w-none -translate-x-1/2 -translate-y-[62%] text-white drop-shadow-[0_0_18px_rgba(255,190,170,.9)]" />
            </div>
          </div>

          {/* programme */}
          <ol className="absolute inset-x-0 bottom-0 top-[calc(88px+36%)]">
            {DAYS.map((d, i) => (
              <DayPanel key={d.date} d={d} state={i === active ? "on" : i < active ? "past" : "next"} />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function DayPanel({ d, state }: { d: Day; state: "on" | "past" | "next" }) {
  const on = state === "on";
  return (
    <li
      className={cn(
        "absolute inset-x-0 bottom-0 grid grid-cols-12 items-end px-6 pb-9 transition-opacity ease-out-cubic",
        on ? "opacity-100 duration-500 delay-200" : "pointer-events-none opacity-0 duration-300",
      )}
    >
      <div className="col-span-4">
        <span className="block h-[clamp(8rem,min(17vw,27vh),17rem)] overflow-hidden text-[clamp(8rem,min(17vw,27vh),17rem)] font-light leading-[0.98] tracking-[-0.06em]">
          <span
            className={cn(
              "block transition-transform duration-[900ms] ease-out-cubic",
              state === "past" && "-translate-y-full",
              state === "next" && "translate-y-full",
            )}
          >
            {d.date}
          </span>
        </span>
        <h2 className="mt-3 pl-2 text-h5 font-normal leading-[1] tracking-[-0.02em]">{d.title}</h2>
        <p className="mt-3 pl-2 text-p4 text-white/70">{d.weekday} {d.date} February 2027</p>
      </div>
      <div className="col-span-8 flex self-end">
        {d.sessions.map((s, i) => (
          <div
            key={s.title}
            className={cn(
              "flex-1 border-l border-white/25 pl-5 pr-6 transition-transform duration-[900ms] ease-out-cubic",
              on ? "translate-y-0" : "translate-y-8",
              d.sessions.length === 1 && "max-w-[50%]",
              d.sessions.length > 3 && "pl-4 pr-4",
            )}
            style={{ transitionDelay: on ? `${150 + i * 90}ms` : "0ms" }}
          >
            <SessionBlock s={s} />
          </div>
        ))}
      </div>
    </li>
  );
}

/** Phones and tablets: the same sky stood upright, with the star travelling down the week. */
function Descent() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(max-width: 999px)", () => {
        const scrub = { trigger: "[data-rail]", start: "top 55%", end: "bottom 55%", scrub: true };
        gsap.fromTo("[data-rail-lit]", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: scrub });
        gsap.fromTo("[data-rail-star]", { top: "0%" }, { top: "100%", ease: "none", scrollTrigger: scrub });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="hidden px-[6px] max-md:block">
      <div data-tone="dark" className="sky-upright relative overflow-hidden rounded-box bg-night pb-12 pl-[52px] pr-5 pt-14 text-white">
        <div data-rail className="absolute bottom-16 left-[24px] top-16 w-px bg-white/25" aria-hidden="true">
          <div data-rail-lit className="absolute inset-0 -mx-[0.75px] origin-top scale-y-0 bg-gradient-to-b from-pink-hot to-[#FFE0BC]" />
          <div data-rail-star className="absolute left-1/2 top-0">
            <span className="sky-glow absolute h-0 w-0 scale-[0.42]" />
            <Star className="absolute !h-[26px] max-w-none -translate-x-1/2 -translate-y-[62%] text-white drop-shadow-[0_0_12px_rgba(255,190,170,.9)]" />
          </div>
        </div>
        <ol className="relative flex flex-col gap-[72px]">
          {DAYS.map((d) => (
            <li key={d.date}>
              <InView threshold={0.1}>
                <span className="u-anim -ml-1 block text-[7rem] font-light leading-[0.85] tracking-[-0.06em]">{d.date}</span>
                <h2 className="u-anim -d1 mt-4 text-h5-m font-normal leading-[1] tracking-[-0.02em]">{d.title}</h2>
                <p className="u-anim -d1 mt-2 text-[15px] text-white/70">{d.weekday} {d.date} February 2027</p>
                <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6">
                  {d.sessions.map((s) => (
                    <div key={s.title} className="u-anim -d2 border-t border-white/25 pb-7 pt-5">
                      <SessionBlock s={s} />
                    </div>
                  ))}
                </div>
              </InView>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function Timeline() {
  return (
    <>
      <section className="grid grid-cols-12 items-end px-6 pb-16 pt-[190px] max-md:block max-md:px-3 max-md:pb-10 max-md:pt-[130px]">
        <Scramble
          as="h1"
          lines={[[timeline.heading[0]], [{ text: timeline.heading[1], className: "uline" }]]}
          className="col-span-8 text-h1 font-normal leading-[0.95] tracking-[-0.04em] max-md:text-[3.4rem]"
        />
        <InView className="col-span-4 max-md:mt-8">
          <p className="u-anim max-w-[420px] text-p3 text-muted max-md:text-p3-m max-md:leading-[1.3]">{timeline.intro}</p>
          <p className="u-anim -d1 mt-4 max-w-[420px] text-[14px] leading-[1.35] text-ink">{timeline.note}</p>
        </InView>
      </section>

      <section aria-label="The week, day by day">
        <Sky />
        <Descent />
      </section>

      <section className="mt-big px-3 max-md:mt-big-m">
        <Scramble
          as="h2"
          lines={[[timeline.before.heading[0]], [{ text: timeline.before.heading[1], className: "uline" }]]}
          className="text-center text-h3 font-normal leading-[0.95] tracking-[-0.02em] max-md:text-h3-m"
        />
        <InView className="mt-20 grid grid-cols-3 border-y border-tag max-md:mt-10 max-md:grid-cols-1">
          {timeline.before.steps.map((s, i) => (
            <div
              key={s.title}
              className={cn(
                `u-anim -d${i + 1} flex min-h-[230px] flex-col border-tag px-6 py-8 max-md:min-h-0 max-md:px-3 max-md:py-7`,
                i > 0 && "border-l max-md:border-l-0 max-md:border-t",
              )}
            >
              <span className="self-start rounded-pill bg-tag px-4 py-3 text-tiny">{s.when}</span>
              <h3 className="mt-auto pt-10 text-p0 font-normal leading-[1.1] tracking-[-0.01em] max-md:pt-6">{s.title}</h3>
              <p className="mt-3 max-w-[340px] text-p4 leading-[1.35] text-muted">{s.text}</p>
            </div>
          ))}
        </InView>
      </section>

      <section aria-labelledby="joining" className="mt-huge px-3 max-md:mt-huge-m">
        <InView className="grid grid-cols-[minmax(0,1.25fr)_repeat(2,minmax(0,1fr))] border-y border-tag max-md:grid-cols-1">
          <div id="joining" className="px-6 py-10 max-md:px-3 max-md:py-8">
            <Scramble
              as="h2"
              lines={[[timeline.joining.heading[0]], [{ text: timeline.joining.heading[1], className: "uline" }]]}
              className="text-h4 font-normal leading-[1] tracking-[-0.02em] max-md:text-h4-m"
            />
          </div>
          {timeline.joining.items.map((s, i) => (
            <div key={s.title} className={`u-anim -d${i + 1} flex min-h-[260px] flex-col border-l border-tag px-6 py-10 max-md:min-h-0 max-md:border-l-0 max-md:border-t max-md:px-3 max-md:py-7`}>
              <h3 className="text-p0 font-normal leading-[1.1] tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-auto max-w-[360px] pt-8 text-p4 leading-[1.35] text-muted max-md:pt-3">{s.text}</p>
            </div>
          ))}
        </InView>
      </section>

      <RegisterCta
        text="Get your team together and fill in the form. There is SGD 18,000 in cash prizes waiting at the end of the week."
        next={{ label: "See the awards", href: AWARDS_PATH }}
      />
    </>
  );
}
