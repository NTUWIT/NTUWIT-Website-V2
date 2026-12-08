"use client";

import { motion, useMotionValue, useSpring, useTransform, useVelocity, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { testimonials } from "@/lib/beyond-binary/data";
import { FollowCursor } from "@/components/beyond-binary/ui/FollowCursor";
import { InView } from "@/components/beyond-binary/ui/InView";
import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";

const OFFSETS = [0, 50, 64, 38, 14];
const AVATARS = ["fill-peach-glow", "fill-pink-glow", "fill-pink-soft", "fill-ember", "fill-dusk-glow"];

type Item = (typeof testimonials.items)[number];

/** One card: leans and skews with drag velocity, each with its own lag, for a physical feel. */
function Card({ t, i, vel }: { t: Item; i: number; vel: MotionValue<number> }) {
  const dir = i % 2 === 0 ? 1 : -1;
  const lag = 0.6 + (i % 3) * 0.25;
  const skewX = useTransform(vel, [-3000, 0, 3000], [7 * lag, 0, -7 * lag]);
  const rotate = useTransform(vel, [-3000, 0, 3000], [-2.2 * lag * dir, 0, 2.2 * lag * dir]);
  const y = useTransform(vel, [-3000, 0, 3000], [-26 * lag * dir, 0, 26 * lag * dir]);
  return (
    <motion.article
      style={{ skewX, rotate, y, marginTop: OFFSETS[i % OFFSETS.length] }}
      className="group flex min-h-[281px] w-[506px] shrink-0 select-none flex-col justify-between rounded-[10px] bg-tag p-6 text-ink transition-colors duration-500 ease-out-cubic will-change-transform hover:bg-pink hover:text-white max-md:min-h-[300px] max-md:w-[82vw] max-md:max-w-[420px]"
    >
      <p className="text-p2 leading-[1.15] tracking-[-0.005em] max-md:text-[18px]">{t.quote}</p>
      <footer className="mt-8 flex items-center gap-3">
        <span className={cn("fill-sm h-[52px] w-[52px] shrink-0 rounded-full", AVATARS[i % AVATARS.length])} />
        <span>
          <span className="block text-p3 leading-[1.2]">{t.name}</span>
          <span className="block text-tiny text-muted transition-colors duration-500 group-hover:text-white/70">{t.role}</span>
        </span>
      </footer>
    </motion.article>
  );
}

export function Testimonials() {
  const zone = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ left: 0, right: 0 });
  const x = useMotionValue(0);
  const dragging = useRef(false);
  const rawVel = useVelocity(x);
  const vel = useSpring(rawVel, { stiffness: 120, damping: 22, mass: 0.6 });
  const press = useSpring(1, { stiffness: 380, damping: 26 });

  useEffect(() => {
    const measure = () => {
      const z = zone.current;
      const t = track.current;
      if (!z || !t) return;
      const overflow = t.scrollWidth - z.clientWidth;
      const left = -Math.max(0, overflow + 24);
      setBounds({ left, right: 0 });
      // start partially scrolled so a card peeks from the left edge, like the original
      const startX = window.innerWidth >= 1000 ? Math.max(left, -380) : 0;
      x.set(startX);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [x]);

  return (
    <section id="testimonials" className="px-3">
      <div className="pb-big text-center max-md:pb-big-m">
        <Scramble
          as="h2"
          lines={[[testimonials.heading[0]], [{ text: testimonials.heading[1], className: "uline" }]]}
          className="text-h3 font-normal leading-[0.9] tracking-[-0.02em] max-md:text-h3-m"
        />
      </div>

      <InView threshold={0.05}>
        <div
          ref={zone}
          className="u-anim relative flex h-[668px] items-center overflow-hidden rounded-box fill-night-glow max-md:h-[480px]"
        >
          <FollowCursor zoneRef={zone} size={126} className="bg-night/30 backdrop-blur-[13px]">
            <span className="flex items-center gap-3 text-[14px]">
              <span aria-hidden>←</span> Drag <span aria-hidden>→</span>
            </span>
          </FollowCursor>

          <motion.div
            ref={track}
            drag="x"
            dragConstraints={bounds}
            dragElastic={0.22}
            dragTransition={{ power: 0.28, timeConstant: 420, bounceStiffness: 260, bounceDamping: 28 }}
            onPointerDown={() => press.set(0.965)}
            onPointerUp={() => press.set(1)}
            onPointerCancel={() => press.set(1)}
            onDragStart={() => (dragging.current = true)}
            onDragEnd={() => {
              press.set(1);
              setTimeout(() => (dragging.current = false), 0);
            }}
            style={{ x, scale: press }}
            className="flex cursor-grab items-start gap-3 px-3 active:cursor-grabbing md:pl-[110px]"
          >
            {testimonials.items.map((t, i) => (
              <Card key={t.name} t={t} i={i} vel={vel} />
            ))}
          </motion.div>
        </div>
      </InView>
    </section>
  );
}
