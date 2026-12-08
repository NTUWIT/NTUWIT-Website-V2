"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ClassId } from "@/lib/elevate/classes";
import type { PublicQuestion } from "@/lib/elevate/quiz/bank";

import type { CrystalApi } from "./CrystalScene";
import { Fallback2D } from "./Fallback2D";
import { QuestionCard } from "./QuestionCard";
import { Reveal, type RevealView } from "./Reveal";

// Three.js loads on this route only, and never on the server.
const CrystalScene = dynamic(() => import("./CrystalScene"), { ssr: false });

const REASSURE: Record<string, string> = {
  "t0-1": "Good. Nothing to unlearn.",
  "t0-2": "Stuck is where most people start. We will go slowly.",
  "t0-3": "Then we will skip what you already know.",
  "t0-4": "Then we will keep it brisk.",
};

// The flower rests half open so its petals read during the questions, and opens a little per answer.
const BLOOM_REST = 0.4;
const BLOOM_STEP = 0.03;
const bloomAt = (answered: number) => BLOOM_REST + answered * BLOOM_STEP;

type Phase =
  | { kind: "arrival" }
  | { kind: "question" }
  | { kind: "reassure"; line: string }
  | { kind: "reveal"; view: RevealView }
  | { kind: "landing" };

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

async function post(body: object) {
  const res = await fetch("/api/elevate/quiz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error(json?.error ?? "INTERNAL");
  return json;
}

/** One soft tone per answer, only after the learner turns sound on. */
function chime(ctx: AudioContext | null) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = 660;
  g.gain.setValueAtTime(0.06, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.6);
}

/**
 * "The Kindling". The quiz logic lives here once and drives either the 3D
 * crystal or the 2D fallback, so the same answers give the same result.
 */
