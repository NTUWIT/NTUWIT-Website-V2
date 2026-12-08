"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/beyond-binary/gsap";
import { ways } from "@/lib/beyond-binary/data";
import { ArrowRight } from "@/components/beyond-binary/ui/Button";
import { InView } from "@/components/beyond-binary/ui/InView";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { cn } from "@/lib/beyond-binary/cn";

/** Big serif headline whose glyphs rise out of masked lines in random order. */
function WaysHeading() {
  const ref = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const chars = gsap.utils.toArray<HTMLElement>("[data-ch]");
      gsap.set(chars, { yPercent: 115, rotate: 4 });
      // IntersectionObserver rather than ScrollTrigger: sections above change height after load on phones,
      // which left a ScrollTrigger start stale and the headline never rose.
      const el = ref.current;
      if (!el) return;
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e?.isIntersecting) return;
          io.disconnect();
          gsap.to(chars, {
            yPercent: 0,
            rotate: 0,
            duration: 0.85,
            ease: "power3.out",
            stagger: { amount: 0.45, from: "random" },
          });
        },
        { rootMargin: "0px 0px -8% 0px" },
      );
      io.observe(el);
      return () => io.disconnect();
    },
    { scope: ref },
  );

  return (
    <h2
      ref={ref}
      aria-label={ways.heading.join(" ")}
      className="text-center font-serif text-ways font-[380] uppercase leading-[0.92] tracking-[-0.04em] max-md:text-ways-m"
    >
      {ways.heading.map((line, li) => (
        <span key={li} aria-hidden="true" className="block overflow-hidden pb-[0.06em] pt-[0.02em]">
          {line.split(" ").map((word, wi) => (
            <span key={wi} className="inline-block whitespace-nowrap">
              {wi > 0 && <span className="inline-block w-[0.18em]" />}
              {Array.from(word).map((c, ci) => (
                <span key={ci} data-ch className="inline-block will-change-transform">
                  {c}
                </span>
              ))}
            </span>
          ))}
        </span>
      ))}
    </h2>
  );
}

export function TwoWays() {
  return (
    <section id="global-cta" className="pt-big max-md:pt-big-m">
      <div className="pb-big pt-[60px] max-md:pb-big-m">
        <WaysHeading />
      </div>

      <InView threshold={0.05} className="grid grid-cols-[minmax(0,717fr)_minmax(0,352fr)_minmax(0,352fr)] items-start gap-3 px-3 max-md:grid-cols-2 max-sm:grid-cols-1">
        <MediaSlot
          src="/beyond-binary/bb26/ways.mp4"
          poster="/beyond-binary/bb26/ways.jpg"
          fill="fill-night-glow"
          overlay="fill-night-glow"
          label="ways-video"
          className="u-anim aspect-[717/740] w-full rounded-box max-md:col-span-2 max-md:aspect-[4/3] max-sm:col-span-1"
        />
        {ways.cards.map((c) => {
          const accent = c.variant === "accent";
          return (
            <a
              key={c.title}
              href={c.href}
              aria-label={`The ${c.title} track`}
              className={cn(
                "u-anim group relative flex aspect-[352/393] flex-col rounded-box p-6 max-sm:aspect-[4/3]",
                accent ? "-d2 bg-pink text-white" : "-d1 bg-tag text-ink",
              )}
            >
              <p className="mb-6 text-[14px]">{c.kicker}</p>
              <h3 className="text-h5 font-normal leading-[0.9] tracking-[-0.02em] max-md:text-h5-m">{c.title}</h3>
              <p className={cn("mt-2 text-[14px]", accent ? "text-white/80" : "text-muted")}>{c.text}</p>
              <span
                className={cn(
                  "absolute bottom-6 right-6 grid h-12 w-12 place-items-center rounded-full text-white transition-all duration-500 ease-out-cubic group-hover:scale-110 group-hover:bg-night",
                  accent ? "bg-black/25" : "bg-[rgba(14,18,46,.32)]",
                )}
              >
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-rotate-45" />
              </span>
            </a>
          );
        })}
      </InView>
    </section>
  );
}
