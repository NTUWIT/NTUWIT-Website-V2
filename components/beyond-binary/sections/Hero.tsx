"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP, ScrollTrigger } from "@/lib/beyond-binary/gsap";
import { EVENT_START, hero } from "@/lib/beyond-binary/data";
import { Countdown } from "@/components/beyond-binary/ui/Countdown";
import { HERO_POSTER, HERO_VIDEO } from "@/lib/beyond-binary/media";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { LiquidVideo } from "@/components/beyond-binary/ui/LiquidVideo";
import { FollowCursor } from "@/components/beyond-binary/ui/FollowCursor";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { STAR_ASPECT, STAR_PATH_UNIT, Star } from "@/components/beyond-binary/ui/Logo";
import { Roll } from "@/components/beyond-binary/ui/Roll";

function Title({ className }: { className?: string }) {
  return (
    <p className={className}>
      {hero.lines.map((l, i) => (
        <span key={i} className="block">
          {l}
        </span>
      ))}
    </p>
  );
}

const titleCls =
  "text-center text-hero font-normal tracking-[-0.01em] max-md:text-[2.25rem] max-md:leading-[1.02] max-sm:text-[2rem]";

// The star sits centred in the frame once fully swiped in
// The star keeps its true proportions: height is fixed, width follows the frame's aspect
const FLAG_H = 0.62;
let FLAG_W = 0.62 * (9 / 16);
const flagTransform = (k: number) => {
  const w = FLAG_W * k;
  const h = FLAG_H * k;
  return `translate(${0.5 - w / 2} ${0.5 - h / 2}) scale(${w} ${h})`;
};

/**
 * Preloader + hero. A single video element plays from page load; the intro
 * only changes what part of it is visible.
 * 1. Light screen, dark headline scrambles in while the "[ 000 / 100 ]" counter runs.
 * 2. The flag swipes in left to right, revealing the playing film inside it.
 * 3. The flag grows past the frame, then the full-bleed film eases into the
 *    12px rounded hero frame.
 */
