"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { partners, shop } from "@/lib/beyond-binary/data";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { CircleButton } from "@/components/beyond-binary/ui/Button";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";

const LOGOS = new Map(partners.tiers.flatMap((t) => t.logos.map((l) => [l.name, l.logo] as const)));
/** Momen's logo only comes in colour, so it gets the plain tile. */
const COLOUR_ONLY = new Set(["Momen", "Agora"]);
const posters = ["fill-pink-glow", "fill-ember", "fill-dusk-glow", "fill-night-glow"];
const tiles = shop.tiles.map((name, i) => ({ name, fill: COLOUR_ONLY.has(name) ? "bg-tag" : posters[i % posters.length]! }));

/** Fills the tile's width: white on a gradient, or the partner's own colours on the plain tile. */
function ToolLogo({ name }: { name: string }) {
  const draw = `url(/beyond-binary/partners/${LOGOS.get(name)}.png) center / contain no-repeat`;
  return <span role="img" aria-label={name} className="block h-full w-full" style={COLOUR_ONLY.has(name) ? { background: draw } : { background: "#fff", WebkitMask: draw, mask: draw }} />;
}

/** macOS-style floating window: the partner tools every participant gets. */
export function ShopNotification() {
  const { introDone, modal } = useUI();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!introDone) return;
    const onScroll = () => {
      const pastHero = window.scrollY > window.innerHeight * 0.55;
      const footer = document.getElementById("footer");
      const atFooter = footer ? footer.getBoundingClientRect().top < window.innerHeight * 0.9 : false;
      setVisible(pastHero && !atFooter);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [introDone]);

  const show = visible && !dismissed && !modal;

  // On a phone the card covers a fifth of the screen, so it says its piece once and then steps aside.
  useEffect(() => {
    if (!show || !window.matchMedia("(max-width: 999px)").matches) return;
    const id = window.setTimeout(() => setDismissed(true), 9000);
    return () => window.clearTimeout(id);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          key="shop"
          initial={{ y: "calc(100% + 24px)" }}
          animate={{ y: 0 }}
          exit={{ y: "calc(100% + 24px)" }}
          transition={{ duration: 0.7, ease: [0.645, 0.045, 0.355, 1] }}
          className="fixed bottom-3 left-3 z-[55] w-[620px] origin-bottom-left overflow-hidden rounded-box text-white glass max-md:bottom-[6px] max-md:left-[6px] max-md:w-[calc(100vw-12px)] max-md:max-w-[440px]"
          aria-label={shop.title}
        >
          <div className="flex h-[28px] items-center gap-[6px] bg-[#191919] px-3 max-md:h-[22px] max-md:gap-[5px] max-md:px-[10px]">
            <button
              type="button"
              aria-label="Close notification"
              onClick={() => setDismissed(true)}
              className="group grid h-3 w-3 place-items-center rounded-full bg-[#FF5F57] max-md:h-[10px] max-md:w-[10px]"
            >
              <span className="text-[8px] leading-none text-black/60 opacity-0 group-hover:opacity-100">×</span>
            </button>
            <span className="h-3 w-3 rounded-full bg-[#FEBC2E] max-md:h-[10px] max-md:w-[10px]" />
            <span className="h-3 w-3 rounded-full bg-[#7D7D7D] max-md:h-[10px] max-md:w-[10px]" />
          </div>
          <a href="#partners" className="relative flex gap-6 p-3 pb-3 max-md:items-center max-md:gap-3 max-md:p-2">
            <div className="relative h-[210px] w-[200px] shrink-0 overflow-hidden rounded-box bg-white max-md:h-[58px] max-md:w-[58px] max-md:rounded-[8px]">
              <motion.div
                className="absolute inset-y-[10%] left-0 flex gap-2"
                animate={{ x: ["-4%", "-54%"] }}
                transition={{ duration: 9, ease: "linear", repeat: Infinity, repeatType: "mirror" }}
              >
                {[...tiles, ...tiles].map((t, i) => (
                  <div key={i} className={`fill-sm relative h-full w-[96px] shrink-0 rounded-[6px] ${t.fill} max-md:w-[26px]`}>
                    <span className="absolute inset-x-3 inset-y-0 max-md:hidden">
                      <ToolLogo name={t.name} />
                    </span>
                  </div>
                ))}
              </motion.div>
            </div>
            <div className="min-w-0 pt-[30px] max-md:pr-12 max-md:pt-0">
              <Scramble
                as="p"
                lines={[shop.title]}
                trigger="manual"
                play
                delay={0.5}
                stagger={0.35}
                className="text-[35px] leading-[0.9] tracking-[-0.02em] max-md:text-[19px]"
              />
              <p className="mt-3 text-p4 leading-[1.3] text-white/65 max-md:mt-[5px] max-md:text-[12px] max-md:leading-[1.25]">
                {shop.text[0]}{" "}
                <br className="max-md:hidden" />
                {shop.text[1]}
              </p>
            </div>
            <CircleButton label="See our partners" icon="up-right" tone="outline" className="absolute bottom-[14px] right-[14px] h-[58px] w-[58px] max-md:bottom-auto max-md:right-3 max-md:top-1/2 max-md:h-[38px] max-md:w-[38px] max-md:-translate-y-1/2" />
          </a>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
