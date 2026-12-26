"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { gsap, useGSAP } from "@/lib/beyond-binary/gsap";
import { email, footer, nav, PRIVACY_PATH, RULES_PATH, socials, REGISTER_URL } from "@/lib/beyond-binary/data";
import { navHref, useUI } from "@/components/beyond-binary/providers/UIProvider";
import { ArrowUpRight } from "@/components/beyond-binary/ui/Button";
import { FollowCursor } from "@/components/beyond-binary/ui/FollowCursor";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { HERO_POSTER, HERO_VIDEO, RECAP_LABEL } from "@/lib/beyond-binary/media";
import { Roll } from "@/components/beyond-binary/ui/Roll";

// 2026 photos cycling under the same gradients that used to fill these squares
const TINTS = [
  ["fill-night-glow", "fill-pink-glow", "fill-peach-glow"],
  ["fill-ember", "fill-pink-soft", "fill-pink-glow"],
  ["fill-pink-soft", "fill-dusk-glow", "fill-ember"],
];

function Thumb({ set, tints, delay }: { set: string[]; tints: string[]; delay: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    let id: ReturnType<typeof setInterval>;
    const t = setTimeout(() => {
      id = setInterval(() => setI((v) => (v + 1) % set.length), 2400);
    }, delay);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [set.length, delay]);
  return (
    <div className="relative h-[98px] w-[98px] overflow-hidden rounded-[8px] max-md:h-[64px] max-md:w-[64px]">
      <AnimatePresence initial={false}>
        <motion.div
          key={i}
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ duration: 0.8, ease: [0.645, 0.045, 0.355, 1] }}
          className={`fill-sm absolute inset-0 ${tints[i]}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/beyond-binary/bb26/thumb-${set[i]}.jpg`} alt="Beyond Binary 2026 event photo" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className={`fill-sm media-tint ${tints[i]}`} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function Footer() {
  const { openModal, navigate } = useUI();
  const root = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // c-footer_menu.-drop: the band drops in and brightens as the footer arrives
      gsap.fromTo(
        "[data-band]",
        { opacity: 0.45, yPercent: -30 },
        {
          opacity: 1,
          yPercent: 0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top bottom", end: "top 15%", scrub: true },
        },
      );
      gsap.fromTo(
        "[data-footer-menu] > *",
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          stagger: 0.08,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: { trigger: "[data-footer-menu]", start: "top 85%", once: true },
        },
      );
    },
    { scope: root },
  );

  return (
    <footer
      ref={root}
      id="footer"
      data-theme="dark"
      className="relative mx-3 mb-3 mt-3 flex h-[calc(100svh-24px)] min-h-[660px] max-h-[900px] flex-col overflow-hidden rounded-box text-white max-md:mx-[6px] max-md:mb-[6px] max-md:h-auto max-md:max-h-none max-md:min-h-0"
    >
      <MediaSlot src={HERO_VIDEO} poster={HERO_POSTER} fill="bg-night" label="footer-video" className="absolute inset-0" />

      {/* Play reel zone above the band */}
      <div ref={top} className="relative h-[19%] min-h-[120px] shrink-0 max-md:h-[120px]">
        <button type="button" aria-label={RECAP_LABEL} className="absolute inset-0" onClick={() => openModal("reel")} />
        <FollowCursor zoneRef={top} size={110}>
          {RECAP_LABEL}
        </FollowCursor>
      </div>

      {/* Registration band */}
      <a
        href={REGISTER_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-band
        className="group relative z-10 flex h-[19%] min-h-[130px] shrink-0 items-center bg-pink px-6 max-md:h-auto max-md:flex-wrap max-md:gap-6 max-md:py-6"
      >
        <span className="flex w-1/2 items-center text-goods font-medium leading-none tracking-[-0.03em] max-md:w-full max-md:text-[3rem]">
          BB
          <Star className="mx-[0.06em] h-[0.72em] text-night" />
          {footer.goods}
          <sup className="ml-1 text-[0.45em] font-normal">©</sup>
        </span>
        <span className="flex flex-1 items-end self-end pb-6 text-p2 max-md:pb-0">
          <Roll text={footer.shop} />
          <ArrowUpRight className="ml-2 h-[10px] w-[10px]" />
        </span>
        <span className="flex gap-2">
          {footer.thumbs.map((s, i) => (
            <Thumb key={i} set={s} tints={TINTS[i % TINTS.length]!} delay={i * 500} />
          ))}
        </span>
      </a>

      {/* Blurred menu area */}
      <div className="relative flex-1 bg-[#080B1F]/15 backdrop-blur-[30px] max-md:min-h-[560px] max-md:pt-8">
        <div data-footer-menu className="grid content-start items-start grid-cols-[50%_16.2%_1fr_auto] px-6 pt-[22px] max-md:grid-cols-2 max-md:gap-y-10 max-md:px-4">
          <div className="max-md:hidden" />
          <ul className="flex flex-col">
            {nav.map((n) => (
              <li key={n.label}>
                <a
                  href={navHref(n.href)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(n.href);
                  }}
                  className="group block py-[9px] text-p2 leading-[1.4] hover:opacity-70"
                >
                  <Roll text={n.label} />
                </a>
              </li>
            ))}
          </ul>
          <div className="text-[14px] font-medium">
            <ul className="flex flex-col gap-[6px] pt-[6px]">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:opacity-70">
                    {s.label}
                    <ArrowUpRight className="h-2 w-2" />
                  </a>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => openModal("mail")} className="mt-[52px] font-normal hover:opacity-70">
              {email}
            </button>
          </div>
          <div className="flex gap-2 pt-[6px] text-[14px] tabular-nums text-white max-md:col-span-2">{footer.dates}</div>
        </div>

        <div className="absolute inset-x-6 bottom-6 grid grid-cols-[50%_1fr] text-[14px] text-white/65 max-md:static max-md:mt-16 max-md:grid-cols-1 max-md:gap-2 max-md:px-4 max-md:pb-6">
          <p className="flex items-end gap-4">
            {/* A different root layout, so this is a full page load either way: a plain <a> is right. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" aria-label="NTU Women in Tech home" className="shrink-0 transition-opacity hover:opacity-70">
              <span className="wit-logo block h-[44px] w-[78px] text-white max-md:h-[38px] max-md:w-[68px]" role="img" aria-label="NTU Women in Tech" />
            </a>
            <span>{footer.based}</span>
          </p>
          <p className="self-end">
            ©2027 NTU Women in Tech.{" "}
            <button type="button" onClick={() => openModal("mail")} className="hover:text-white">
              {footer.legal}
            </button>
            .{" "}
            <a href={PRIVACY_PATH} className="hover:text-white">
              Privacy
            </a>
            .{" "}
            <a href={RULES_PATH} className="hover:text-white">
              Rules
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
