"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { nav, REGISTER_URL, socials } from "@/lib/beyond-binary/data";
import { navHref, useUI } from "@/components/beyond-binary/providers/UIProvider";
import { Logo, Star } from "@/components/beyond-binary/ui/Logo";
import { Icon } from "@/components/beyond-binary/ui/Icons";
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
  const { introDone, menuOpen, setMenuOpen, openModal, navigate: go } = useUI();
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

  return (
    <motion.header
      initial={false}
      animate={{ opacity: introDone ? 1 : 0, y: introDone ? 0 : -12 }}
      transition={{ duration: 0.9, ease }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex items-start justify-between p-6 max-md:p-3 max-md:pt-[14px]"
    >
      <a
        ref={logoRef}
        href={navHref("#top")}
        onClick={(e) => {
          e.preventDefault();
          go("#top");
        }}
        className={cn(
          "pointer-events-auto ml-[13px] mt-[10px] transition-colors duration-500 max-md:ml-0 max-md:mt-0",
          dark ? "text-white" : "text-ink",
        )}
        aria-label="Beyond Binary 2027, home"
      >
        <Logo
          className="max-md:hidden"
          flagClassName={cn("transition-colors duration-500", tone === "pink" ? "text-night" : "text-pink")}
        />
        {/* Phones: the wordmark collides with the buttons, so the star stands in on its own tile. */}
        <span
          className={cn(
            "hidden h-[42px] w-[54px] place-items-center rounded-btn text-white transition-colors duration-500 max-md:grid",
            tone === "pink" ? "bg-night" : "bg-pink",
          )}
        >
          <Star className="h-[19px] translate-y-[-1px]" />
        </span>
      </a>

      <div ref={menuWrap} className="pointer-events-auto relative flex items-start gap-[3px] max-md:static">
        {/* Menu */}
        <div className="relative max-md:static">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? "Close menu" : "Menu"}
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
                <span className="grid h-[1.05em] place-items-center">
                  <Icon name="close" className="h-[18px] w-[18px]" />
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
                className="absolute right-0 top-[51px] w-[264px] rounded-box px-6 pb-6 pt-5 text-white glass max-md:inset-x-3 max-md:top-[62px] max-md:flex max-md:h-[calc(100svh-74px)] max-md:w-auto max-md:flex-col max-md:bg-pink max-md:px-5 max-md:pb-5 max-md:pt-7"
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
                        href={navHref(n.href)}
                        onClick={(e) => {
                          e.preventDefault();
                          go(n.href);
                        }}
                        className="group block py-[7px] text-p2 leading-[1.4] transition-opacity hover:opacity-70 max-md:py-[3px] max-md:text-[2.4rem] max-md:leading-[1.12] max-md:tracking-[-0.03em]"
                      >
                        <Roll text={n.label} />
                      </a>
                    </motion.li>
                  ))}
                </ul>
                <div className="mt-4 flex gap-4 border-y border-white/10 py-3 text-[12px] font-medium max-md:mt-auto max-md:border-white/25 max-md:py-4 max-md:text-[14px]">
                  {socials.map((s) => (
                    <a key={s.label} href={s.href} className="group inline-flex items-center gap-1 hover:opacity-70">
                      {s.label}
                      <ArrowUpRight className="h-2 w-2" />
                    </a>
                  ))}
                </div>
                {/* A different root layout, so this is a full page load either way: a plain <a> is right. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="mt-3 block text-[12px] font-medium text-white/70 hover:text-white max-md:text-[14px] max-md:text-white/85">
                  Visit NTU Women in Tech
                </a>
                <a
                  href={REGISTER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group mt-4 flex h-[50px] w-full items-center justify-center rounded-btn bg-pink-deep text-p4 text-white transition-colors duration-500 hover:bg-pink max-md:mt-5 max-md:h-[56px] max-md:bg-night"
                >
                  <Roll text="Register Now" />
                  <HoverArrow />
                </a>
                <button
                  type="button"
                  onClick={() => openModal("mail")}
                  className="group mt-[6px] flex h-[47px] w-full items-center justify-center rounded-btn border border-white/30 text-p4 text-white transition-colors duration-500 hover:border-white max-md:h-[52px]"
                >
                  <Roll text="Contact us" />
                </button>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>

        {/* Book a call */}
        <button
          type="button"
          onClick={() => openModal("book")}
          className="group flex h-[47px] items-center justify-center rounded-btn px-8 text-p4 text-white transition-colors duration-500 ease-out-cubic glass hover:bg-night max-md:h-[42px] max-md:bg-night max-md:px-5 max-md:text-[15px]"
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
