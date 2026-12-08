"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { nav, socials } from "@/lib/beyond-binary/data";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { Logo } from "@/components/beyond-binary/ui/Logo";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { ArrowRight, ArrowUpRight, HoverArrow } from "@/components/beyond-binary/ui/Button";
import { cn } from "@/lib/beyond-binary/cn";

const ease = [0.215, 0.61, 0.355, 1] as const;

type Tone = "light" | "dark" | "pink";

function parseRgb(c: string) {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r = 0, g = 0, b = 0, a = 1] = (m[1] ?? "").split(/[ ,/]+/).filter(Boolean).map(Number);
  return { r, g, b, a };
}

/** Walk the paint stack under (x, y), topmost first, and classify the first opaque surface. */
function backdropTone(x: number, y: number, ignore: Element): Tone {
  const stack = document.elementsFromPoint(x, y);
  for (const el of stack) {
    if (ignore.contains(el) || el.closest("header")) continue;
    const t = (el as HTMLElement).dataset?.tone as Tone | undefined;
    if (t) return t;
    const cs = getComputedStyle(el);
    if (cs.opacity === "0" || cs.visibility === "hidden") continue;
    const c = parseRgb(cs.backgroundColor);
    if (c && c.a >= 0.5) {
      const lum = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
      if (lum > 0.6) return "light";
      return c.r > c.b + 60 && c.r > 150 ? "pink" : "dark";
    }
  }
  return "light";
}

export function Header() {
  const { introDone, menuOpen, setMenuOpen, openModal, scrollTo } = useUI();
  const [tone, setTone] = useState<Tone>("pink");
  const logoRef = useRef<HTMLAnchorElement>(null);
  const dark = tone !== "light";
  const menuWrap = useRef<HTMLDivElement>(null);

  // Logo contrast: sample whatever sits behind the logo on every scroll frame
  // and flip between dark-on-light and light-on-dark (pink backdrops get a navy flag).
  useEffect(() => {
    if (!introDone) return;
    let raf = 0;
    const sample = () => {
      raf = 0;
      const logo = logoRef.current;
      if (!logo) return;
      const r = logo.getBoundingClientRect();
      const pts: [number, number][] = [
        [r.left + r.width * 0.2, r.top + r.height / 2],
        [r.left + r.width * 0.5, r.top + r.height / 2],
        [r.left + r.width * 0.85, r.top + r.height / 2],
      ];
      const votes = pts.map(([x, y]) => backdropTone(x, y, logo));
      const dark = votes.filter((v) => v !== "light").length >= 2;
      const pink = votes.filter((v) => v === "pink").length >= 2;
      setTone(dark ? (pink ? "pink" : "dark") : "light");
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(sample);
    };
    sample();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const id = window.setInterval(onScroll, 600); // catches pinned/animated backdrops
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, [introDone]);

  // click outside closes the dropdown
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuWrap.current && !menuWrap.current.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [menuOpen, setMenuOpen]);

  const go = (href: string) => {
    setMenuOpen(false);
    scrollTo(href);
  };

  return (
    <motion.header
      initial={false}
      animate={{ opacity: introDone ? 1 : 0, y: introDone ? 0 : -12 }}
      transition={{ duration: 0.9, ease }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex items-start justify-between p-6 max-md:p-3 max-md:pt-[14px]"
    >
      <a
        ref={logoRef}
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          go("#top");
        }}
        className={cn(
          "pointer-events-auto ml-[13px] mt-[10px] transition-colors duration-500 max-md:ml-2",
          dark ? "text-white" : "text-ink",
        )}
        aria-label="Beyond Binary 2027, home"
      >
        <Logo flagClassName={cn("transition-colors duration-500", tone === "pink" ? "text-night" : "text-pink")} />
      </a>

      <div ref={menuWrap} className="pointer-events-auto relative flex items-start gap-[3px]">
        {/* Menu */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className={cn(
              "group relative flex h-[47px] min-w-[105px] items-center justify-center overflow-hidden rounded-btn px-8 text-p4 text-white transition-colors duration-500 ease-out-cubic max-md:h-[42px] max-md:min-w-[86px] max-md:px-5 max-md:text-[15px]",
              menuOpen ? "bg-night" : "glass",
            )}
          >
            <span className="relative block h-[1.05em] overflow-hidden leading-[1.05]">
              <span
                className={cn(
                  "block transition-transform duration-[600ms] ease-out-cubic",
                  menuOpen && "-translate-y-1/2",
                )}
              >
                <span className="block">
                  <Roll text="Menu" />
                </span>
                <span className="block">
                  <Roll text="Close" />
                </span>
              </span>
            </span>
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.nav
                id="site-menu"
                key="menu"
                initial={{ opacity: 0, y: -8, clipPath: "inset(0% 0% 100% 0% round 12px)" }}
                animate={{ opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0% round 12px)" }}
                exit={{ opacity: 0, y: -6, clipPath: "inset(0% 0% 100% 0% round 12px)" }}
                transition={{ duration: 0.6, ease }}
                className="absolute right-0 top-[51px] w-[264px] rounded-box px-6 pb-6 pt-5 text-white glass max-md:right-[-166px] max-md:w-[calc(100vw-24px)] max-md:max-w-[360px]"
              >
                <ul className="flex flex-col">
                  {nav.map((n, i) => (
                    <motion.li
                      key={n.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.05, duration: 0.6, ease }}
                    >
                      <a
                        href={n.href}
                        onClick={(e) => {
                          e.preventDefault();
                          go(n.href);
                        }}
                        className="group block py-[7px] text-p2 leading-[1.4] transition-opacity hover:opacity-70"
                      >
                        <Roll text={n.label} />
                      </a>
                    </motion.li>
                  ))}
                </ul>
                <div className="mt-4 flex gap-4 border-y border-white/10 py-3 text-[12px] font-medium">
                  {socials.map((s) => (
                    <a key={s.label} href={s.href} className="group inline-flex items-center gap-1 hover:opacity-70">
                      {s.label}
                      <ArrowUpRight className="h-2 w-2" />
                    </a>
                  ))}
                </div>
                {/* A different root layout, so this is a full page load either way: a plain <a> is right. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="mt-3 block text-[12px] font-medium text-white/70 hover:text-white">
                  Visit NTU Women in Tech
                </a>
                <button
                  type="button"
                  onClick={() => openModal("mail")}
                  className="group mt-3 flex h-[47px] w-full items-center justify-center rounded-btn bg-pink text-p4 text-white transition-colors duration-500 hover:bg-pink-deep"
                >
                  <Roll text="Contact us" />
                  <HoverArrow />
                </button>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>

        {/* Book a call */}
        <button
          type="button"
          onClick={() => openModal("book")}
          className="group flex h-[47px] items-center justify-center rounded-btn px-8 text-p4 text-white transition-colors duration-500 ease-out-cubic glass hover:bg-night max-md:h-[42px] max-md:px-5 max-md:text-[15px]"
        >
          <Roll text="Save the date" />
          <span className="ml-0 inline-flex w-0 overflow-hidden opacity-0 transition-all duration-500 ease-out-cubic group-hover:ml-2 group-hover:w-3 group-hover:opacity-100">
            <ArrowRight className="h-3 w-3 shrink-0" />
          </span>
        </button>
      </div>
    </motion.header>
  );
}
