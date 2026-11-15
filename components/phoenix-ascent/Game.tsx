"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";

import { nextReset, ROUND_SECONDS } from "@/lib/phoenix-ascent/date";
import { MAX_INPUT } from "@/lib/phoenix-ascent/match";
import { altitudeFor, PROMPTS_PER_DAY, tier, TIERS, type TierId } from "@/lib/phoenix-ascent/scoring";
import type { Feedback, RoundView, RunView, Stats } from "@/lib/phoenix-ascent/types";

import { AltitudeScene, TIER_COLORS } from "./AltitudeScene";
import { Results } from "./Results";

/**
 * landing → answering → result → … → completed. Every transition
 * is driven by what the server returns; the client keeps no score of its own.
 */

type Today = { date: string; hasDaily: boolean; daily: RunView | null; practice: RunView | null; stats: Stats | null; now: string };
type Phase = "loading" | "landing" | "answering" | "result" | "completed";
type Settings = { reduceMotion: boolean; ambient: boolean };

const SETTINGS_KEY = "phoenix-ascent:settings";

class NetworkError extends Error {}

async function api<T>(action: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/phoenix-ascent/${action}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch {
    throw new NetworkError();
  }
  if (res.status >= 500) throw new NetworkError();
  const data = await res.json();
  if (!data.ok) throw new Error(data.error);
  return data as T;
}

function loadSettings(): Settings {
  const fallback = {
    reduceMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    ambient: true,
  };
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return fallback;
  }
}

const openRound = (run: RunView | null) => run?.rounds.find((r) => r.outcome === null) ?? null;

function resultMessage(round: RoundView | undefined): string {
  if (round?.answer && round.outcome === "accepted") return `${round.answer.label}: ${tier(round.answer.tier).name}, ${round.score} points`;
  return round?.outcome === "skipped" ? "Skipped, 0 points" : "Time's up, 0 points";
}

const REACTIONS: Record<TierId, string> = {
  treetop: "The answer everyone reaches for first.",
  soaring: "Above the crowd.",
  "cloud-nine": "Few climb this high.",
  stratosphere: "Rarefied air.",
  phoenix: "Legendary.",
};

const tierColor = (r: RoundView | undefined) => (r?.outcome === "accepted" && r.answer ? TIER_COLORS[r.answer.tier] : "#5b6390");

function TimerRing({ left, fraction }: { left: number | null; fraction: number }) {
  const c = 2 * Math.PI * 21;
  return (
    <div className="pa-ring" data-low={(left !== null && left <= 10) || undefined} aria-label={left === null ? "Untimed" : `${left} seconds left`} role="timer">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="none" stroke="#3a4682" strokeWidth="4" />
        <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} />
      </svg>
      <span aria-hidden="true">{left ?? "∞"}</span>
    </div>
  );
}

type Pending = { fn: () => Promise<unknown>; then: (value: never) => void };

