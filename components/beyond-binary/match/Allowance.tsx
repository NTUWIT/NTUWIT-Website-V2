"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/beyond-binary/cn";
import { MESSAGES_PER_DAY } from "@/lib/beyond-binary/match/schema";

const DAY = 86_400_000;
/** The allowance refills at midnight in Singapore. A countdown means the same thing wherever someone is. */
const untilRefill = () => {
  const mins = Math.ceil((DAY - ((Date.now() + 8 * 3_600_000) % DAY)) / 60_000);
  return mins >= 60 ? `${Math.floor(mins / 60)} h` : `${mins} min`;
};

/** Today's messages: one bar each, how many are left, and when they come back. */
export function Allowance({ left, onRefill }: { left: number; onRefill: () => void }) {
  const [time, setTime] = useState(untilRefill);
  useEffect(() => {
    const tick = setInterval(() => setTime(untilRefill()), 30_000);
    const midnight = setTimeout(onRefill, DAY - ((Date.now() + 8 * 3_600_000) % DAY) + 2000);
    return () => {
      clearInterval(tick);
      clearTimeout(midnight);
    };
    // One timer per conversation is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const low = left <= 5;
  return (
    <div className="px-3 pb-1 pt-3">
      <div aria-hidden="true" className="flex h-[6px] gap-[3px]">
        {Array.from({ length: MESSAGES_PER_DAY }, (_, i) => (
          <span key={i} className="relative flex-1 overflow-hidden rounded-pill bg-tag">
            <span
              className={cn("absolute inset-0 transition-opacity duration-700", i < left ? "opacity-100" : "opacity-0")}
              // One gradient running through every bar.
              style={{ backgroundImage: "linear-gradient(90deg, #D2364B, #EE4A5E, #EFCB97)", backgroundSize: `${MESSAGES_PER_DAY * 100}% 100%`, backgroundPosition: `${(i / (MESSAGES_PER_DAY - 1)) * 100}% 0` }}
            />
          </span>
        ))}
      </div>
      <p className="mt-[10px] flex justify-between text-[13px] leading-none text-muted">
        <span role={left === 0 ? "status" : undefined} className={cn("tabular-nums", low && "text-pink-deep")}>
          {left === 0 ? "No messages left" : `${left} ${left === 1 ? "message" : "messages"} left today`}
        </span>
        <span className="tabular-nums">Refills in {time}</span>
      </p>
    </div>
  );
}
