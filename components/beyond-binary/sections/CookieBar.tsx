"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { HoverArrow } from "@/components/beyond-binary/ui/Button";


/** Bottom-centre consent bar (tarteaucitron skin). */
export function CookieBar() {
  const { cookies, setCookies, introDone, openModal } = useUI();
  const show = introDone && cookies === "pending";

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="cookies"
          initial={{ y: "calc(100% + 40px)", x: "-50%" }}
          animate={{ y: 0, x: "-50%" }}
          exit={{ y: "calc(100% + 40px)", x: "-50%" }}
          transition={{ duration: 0.7, ease: [0.645, 0.045, 0.355, 1], delay: 0.4 }}
          className="fixed bottom-6 left-1/2 z-[56] flex items-center gap-3 rounded-btn p-[6px] pl-5 text-white glass max-md:bottom-3 max-md:w-[calc(100vw-24px)] max-md:justify-between max-md:pl-3"
          role="dialog"
          aria-label="Cookie consent"
        >
          <p className="whitespace-nowrap text-[14px] max-sm:whitespace-normal max-sm:text-[12px]">
            We only use the cookies this site needs to run.
          </p>
          <button
            type="button"
            onClick={() => setCookies("accepted")}
            className="group inline-flex items-center rounded-[8px] bg-pink px-8 py-[14px] text-[14px] text-white transition-colors hover:bg-pink-deep max-sm:px-5"
          >
            <Roll text="Accept" />
            <HoverArrow />
          </button>
          <button
            type="button"
            onClick={() => openModal("cookies")}
            className="pr-3 text-[14px] text-white/50 underline underline-offset-2 hover:text-white"
          >
            Personalize
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
