"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSyncExternalStore } from "react";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { cn } from "@/lib/beyond-binary/cn";
import { PRIVACY_PATH } from "@/lib/beyond-binary/data";

/**
 * Matching only sets the cookies that signing in needs, and those are exempt from consent (ePrivacy
 * Article 5(3), UK PECR). What the law still asks for is clear information in a prominent place, so this
 * is a notice with one button. There is no "Reject", because there would be nothing for it to turn off.
 * If analytics or marketing cookies are ever added, this has to become a real choice made before they load.
 */
const KEY = "bb-cookie-notice";
const VERSION = "1";
const listeners = new Set<() => void>();
let closed = false; // for browsers that refuse storage

const read = () => {
  if (closed) return true;
  try {
    return document.cookie.includes(`${KEY}=${VERSION}`) || localStorage.getItem(KEY) === VERSION;
  } catch {
    return false;
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const close = () => {
  closed = true;
  try {
    // Both, because each is lost in a case the other survives: storage belongs to one exact address, so
    // www or another port would ask again, and a cookie can be cleared on its own.
    document.cookie = `${KEY}=${VERSION}; path=/beyond-binary; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    localStorage.setItem(KEY, VERSION);
  } catch {}
  listeners.forEach((l) => l());
};

export function CookieNotice({ className }: { className?: string }) {
  const seen = useSyncExternalStore(subscribe, read, () => true);
  return (
    <AnimatePresence>
      {!seen && (
        <motion.section
          key="cookies"
          aria-label="Cookies on this page"
          initial={{ opacity: 0, y: -16, x: "-50%" }}
          animate={{ opacity: 1, y: 0, x: "-50%" }}
          exit={{ opacity: 0, y: -16, x: "-50%" }}
          transition={{ duration: 0.6, ease: [0.215, 0.61, 0.355, 1] }}
          className={cn(
            "fixed left-1/2 top-6 z-[80] flex w-max max-w-[calc(100vw-24px)] items-center gap-5 rounded-btn bg-night p-[6px] pl-5 text-white shadow-[0_24px_60px_-24px_rgba(8,11,31,.7)] max-md:top-[68px] max-md:gap-3 max-md:pl-4",
            className,
          )}
        >
          <p className="text-[14px] leading-[1.35]">
            We only use the cookies that keep you signed in.{" "}
            <a href={`${PRIVACY_PATH}#cookies`} target="_blank" className="whitespace-nowrap underline underline-offset-2 hover:text-pink-soft">
              See which ones
            </a>
          </p>
          <button type="button" onClick={close} className="group shrink-0 rounded-[8px] bg-pink px-6 py-[13px] text-[14px] leading-none transition-colors hover:bg-pink-deep max-md:px-4">
            <Roll text="Got it" />
          </button>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
