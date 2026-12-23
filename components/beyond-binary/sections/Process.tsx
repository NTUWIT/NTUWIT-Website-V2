"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { approach, TEAMMATE_URL, TIMELINE_PATH } from "@/lib/beyond-binary/data";
import { Button } from "@/components/beyond-binary/ui/Button";
import { InView, useInView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";

const ease = [0.215, 0.61, 0.355, 1] as const;
const easeInOut = [0.645, 0.045, 0.355, 1] as const;

/* ---------------------------------- KPI stack --------------------------------- */

function Check({ className, drawn = true }: { className?: string; drawn?: boolean }) {
  return (
    <svg viewBox="0 0 22 22" fill="none" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="10" stroke="currentColor" strokeWidth="1.2" />
      <motion.path
        d="M6.5 11.2 9.6 14.2 15.5 8"
        stroke="currentColor"
        strokeWidth="1.4"
        initial={false}
        animate={{ pathLength: drawn ? 1 : 0, opacity: drawn ? 1 : 0 }}
        transition={{ duration: 0.45, ease }}
      />
    </svg>
  );
}

function KpiStack({ active }: { active: boolean }) {
  const [start, setStart] = useState(0);
  const n = approach.kpis.length;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setStart((s) => s + 1), 2600);
    return () => clearInterval(id);
  }, [active]);

  const visible = [0, 1, 2].map((p) => ({ p, key: start + p, kpi: approach.kpis[(start + p) % n]! }));

  return (
    <div className="relative mx-auto h-[190px] w-[474px] max-w-full max-sm:h-[160px]">
      <AnimatePresence initial={false}>
        {visible.map(({ p, key, kpi }) => (
          <motion.div
            key={key}
            initial={{ y: 3 * 28, scale: 0.82, opacity: 0 }}
            animate={{ y: p * 28, scale: 1 - p * 0.06, opacity: [1, 0.5, 0.25][p], zIndex: 10 - p }}
            exit={{ y: -28, opacity: 0, scale: 1.02, filter: "blur(6px)", zIndex: 11 }}
            transition={{ duration: 0.9, ease: easeInOut }}
            className="kpi-card absolute inset-x-0 top-0 flex h-[118px] origin-top items-center gap-6 overflow-hidden rounded-[12px] p-3 pr-12 shadow-[0_24px_50px_-20px_rgba(0,0,0,.7)] max-sm:h-[96px] max-sm:gap-4"
          >
            <div className={cn("fill-sm h-[82px] w-[111px] shrink-0 rounded-[10px] shadow-[0_0_38px_6px_rgba(255,110,125,.35)] max-sm:h-[64px] max-sm:w-[84px]", kpi.fill)} />
            <p className="text-p2 leading-[1.2] text-white/80 max-sm:text-p2-m">{kpi.text}</p>
            <Check className="absolute right-4 top-4 h-[22px] w-[22px] text-pink-hot" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* --------------------------------- Workflow ---------------------------------- */

type Step = { id: number; label: string };

function Workflow({ active }: { active: boolean }) {
  const steps = approach.workflow;
  const [items, setItems] = useState<Step[]>(() => [0, 1, 2].map((i) => ({ id: i, label: steps[i] ?? "" })));
  const [phase, setPhase] = useState<"idle" | "check" | "done">("idle");

  useEffect(() => {
    if (!active) return;
    let t1: ReturnType<typeof setTimeout>, t2: ReturnType<typeof setTimeout>, t3: ReturnType<typeof setTimeout>;
    const loop = () => {
      t1 = setTimeout(() => setPhase("check"), 900);
      t2 = setTimeout(() => setPhase("done"), 1600);
      t3 = setTimeout(() => {
        setItems((prev) => {
          const nextId = (prev[prev.length - 1]?.id ?? 0) + 1;
          return [...prev.slice(1), { id: nextId, label: steps[nextId % steps.length] ?? "" }];
        });
        setPhase("idle");
        loop();
      }, 2300);
    };
    loop();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [active, steps]);

  return (
    <div className="mx-auto w-[258px] text-left">
      <div className="flex h-[47px] items-center rounded-[8px] bg-night px-4 text-p4 text-white">{approach.workflowRoot}</div>
      <div className="relative ml-[9px] mt-[2px] border-l border-dashed border-white/40 pl-[14px]">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((it, idx) => {
            const first = idx === 0;
            const dark = first && phase === "done";
            return (
              <motion.div
                key={it.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.45, ease: easeInOut } }}
                transition={{ duration: 0.6, ease: easeInOut }}
                className={cn(
                  "relative mt-[6px] flex h-[47px] items-center justify-between rounded-[8px] px-4 text-p4 transition-colors duration-500",
                  dark ? "bg-night text-white" : "bg-white/20 text-white",
                )}
              >
                <span className="absolute -left-[15px] top-1/2 h-px w-[10px] bg-white/40" />
                {it.label}
                {first && (
                  <Check
                    drawn={phase !== "idle"}
                    className={cn("h-4 w-4 transition-colors", dark ? "text-white" : "text-white/90")}
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------------------------------- Experts ---------------------------------- */

function Experts({ active }: { active: boolean }) {
  const [spread, setSpread] = useState(false);
  const [center, setCenter] = useState(1);
  const n = approach.experts.length;

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cycle = () => {
      if (!alive) return;
      timers.push(setTimeout(() => setSpread(true), 2200));
      timers.push(setTimeout(() => setCenter((c) => (c + 1) % n), 3600));
      timers.push(setTimeout(() => setSpread(false), 5000));
      timers.push(setTimeout(cycle, 5000));
    };
    cycle();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active, n]);

  const STEP = 190;

  return (
    <div className="relative mx-auto flex h-[170px] w-full items-center justify-center">
      {approach.experts.map((fill, i) => {
        // grouped: overlapping row; spread: carousel with `center` in the middle
        let rel = i - center;
        if (rel > 1) rel -= n;
        if (rel < -1) rel += n;
        const grouped = { x: (i - 1.5) * 58, scale: 1, zIndex: i };
        const spreadState = { x: rel * STEP, scale: rel === 0 ? 1.5 : 1, zIndex: rel === 0 ? 10 : 1 };
        return (
          <motion.div
            key={i}
            animate={spread ? spreadState : grouped}
            transition={{ duration: 0.9, ease: easeInOut }}
            className={cn("fill-sm absolute h-[112px] w-[112px] rounded-full ring-2 ring-tag shadow-[0_10px_30px_-8px_rgba(220,79,87,.45)] max-sm:h-[88px] max-sm:w-[88px]", fill)}
          />
        );
      })}
      <motion.div
        animate={spread ? { x: 2 * STEP, opacity: 0, scale: 0.8 } : { x: 1.5 * 58, opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: easeInOut }}
        className="absolute z-[5] grid h-[112px] w-[112px] place-items-center rounded-full bg-pink/80 text-[14px] text-white ring-2 ring-tag backdrop-blur-xs max-sm:h-[88px] max-sm:w-[88px]"
      >
        {approach.expertsMore}
      </motion.div>
    </div>
  );
}

/* ---------------------------------- Section ---------------------------------- */

export function Process() {
  const [ref, active] = useInView<HTMLDivElement>({ threshold: 0.2 });

  return (
    <section id="process" className="my-huge px-3 max-md:my-huge-m">
      <div ref={ref} className="grid grid-cols-[minmax(0,1fr)_839px] gap-x-3 max-lg:grid-cols-[minmax(0,1fr)_62%] max-md:grid-cols-1">
        <div className="max-md:mb-10">
          <div className="sticky top-[88px]">
            <Scramble
              as="h2"
              lines={[[approach.heading[0]], [{ text: approach.heading[1], className: "uline" }]]}
              className="text-h3 font-normal leading-[0.9] tracking-[-0.02em] max-md:text-h3-m"
            />
            <InView threshold={0.05}>
              <p className="u-anim -d1 mt-10 max-w-[400px] text-p3 text-muted max-md:mt-6 max-md:text-p3-m max-md:leading-[1.25]">
                {approach.intro}
              </p>
              <div className="u-anim -d2 mt-8 max-md:mt-6">
                <Button label="See the timeline" variant="dark" href={TIMELINE_PATH} />
              </div>
            </InView>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {/* KPI */}
          <InView className="flex min-h-[755px] flex-col items-center rounded-box bg-night bg-[radial-gradient(60%_45%_at_50%_48%,rgba(220,79,87,.22)_0%,rgba(220,79,87,0)_70%)] px-6 py-[120px] text-white max-md:min-h-0 max-md:py-[72px]">
            <p className="u-anim text-center text-p0 leading-[1.15] tracking-[-0.01em] max-md:text-[22px]">
              {approach.kpiTitle[0]}
              <br />
              {approach.kpiTitle[1]}
            </p>
            <div className="u-anim -d1 mt-[80px] w-full max-md:mt-12">
              <KpiStack active={active} />
            </div>
            <div className="u-anim -d2 mt-auto pt-12">
              <Button label={approach.kpiCta} variant="night-soft" href="#work" />
            </div>
          </InView>

          {/* Workflow + experts */}
          <InView className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <div className="flex min-h-[583px] flex-col items-center rounded-box bg-pink px-10 py-20 text-white max-md:px-4 max-md:py-14 max-sm:min-h-[520px]">
              <p className="u-anim text-center text-p0 leading-[1.15] tracking-[-0.01em] max-md:text-[22px]">
                {approach.workflowTitle[0]}
                <br />
                {approach.workflowTitle[1]}
              </p>
              <div className="u-anim -d1 mt-10 h-[210px] w-full overflow-hidden">
                <Workflow active={active} />
              </div>
              <div className="u-anim -d2 mt-auto pt-6">
                <Button label={approach.workflowCta} variant="dark" href={TEAMMATE_URL} />
              </div>
            </div>

            <div className="flex min-h-[583px] flex-col items-center overflow-hidden rounded-box bg-tag px-10 py-20 text-ink max-md:px-4 max-md:py-14 max-sm:min-h-[460px]">
              <p className="u-anim text-center text-p0 leading-[1.15] tracking-[-0.01em] max-md:text-[22px]">
                {approach.expertsTitle[0]}
                <br />
                {approach.expertsTitle[1]}
              </p>
              <div className="u-anim -d1 mt-12 w-full">
                <Experts active={active} />
              </div>
              <div className="u-anim -d2 mt-auto pt-6">
                <Button label={approach.expertsCta} variant="dark" href="#testimonials" />
              </div>
            </div>
          </InView>
        </div>
      </div>
    </section>
  );
}
