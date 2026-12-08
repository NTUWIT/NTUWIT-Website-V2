"use client";

import { useRef, useState } from "react";
import { projects, type Project } from "@/lib/beyond-binary/data";
import { InView } from "@/components/beyond-binary/ui/InView";
import { MediaSlot, type MediaHandle } from "@/components/beyond-binary/ui/MediaSlot";
import { cn } from "@/lib/beyond-binary/cn";

function ProjectCard({ p, i }: { p: Project; i: number }) {
  const media = useRef<MediaHandle>(null);
  const [hover, setHover] = useState(false);
  const light = p.tone === "light";

  return (
    <a
      href="#services"
      onPointerEnter={() => {
        setHover(true);
        media.current?.play();
      }}
      onPointerLeave={() => {
        setHover(false);
        media.current?.pause();
      }}
      className={cn(
        "u-anim group relative block overflow-hidden rounded-box",
        p.wide
          ? "col-span-2 aspect-[1446/795] max-md:col-span-1 max-md:aspect-[4/5]"
          : "aspect-[717/609] max-md:aspect-[4/5]",
        i === 1 && "-d1",
      )}
    >
      <MediaSlot
        ref={media}
        src={p.src}
        poster={p.poster}
        fill={p.fill}
        overlay={p.fill}
        autoPlay={false}
        label={`project-${p.title}`}
        className="absolute inset-0 transition-transform duration-[1200ms] ease-out-cubic group-hover:scale-[1.03]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[45%] bg-gradient-to-b from-black/45 to-transparent" />
      <header className={cn("relative z-10 p-6 max-md:p-4", light ? "text-ink" : "text-white")}>
        <p className={cn("text-p4", light ? "text-ink/60" : "text-white/60")}>{p.label}</p>
        <h3 className="mt-3 text-[44px] font-medium leading-[1] tracking-[-0.03em] max-lg:text-[36px] max-md:text-[30px]">{p.title}</h3>
      </header>
      <ul className="absolute bottom-6 left-6 z-10 flex flex-wrap gap-1 max-md:bottom-4 max-md:left-4 max-md:right-4">
        {p.tags.map((t, ti) => (
          <li
            key={t}
            className={cn(
              "rounded-pill bg-white/10 px-4 py-3 text-tiny text-white backdrop-blur-glass transition-all duration-500 ease-out-cubic",
              "md:translate-y-3 md:opacity-0",
              hover && "md:translate-y-0 md:opacity-100",
              light && "bg-ink/50",
            )}
            style={{ transitionDelay: hover ? `${ti * 50}ms` : "0ms" }}
          >
            {t}
          </li>
        ))}
      </ul>
    </a>
  );
}

export function Projects() {
  return (
    <section id="work" className="mb-big mt-huge px-3 max-md:mb-big-m max-md:mt-huge-m">
      <InView threshold={0.05} className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
        {projects.map((p, i) => (
          <ProjectCard key={p.title} p={p} i={i} />
        ))}
      </InView>
    </section>
  );
}