export function Hero() {
  const { setIntroDone, openModal, introDone } = useUI();
  const root = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const wipe = useRef<HTMLDivElement>(null);
  const flag = useRef<HTMLDivElement>(null);
  const flagPath = useRef<SVGPathElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const bigRef = useRef<HTMLHeadingElement>(null);
  const [count, setCount] = useState(0);
  const [scramble, setScramble] = useState(false);
  const [overlayGone, setOverlayGone] = useState(false);

  useGSAP(
    () => {
      const sec = root.current!;
      const counter = { v: 0 };
      const edge = { p: 0 };
      const grow = { k: 1 };
      FLAG_W = FLAG_H * STAR_ASPECT * (inner.current!.clientHeight / inner.current!.clientWidth);
      flagPath.current?.setAttribute("transform", flagTransform(1));
      const flagLeft = 0.5 - FLAG_W / 2;
      const pad = window.innerWidth < 1000 ? 12 : 24;

      // During the intro the hero sits above the loader, scaled so its frame fills the viewport
      gsap.set(sec, {
        zIndex: 85,
        transformOrigin: "50% 50%",
        scaleX: sec.clientWidth / (sec.clientWidth - pad),
        scaleY: sec.clientHeight / (sec.clientHeight - pad),
      });
      gsap.set(inner.current, { borderRadius: 0 });

      const tl = gsap.timeline({ delay: 0.25 });
      tl.call(() => setScramble(true), [], 0.15)
        .to(
          counter,
          {
            v: 100,
            duration: 2.6,
            ease: "power1.inOut",
            onUpdate: () => setCount(Math.round(counter.v)),
          },
          0,
        )
        // stage 1: the flag swipes in left to right over the playing film
        .to(edge, {
          p: 1,
          duration: 1.1,
          ease: "power2.inOut",
          onUpdate: () => {
            const right = 100 - (flagLeft + FLAG_W * edge.p) * 100;
            gsap.set(wipe.current, { clipPath: `inset(0% ${right}% 0% 0%)` });
          },
        })
        // the swipe is done: release its mask so the growing flag is never cut off
        .set(wipe.current, { clipPath: "none" })
        // stage 2: the flag grows past the frame
        .to(
          grow,
          {
            k: 30,
            duration: 1.5,
            ease: "power3.in",
            onUpdate: () => flagPath.current?.setAttribute("transform", flagTransform(grow.k)),
          },
          ">+0.35",
        )
        .set(flag.current, { clipPath: "none", webkitClipPath: "none" })
        .call(() => setIntroDone(true))
        // stage 3: settle into the rounded frame
        .to(sec, { scaleX: 1, scaleY: 1, duration: 0.8, ease: "power2.inOut" })
        .to(inner.current, { borderRadius: 12, duration: 0.8, ease: "power2.inOut" }, "<")
        .set(overlay.current, { autoAlpha: 0 })
        .set(sec, { clearProps: "zIndex,transform,transformOrigin" })
        .call(() => setOverlayGone(true))
        .addLabel("settled", "+=0.01")
        // the opening line rests, then fades out and the event name fades in
        .to(linesRef.current, { autoAlpha: 0, y: -14, filter: "blur(8px)", duration: 0.9, ease: "power2.in" }, "+=3.2")
        .fromTo(
          bigRef.current,
          { autoAlpha: 0, y: 16, scale: 0.97, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" },
          "-=0.2",
        );
      // Arriving at a section from another page (/beyond-binary#partners): no need to sit through the intro.
      if (window.location.hash.length > 1) tl.seek("settled", false);

      // Scroll: headline drifts up faster than the frame
      gsap.to(titleRef.current, {
        yPercent: -60,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to(inner.current, {
        scale: 0.98,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      ScrollTrigger.refresh();
    },
    { scope: root },
  );

  return (
    <>
      <section
        ref={root}
        id="top"
        data-theme="dark"
        className="relative h-[100svh] min-h-[560px] p-3 max-md:p-[6px]"
      >
        <div ref={inner} className="relative h-full w-full overflow-hidden rounded-box will-change-transform">
          <svg width="0" height="0" className="absolute" aria-hidden="true">
            <defs>
              <clipPath id="bb-flag-clip" clipPathUnits="objectBoundingBox">
                <path ref={flagPath} d={STAR_PATH_UNIT} transform={flagTransform(1)} />
              </clipPath>
            </defs>
          </svg>

          {/* The playing film shows through a flag that is wiped open left to right */}
          <div ref={wipe} className="absolute inset-0" style={{ clipPath: "inset(0% 100% 0% 0%)" }}>
            <div
              ref={flag}
              className="absolute inset-0"
              style={{ clipPath: "url(#bb-flag-clip)", WebkitClipPath: "url(#bb-flag-clip)" }}
            >
              <LiquidVideo darkness={0.2} blur={3.0} saturation={1.5} bend={0.01} src={HERO_VIDEO} poster={HERO_POSTER} label="hero-video" className="absolute inset-0" />
              <div
                ref={titleRef}
                className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-white"
              >
                <div className="relative grid place-items-center">
                  <div ref={linesRef}>
                    <Title className={titleCls} />
                  </div>
                  {/* after the opening line, the event name takes over */}
                  <h1
                    ref={bigRef}
                    className="absolute inset-x-[-50vw] flex items-center justify-center whitespace-nowrap text-[clamp(3.25rem,10.5vw,11.5rem)] font-normal max-md:text-[11.6vw] leading-[0.9] tracking-[-0.035em] opacity-0"
                  >
                    Beyond
                    <Star className="mx-[0.1em] h-[0.7em] text-pink-hot" />
                    Binary
                    <span className="sr-only"> 2027, the NTU Women in Tech hackathon and ideathon</span>
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => openModal("reel")}
                  className="group pointer-events-auto mt-8 rounded-btn px-8 py-4 text-p4 text-white glass md:hidden"
                >
                  <Roll text={hero.cta} />
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Play reel"
            onClick={() => openModal("reel")}
            className="absolute inset-0 z-[5] hidden cursor-pointer md:block"
          />
          <FollowCursor zoneRef={inner}>{hero.cta}</FollowCursor>
          <Countdown
            to={EVENT_START}
            label={hero.countdown.label}
            meta={hero.countdown.meta}
            show={overlayGone}
            className="absolute bottom-6 right-6 z-20 max-md:inset-x-3 max-md:bottom-3"
          />
        </div>
      </section>

      {/* ---------- Loader: light screen, scrambling headline, counter ---------- */}
      {!overlayGone && (
        <div ref={overlay} className="fixed inset-0 z-[80] bg-intro" aria-hidden={introDone ? "true" : undefined}>
          <div className="absolute inset-0 flex items-center justify-center px-6 text-ink">
            <Scramble
              as="div"
              trigger="manual"
              play={scramble}
              duration={0.6}
              stagger={1.4}
              lines={hero.lines}
              className={titleCls}
            />
          </div>
          <div className="absolute inset-x-0 bottom-[22px] z-[90] text-center text-[12px] tabular-nums text-ink">
            [ {String(count).padStart(3, "0")} / 100 ]
          </div>
        </div>
      )}
    </>
  );
}
