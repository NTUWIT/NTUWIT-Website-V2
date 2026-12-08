"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSyncExternalStore } from "react";

const subscribeTick = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};
const readSecond = () => Math.floor(Date.now() / 1000) * 1000;
import { cn } from "@/lib/beyond-binary/cn";

type Props = {
  to: string;
  label: string;
  meta: string;
  show: boolean;
  className?: string;
};

const ease = [0.215, 0.61, 0.355, 1] as const;
const UNITS = ["Days", "Hrs", "Min", "Sec"] as const;

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
}

/** One digit group that rolls the old value up and the new one in. */
function Unit({ value, unit, pad }: { value: number; unit: string; pad: number }) {
  const v = String(value).padStart(pad, "0");
  return (
    <div className="flex flex-col items-start">
      <span className="relative block h-[1em] overflow-hidden text-[38px] font-normal leading-none tabular-nums tracking-[-0.03em] max-md:text-[26px]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={v}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.45, ease }}
            className="block"
          >
            {v}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="mt-2 text-[11px] uppercase tracking-[0.04em] text-white/60">{unit}</span>
    </div>
  );
}

/** Frosted glass countdown that slides up into the hero frame once the intro has finished. */
export function Countdown({ to, label, meta, show, className }: Props) {
  const target = new Date(to).getTime();
  // ticks once a second on the client; null on the server so the markup matches
  const now = useSyncExternalStore(subscribeTick, readSecond, () => null);

  const parts = now === null ? null : split(target - now);
  const live = parts !== null && target - (now ?? 0) <= 0;

  return (
    <AnimatePresence>
      {show && parts && (
        <motion.div
          key="countdown"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.8, ease, delay: 0.25 }}
          className={cn("rounded-box p-5 text-white glass max-md:p-4", className)}
          role="timer"
          aria-label={live ? "Beyond Binary 2027 is live" : `${label} ${parts[0]} days`}
        >
          <p className="text-[12px] text-white/75">{live ? "Beyond Binary 2027 is live" : label}</p>
          {!live && (
            <div className="mt-4 grid grid-cols-4 gap-5 max-md:mt-3 max-md:gap-4">
              {parts.map((p, i) => (
                <Unit key={UNITS[i]} value={p} unit={UNITS[i] ?? ""} pad={2} />
              ))}
            </div>
          )}
          <p className="mt-4 border-t border-white/15 pt-3 text-[12px] text-white/75 max-md:mt-3">{meta}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