export function Ceremony({ bank }: { bank: PublicQuestion[] }) {
  const router = useRouter();
  const crystal = useRef<CrystalApi>(null);
  const [mode, setMode] = useState<"pending" | "3d" | "2d">("pending");
  const [questions, setQuestions] = useState(bank);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>({ kind: "arrival" });
  const [pick, setPick] = useState<ClassId | undefined>();
  const [previous, setPrevious] = useState<ClassId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  // Between questions the content fades out, the scene travels, the next fades in.
  const [veiled, setVeiled] = useState(false);
  const moving = useRef(false);
  const beginRef = useRef<HTMLButtonElement>(null);

  const scenarioCount = questions.filter((q) => q.kind === "scenario").length;
  const answeredScenarios = questions.filter((q) => q.kind === "scenario" && answers[q.id]).length;
  const bloom2d = answeredScenarios * 0.05;

  // Option order is shuffled once per session; scoring reads ids, not positions.
  // Also decide 3D or 2D here, after mount, where the browser can be asked.
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
    const gl = (() => {
      try {
        return !!document.createElement("canvas").getContext("webgl2");
      } catch {
        return false;
      }
    })();
    setQuestions(bank.map((q) => (q.kind === "scenario" ? { ...q, options: shuffle(q.options) } : q)));
    setMode(reduced || phone || !gl ? "2d" : "3d");
  }, [bank]);

  const fallBack = useCallback(() => setMode("2d"), []);

  // Begin is disabled until the mode is known, so autofocus cannot land on it.
  useEffect(() => {
    if (mode !== "pending") beginRef.current?.focus();
  }, [mode]);

  // Arrival: the bud crystallises in over 3.4 s, once the lazily loaded scene exists.
  const arrive = useCallback(() => {
    crystal.current?.tween("crystal", 1, 3.4);
    crystal.current?.tween("bloom", BLOOM_REST, 4);
  }, []);

  const question = questions[index];

  // Answers are passed in: state is one render behind right after the last choice.
  async function finish(all: Record<string, string>, withPick?: ClassId) {
    setBusy(true);
    setError(null);
    try {
      const r = await post({ action: "score", answers: all, pick: withPick });
      setPrevious(r.previous);
      if (r.hatstall) {
        crystal.current?.setDim(true);
        setPhase({ kind: "reveal", view: { kind: "hatstall", contenders: r.contenders } });
        return;
      }
      crystal.current?.setDim(false);
      setPick(withPick);
      await bloomInto(r.primary);
      setPhase({ kind: "reveal", view: { kind: "result", primary: r.primary } });
    } catch {
      setError("That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // Shatter, swap the form while the shards are dispersed, then re-form and open.
  async function bloomInto(id: ClassId) {
    const c = crystal.current;
    if (!c) return;
    c.tween("crystal", 0, 1.2);
    await new Promise((r) => setTimeout(r, 1250));
    c.setForm(id);
    c.tween("bloom", 0.3, 0.01);
    c.tween("crystal", 1, 2.4);
    setTimeout(() => c.tween("bloom", 1, 4), 30);
  }

  async function save(chosen: ClassId) {
    setBusy(true);
    setError(null);
    try {
      await post({ action: "save", answers, pick, chosen });
      setPhase({ kind: "landing" });
      setTimeout(() => router.push("/elevate/home"), 900);
    } catch {
      setError("That did not save. Try again.");
      setBusy(false);
    }
  }

  function choose(optionId: string, el?: HTMLElement) {
    if (!question || busy || moving.current) return;
    const next = { ...answers, [question.id]: optionId };
    setAnswers(next);
    if (sound) chime(audio.current);

    const rect = el?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
    if (question.kind === "scenario") {
      crystal.current?.spawnWaveFrom(x, y, 1);
      crystal.current?.tween("bloom", bloomAt(Object.keys(next).filter((k) => k.startsWith("q")).length), 0.8);
    } else if (question.kind === "modifier") {
      crystal.current?.spawnWaveFrom(x, y, 1);
    }

    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const FADE = 450;
    // Fade out, fly to the next chamber (3D only), then show what comes next.
    const leave = async () => {
      setVeiled(true);
      await wait(FADE);
      if (mode === "3d" && crystal.current) await crystal.current.travel(1.5);
    };
    const advance = async () => {
      await leave();
      if (index + 1 >= questions.length) {
        setPhase({ kind: "question" });
        await finish(next);
      } else {
        if (questions[index + 1]?.id === "q8") crystal.current?.setCloser(true);
        setIndex(index + 1);
        setPhase({ kind: "question" });
      }
      setVeiled(false);
      moving.current = false;
    };
    moving.current = true;
    void (async () => {
      if (question.kind === "temperature") {
        setVeiled(true);
        await wait(FADE);
        setPhase({ kind: "reassure", line: REASSURE[optionId] ?? "" });
        setVeiled(false);
        await wait(FADE + 1800);
      }
      await advance();
    })();
  }

  function back() {
    if (busy || moving.current || index === 0 || phase.kind !== "question") return;
    const prev = questions[index - 1]!;
    const { [prev.id]: _gone, ...rest } = answers;
    void _gone;
    setAnswers(rest);
    if (prev.kind === "scenario") crystal.current?.tween("bloom", bloomAt(answeredScenarios - 1), 0.6);
    if (prev.id === "m3") crystal.current?.setCloser(false);
    setIndex(index - 1);
  }

  function onRevealPick(id: ClassId) {
    if (phase.kind !== "reveal") return;
    const view = phase.view;
    if (view.kind === "hatstall") return void finish(answers, id);
    if (view.kind === "result" && previous && previous !== view.primary) {
      return setPhase({ kind: "reveal", view: { kind: "keep", previous, next: view.primary } });
    }
    if (view.kind === "others") crystal.current?.setForm(id);
    void save(id);
  }

  function skip() {
    setPhase({ kind: "reveal", view: { kind: "others", title: "Pick your starting point" } });
  }

  // Keys: 1–4 choose, arrows move between options, Backspace goes back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const opts = [...document.querySelectorAll<HTMLButtonElement>("[data-option]")];
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) {
        e.preventDefault();
        opts[n - 1]!.click();
      } else if (e.key.startsWith("Arrow") && opts.length) {
        e.preventDefault();
        const at = opts.indexOf(document.activeElement as HTMLButtonElement);
        const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        opts[(at + dir + opts.length) % opts.length]!.focus();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleSound() {
    if (!sound && !audio.current) audio.current = new AudioContext();
    setSound(!sound);
  }

  const plain = mode !== "3d";
  const progress = (index + (phase.kind === "reveal" || phase.kind === "landing" ? 1 : 0)) / questions.length;
  const inQuestions = phase.kind === "question" || phase.kind === "reassure";

  return (
    <main className="fixed inset-0 overflow-hidden bg-[var(--el-void)]">
      <div
        className="absolute inset-0 transition-[transform,opacity] duration-700 ease-in"
        style={phase.kind === "landing" ? { transform: "translate(-38vw, -38vh) scale(0.12)", opacity: 0 } : undefined}
      >
        {mode === "3d" && <CrystalScene ref={crystal} onFail={fallBack} onSlow={fallBack} onReady={arrive} />}
      </div>

      <div className="el-progress absolute inset-x-0 top-0" aria-hidden>
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="absolute right-5 top-4 z-20 flex items-center gap-5">
        <button type="button" className="el-link" aria-pressed={sound} onClick={toggleSound}>
          Sound {sound ? "on" : "off"}
        </button>
        {phase.kind !== "landing" && (
          <button type="button" className="el-link" onClick={skip}>Skip, let me pick</button>
        )}
      </div>

      <div
        className={`absolute inset-0 z-10 flex flex-col items-center px-6 transition-opacity duration-[450ms] ease-out ${
          plain || phase.kind !== "question" ? "justify-center overflow-y-auto py-16" : "pointer-events-none"
        } ${veiled ? "pointer-events-none opacity-0" : "opacity-100"}`}
      >
        {plain && phase.kind !== "landing" && <Fallback2D open={phase.kind === "reveal" ? 1 : bloom2d} />}

        {phase.kind === "arrival" && (
          <button ref={beginRef} type="button" className="el-btn mt-[38vh]" disabled={mode === "pending"} onClick={() => setPhase({ kind: "question" })}>
            Begin
          </button>
        )}

        {phase.kind === "reassure" && (
          <p className="el-h2 mt-8 max-w-xl text-center" aria-live="polite">{phase.line}</p>
        )}

        {phase.kind === "question" && question && (
          <QuestionCard
            key={question.id}
            question={question}
            number={`${index + 1} / ${questions.length}`}
            plain={plain}
            onChoose={choose}
          />
        )}

        {phase.kind === "reveal" && (
          <div className={plain ? "mt-6 w-full" : "mt-[40vh] flex w-full justify-center"}>
            <div className="flex justify-center">
              <Reveal
                view={phase.view}
                busy={busy}
                onPick={onRevealPick}
                onOthers={() => setPhase({ kind: "reveal", view: { kind: "others", exclude: phase.view.kind === "result" ? phase.view.primary : undefined, title: "Choose another starting point" } })}
              />
            </div>
          </div>
        )}

        {error && <p role="alert" className="el-body mt-6 text-center">{error}</p>}
      </div>

      {inQuestions && index > 0 && (
        <button type="button" className="el-link absolute bottom-6 left-6 z-20" onClick={back} disabled={phase.kind !== "question"}>
          ← Back
        </button>
      )}
      {inQuestions && <p className="el-caption absolute bottom-6 right-6 z-20">{answeredScenarios} / {scenarioCount}</p>}
    </main>
  );
}