export function Game() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [today, setToday] = useState<Today | null>(null);
  const [run, setRun] = useState<RunView | null>(null);
  const [offset, setOffset] = useState(0); // server clock minus client clock
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  // A call that failed on the network, kept so Retry resends exactly it.
  const [failure, setFailure] = useState<Pending | "fatal" | null>(null);
  const [clock, setClock] = useState(0);
  const [resetAt, setResetAt] = useState<Date | null>(null);
  const [announce, setAnnounce] = useState("");
  // Settings only show after the first fetch, so reading storage here cannot
  // mismatch the server render.
  const [settings, setSettings] = useState<Settings>(loadSettings);

  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function updateSettings(next: Settings) {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Settings are a convenience; private mode simply forgets them.
    }
  }

  /** Runs a server call; a network failure offers Retry instead of guessing. */
  const call = useCallback(async <T,>(fn: () => Promise<T>, then: (value: T) => void) => {
    setBusy(true);
    setFailure(null);
    try {
      then(await fn());
    } catch (error) {
      if (error instanceof NetworkError) setFailure({ fn, then } as Pending);
      else if (error instanceof Error && error.message === "NOT_FOUND") setPhase("landing");
      else setFailure("fatal");
    } finally {
      setBusy(false);
    }
  }, []);

  const sync = (data: { now: string }) => {
    const server = Date.parse(data.now);
    setOffset(server - Date.now());
    setResetAt(nextReset(new Date(server)));
  };

  /** The server opens the next round; its deadline starts now. */
  function openNext(runId: string) {
    void call(
      () => api<{ run: RunView; now: string }>("round", { runId }),
      (data) => {
        sync(data);
        setInput("");
        setFeedback(null);
        route(data.run, "load");
      },
    );
  }

  function applyToday(data: Today) {
    sync(data);
    setToday(data);
    if (data.daily && data.daily.status !== "active") {
      setRun(data.daily);
      setPhase("completed");
    } else setPhase("landing");
  }

  const loadToday = () => call(() => api<Today>("today"), applyToday);

  useEffect(() => {
    api<Today>("today").then(applyToday, () => setFailure("fatal"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where a run returned by the server puts the game. */
  function route(next: RunView, after: "commit" | "load") {
    setRun(next);
    if (next.status !== "active") {
      setPhase(after === "commit" ? "result" : "completed");
      return;
    }
    if (openRound(next)) setPhase("answering");
    else if (after === "commit") setPhase("result");
    else openNext(next.id);
    if (after === "commit" && !openRound(next)) setAnnounce(resultMessage(next.rounds.at(-1)));
  }

  function begin(mode: "daily" | "practice") {
    setFeedback(null);
    void call(
      () => api<{ run: RunView; now: string }>("run", { mode }),
      (data) => {
        sync(data);
        route(data.run, "load");
      },
    );
  }

  const current = openRound(run);

  // The visible timer. Time is the server's: the deadline plus the measured offset.
  useEffect(() => {
    if (phase !== "answering" || !current?.deadline || !run) return;
    const deadline = Date.parse(current.deadline);
    let warned = false;
    let settled = false;
    const id = setInterval(() => {
      const now = Date.now() + offset;
      setClock(now);
      if (deadline - now <= 10_000 && !warned) {
        warned = true;
        setAnnounce("10 seconds left");
      }
      // Past the deadline and the server's grace second, ask it to settle the timeout.
      if (now > deadline + 1200 && !settled) {
        settled = true;
        void call(
          () => api<{ run: RunView; now: string }>(`results?run=${run.id}`),
          (data) => route(data.run, "commit"),
        );
      }
    }, 250);
    return () => clearInterval(id);
  }, [phase, current?.idx, current?.deadline, offset]); // eslint-disable-line react-hooks/exhaustive-deps

  // Until the first tick of a new round, `clock` is stale: cap at a full round.
  const remaining = current?.deadline
    ? Math.min(ROUND_SECONDS, Math.max(0, Math.ceil((Date.parse(current.deadline) - clock) / 1000)))
    : null;

  function handleCommit(data: { run: RunView; feedback?: Feedback; now: string }) {
    sync(data);
    const fb = data.feedback;
    if (fb?.kind === "none" || fb?.kind === "suggest") {
      setRun(data.run);
      setFeedback(fb);
      setAnnounce(fb.kind === "none" ? "Not in this prompt's answer list" : `Did you mean ${fb.label}?`);
      if (fb.kind === "none") inputRef.current?.focus();
      return;
    }
    setFeedback(null);
    route(data.run, "commit");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!run || !current || !input.trim()) return;
    const body = { runId: run.id, idx: current.idx, input, key: crypto.randomUUID() };
    void call(() => api<{ run: RunView; feedback: Feedback; now: string }>("answer", body), handleCommit);
  }

  function confirmSuggestion() {
    if (!run || feedback?.kind !== "suggest") return;
    const body = { runId: run.id, token: feedback.token, raw: input, key: crypto.randomUUID() };
    void call(() => api<{ run: RunView; feedback: Feedback; now: string }>("confirm", body), handleCommit);
  }

  function skip() {
    if (!run || !current) return;
    const body = { runId: run.id, idx: current.idx, key: crypto.randomUUID() };
    void call(() => api<{ run: RunView; now: string }>("skip", body), handleCommit);
  }

  function next() {
    if (!run) return;
    if (run.status !== "active" || run.rounds.length >= PROMPTS_PER_DAY) {
      setPhase("completed");
      if (run.mode === "daily") void loadToday();
    } else openNext(run.id);
  }

  // Focus follows the step, and the result is read out once.
  const last = run?.rounds.at(-1);
  useEffect(() => {
    if (phase === "answering") inputRef.current?.focus();
    if (phase === "result") continueRef.current?.focus();
    if (phase === "completed") document.getElementById("pa-results")?.focus();
    if (phase === "landing") headingRef.current?.focus();
  }, [phase]);

  const altitude = altitudeFor(run?.total ?? 0);
  const roundNo = (current?.idx ?? run?.rounds.length ?? 0) + (current ? 1 : 0);
  const readout = useRef<HTMLElement>(null);
  const inRun = phase === "answering" || phase === "result";
  const finalRound = !!run && (run.status !== "active" || run.rounds.length >= PROMPTS_PER_DAY);
  const fraction = current?.deadline ? Math.min(1, Math.max(0, (Date.parse(current.deadline) - clock) / (ROUND_SECONDS * 1000))) : 1;
  const tierBase = phase === "answering" ? altitude : phase === "result" && last ? altitude - altitudeFor(last.score) : null;
  const tag = phase === "result" && last?.answer && last.outcome === "accepted" ? { label: last.answer.label, color: TIER_COLORS[last.answer.tier] } : null;

  const settingsMenu = (
    <details className="pa-menu" data-align="right">
      <summary className="pa-icon pa-box" aria-label="Settings">⚙</summary>
      <div className="pa-box">
        <label>
          <input type="checkbox" checked={settings.reduceMotion} onChange={(e) => updateSettings({ ...settings, reduceMotion: e.target.checked })} />
          Reduce motion
        </label>
        <label>
          <input type="checkbox" checked={settings.ambient} onChange={(e) => updateSettings({ ...settings, ambient: e.target.checked })} />
          Ambient effects
        </label>
      </div>
    </details>
  );

  return (
    <div className="pa-stage" data-dim={phase === "completed" || undefined}>
      <AltitudeScene
        altitude={altitude}
        seed={run?.puzzleId ?? today?.date ?? "phoenix"}
        reducedMotion={settings.reduceMotion}
        ambient={settings.ambient}
        readout={readout}
        tierBase={tierBase}
        tag={tag}
      />
      <div className="pa-scanlines" aria-hidden="true" />
      <p aria-live="polite" className="sr-only">{announce}</p>

      <div className="pa-ui">
        <div className="pa-top">
          {inRun ? (
            <div className="pa-hud">
              <dl className="pa-stat pa-box">
                <dt>ALTITUDE</dt>
                <dd ref={readout}>{altitude.toLocaleString("en")}m</dd>
              </dl>
              <div className="pa-progress">
                <ol aria-hidden="true">
                  {Array.from({ length: PROMPTS_PER_DAY }, (_, i) => {
                    const r = run?.rounds[i];
                    const state = r && r.outcome !== null ? "done" : i === roundNo - 1 ? "current" : "todo";
                    return <li key={i} data-state={state} style={{ "--c": tierColor(r) } as CSSProperties} />;
                  })}
                </ol>
                <p>
                  {run?.mode === "practice" ? "PRACTICE · " : ""}PROMPT {roundNo} OF {PROMPTS_PER_DAY}
                </p>
              </div>
              <dl className="pa-stat pa-box text-right">
                <dt>SCORE</dt>
                <dd>{run?.total ?? 0}</dd>
              </dl>
            </div>
          ) : (
            <>
              <details className="pa-menu">
                <summary className="pa-icon pa-box" aria-label="Menu">☰</summary>
                <div className="pa-box">
                  <Link href="/">NTU WIT</Link>
                  <Link href="/coding-nights">Coding Nights</Link>
                  <Link href="/events">Events</Link>
                </div>
              </details>
              {settingsMenu}
            </>
          )}
        </div>

        {failure ? (
          <div role="alert" className="pa-feedback pa-box mx-auto mb-2">
            <span>Connection problem</span>
            <button
              type="button"
              className="pa-btn"
              data-kind="small"
              onClick={() => (failure === "fatal" ? location.reload() : void call(failure.fn as () => Promise<never>, failure.then))}
            >
              Retry
            </button>
          </div>
        ) : null}

        <div className="pa-main" data-scroll={phase === "completed" || undefined}>
          {phase === "loading" ? <p className="pa-pixel pa-line animate-pulse" aria-busy="true">Loading</p> : null}

          {phase === "landing" && today ? (
            <section className="flex flex-col items-center gap-5" aria-labelledby="pa-title">
              <h1 id="pa-title" ref={headingRef} tabIndex={-1} className="pa-title outline-none">
                Phoenix
                <br />
                Ascent
              </h1>
              <p className="pa-sub">THE DAILY ASCENT</p>
              <p className="pa-line">
                {PROMPTS_PER_DAY} prompts · {ROUND_SECONDS} seconds each · nicher answers soar higher
              </p>
              <details className="pa-howto">
                <summary>
                  <span aria-hidden="true">▸</span> HOW TO PLAY
                </summary>
                <ul className="pa-box">
                  {TIERS.map((t) => (
                    <li key={t.id}>
                      <span style={{ color: TIER_COLORS[t.id] }}>{t.name}</span>
                      <span>+{t.points} pts · {altitudeFor(t.points)}m</span>
                    </li>
                  ))}
                </ul>
              </details>
              <button
                type="button"
                className="pa-btn"
                data-kind="big"
                disabled={busy}
                onClick={() => begin(today.hasDaily ? "daily" : "practice")}
              >
                ▲ {today.hasDaily ? (today.daily ? "Resume ascent" : "Begin ascent") : today.practice ? "Resume practice" : "Begin practice"} ▲
              </button>
              <div className="pa-footer">
                <span>
                  {today.hasDaily ? `ASCENT ${today.date}` : "NO DAILY TODAY"} · STREAK {today.stats?.streak ?? 0}
                </span>
                {today.hasDaily ? (
                  <button type="button" className="pa-btn" data-kind="small" disabled={busy} onClick={() => begin("practice")}>
                    {today.practice ? "Resume practice" : "Practice"}
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {phase === "answering" && current ? (
            <section key={current.idx} className="pa-card pa-box" aria-labelledby="pa-prompt">
              <p className="pa-kicker">
                PROMPT {roundNo} OF {PROMPTS_PER_DAY}
              </p>
              <h2 id="pa-prompt" className="pa-prompt">
                {current.text}
              </h2>
              <p className="pa-hint">▲ nicher answers soar higher ▲</p>
            </section>
          ) : null}

          {phase === "result" && last ? (
            <section className="pa-result" style={{ "--c": tierColor(last) } as CSSProperties}>
              {last.outcome === "accepted" && last.answer ? (
                <>
                  <h2>{tier(last.answer.tier).name}</h2>
                  <p className="pa-answer">“{last.answer.label}”</p>
                  <p className="pa-points">
                    +{last.score} PTS · rise {altitudeFor(last.score).toLocaleString("en")}m
                  </p>
                  <p className="pa-react">{REACTIONS[last.answer.tier]}</p>
                  <p className="pa-explain pa-box">{last.answer.explanation}</p>
                </>
              ) : (
                <>
                  <h2>{last.outcome === "skipped" ? "Skipped" : "Grounded"}</h2>
                  <p className="pa-answer">–</p>
                  <p className="pa-points">+0 PTS</p>
                  <p className="pa-react">{last.outcome === "skipped" ? "Saved your wings for the next one." : "The clock beat you to it."}</p>
                </>
              )}
            </section>
          ) : null}

          {phase === "completed" && run ? (
            <div className="pa-col">
              <Results run={run} stats={today?.stats ?? null} nextReset={resetAt ?? new Date(0)} />
              <button type="button" className="pa-btn" disabled={busy} onClick={() => begin("practice")}>
                Practice again ↻
              </button>
              <button type="button" className="pa-btn" data-kind="small" onClick={() => void loadToday()}>
                Home
              </button>
            </div>
          ) : null}
        </div>

        <div className="pa-dock">
          {phase === "answering" && current ? (
            <>
              {feedback?.kind === "none" ? (
                <p className="pa-feedback pa-box" role="status">Not on the list. Try another.</p>
              ) : null}
              {feedback?.kind === "suggest" ? (
                <div className="pa-feedback pa-box">
                  <span>
                    Did you mean <strong>{feedback.label}</strong>?
                  </span>
                  <button type="button" className="pa-btn" data-kind="pink" disabled={busy || remaining === 0} onClick={confirmSuggestion}>
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="pa-btn"
                    onClick={() => {
                      setFeedback(null);
                      requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                  >
                    Edit
                  </button>
                </div>
              ) : null}
              <form onSubmit={submit} className="pa-bar pa-box">
                <TimerRing left={remaining} fraction={fraction} />
                <input
                  id="pa-answer"
                  ref={inputRef}
                  className="pa-input"
                  aria-label="Your answer"
                  placeholder="type one answer…"
                  value={input}
                  maxLength={MAX_INPUT}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={remaining === 0 || feedback?.kind === "suggest"}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (feedback?.kind === "none") setFeedback(null);
                  }}
                />
                <button type="submit" className="pa-btn" data-kind="pink" disabled={busy || remaining === 0 || !input.trim() || feedback?.kind === "suggest"}>
                  Soar
                </button>
                <button type="button" className="pa-btn" data-kind="small" disabled={busy || remaining === 0} onClick={skip}>
                  Skip
                </button>
              </form>
              <div className="pa-time" aria-hidden="true">
                <span style={{ width: `${fraction * 100}%` }} />
              </div>
            </>
          ) : null}

          {phase === "result" ? (
            <button ref={continueRef} type="button" className="pa-btn" data-kind="big" onClick={next}>
              {finalRound ? "Summit ▲" : "Ascend ▲"}
            </button>
          ) : null}

        </div>
      </div>
    </div>
  );
}
