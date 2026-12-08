"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { DotGrid } from "@/components/elevate/grid/DotGrid";
import { Arrow } from "@/components/elevate/ui/TopBar";
import { CLASSES, CLASS_IDS, preset, type CardId, type ClassId } from "@/lib/elevate/classes";

const STEPS = [
  { title: "Find your starting point", body: "Fourteen quick questions about how you like to start." },
  { title: "Get a room that fits", body: "Your dashboard leads with the way in you picked." },
  { title: "Do one small thing today", body: "Short lessons, one shared check, and review that comes back when it should." },
];

const CARD_NAMES: Record<CardId, string> = {
  continue: "Continue", path: "Path", "visual-lab": "Visual lab", "video-roadmap": "Video roadmap",
  reader: "Reader", "lab-manual": "Lab manual", sandbox: "Sandbox", puzzles: "Puzzles", cohort: "Cohort",
  streak: "Streak", phoenix: "Phoenix", review: "Review", notes: "Notes", ask: "Ask", project: "Project",
  emblem: "Emblem",
};

// The preview pairs each class with a neighbour as its second wing.
const wingOf = (id: ClassId) => CLASS_IDS[(CLASS_IDS.indexOf(id) + 1) % CLASS_IDS.length]!;

function StartButton() {
  return (
    <Link href="/elevate/sorting" className="el-btn">
      Find your starting point <Arrow />
    </Link>
  );
}

export function Landing() {
  const hero = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<ClassId>("visualiser");
  const layout = preset(preview, wingOf(preview), { company: "bonfire" });

  return (
    <main>
      <DotGrid origin={hero} />

      <section className="relative flex min-h-[calc(100vh-4rem)] flex-col">
        <div className="flex flex-1 items-center justify-center px-6">
          <div ref={hero} className="flex max-w-3xl flex-col items-center gap-6 text-center">
            <h1 className="el-hero">
              Learn to <span className="el-fade">code,</span>
              <br />
              starting your way
            </h1>
            <p className="el-body max-w-xl">
              Tell us how you like to start. We set the room up that way
              <br className="hidden sm:block" /> and give you one small thing to do today.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-6">
              <StartButton />
              <a href="#how" className="el-link">See how it works <Arrow /></a>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-center gap-4 pb-10">
          <p className="el-caption">Seven ways in</p>
          <ul className="el-nav flex flex-wrap justify-center gap-x-8 gap-y-2 px-6 text-[var(--el-ink-3)]">
            {CLASS_IDS.map((id) => <li key={id}>{CLASSES[id].name}</li>)}
          </ul>
        </div>
      </section>

      <section id="classes" className="el-frame py-24">
        <h2 className="el-h2 mb-10">Seven ways in</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CLASS_IDS.map((id) => (
            <li key={id} className="el-card p-5 hover:!border-[rgba(255,199,220,0.6)]">
              <p className="el-card-title">{CLASSES[id].name}</p>
              <p className="el-body mt-2 text-sm">I get it when {CLASSES[id].when}.</p>
              <p className="el-caption mt-4">{CLASSES[id].form}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="how" className="el-frame py-24">
        <h2 className="el-h2 mb-10">How it works</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map((s, n) => (
            <li key={s.title} className="el-card p-6">
              <p className="el-caption el-mono">0{n + 1}</p>
              <p className="el-card-title mt-3">{s.title}</p>
              <p className="el-body mt-2 text-sm">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="courses" className="el-frame py-24">
        <h2 className="el-h2 mb-6">Your dashboard</h2>
        <div role="group" aria-label="Preview a class" className="mb-6 flex flex-wrap gap-2">
          {CLASS_IDS.map((id) => (
            <button key={id} type="button" className="el-pill" aria-pressed={preview === id} onClick={() => setPreview(id)}>
              {CLASSES[id].name}
            </button>
          ))}
        </div>
        <div
          aria-label={`${CLASSES[preview].name} dashboard preview`}
          className="grid grid-flow-row-dense grid-cols-12 gap-2"
          style={{ gridAutoRows: "28px" }}
        >
          {layout.map((c) => (
            <div
              key={c.i}
              className="el-card flex items-start p-3"
              style={{ gridColumn: `${c.x + 1} / span ${c.w}`, gridRow: `span ${c.h}` }}
            >
              <span className="el-caption">{CARD_NAMES[c.i]}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="el-frame flex flex-col items-center gap-6 py-32 text-center">
        <h2 className="el-h2">Start with one small thing</h2>
        <p className="el-body">Made by NTU Women in Tech.</p>
        <StartButton />
      </section>
    </main>
  );
}
