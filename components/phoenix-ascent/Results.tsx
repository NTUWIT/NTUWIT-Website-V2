"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { altitudeFor, PROMPTS_PER_DAY, realmFor, REALMS, tier, TIERS, type TierId } from "@/lib/phoenix-ascent/scoring";
import type { AnswerEntry, Distribution, RoundView, RunView, Stats } from "@/lib/phoenix-ascent/types";

import { TIER_COLORS } from "./AltitudeScene";
import { Sprite } from "./Sprite";
import type { SpriteId } from "./sprites";

const ZERO_SYMBOL = "▫️";
const fmt = (n: number) => n.toLocaleString("en");

/** Name, date, altitude, seven tier symbols, link. Never answers or identity. */
export function shareText(run: RunView, url: string): string {
  const symbols = Array.from({ length: PROMPTS_PER_DAY }, (_, i) => {
    const t = run.rounds[i]?.answer?.tier;
    return t && run.rounds[i]?.outcome === "accepted" ? tier(t).symbol : ZERO_SYMBOL;
  }).join("");
  const label = run.mode === "practice" ? "Phoenix Ascent practice" : `Phoenix Ascent ${run.date}`;
  return `${label}\n${fmt(altitudeFor(run.total))} m · ${run.total} pts\n${symbols}\n${url}`;
}

function useCountdown(target: Date) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const mins = Math.max(0, Math.ceil((target.getTime() - now) / 60_000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function ShareButtons({ run }: { run: RunView }) {
  const [fallback, setFallback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const text = () => shareText(run, `${location.origin}/phoenix-ascent`);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
    } catch {
      setFallback(text());
    }
  }

  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ text: text() });
    } catch (error) {
      // A dismissed share sheet is the player's choice, not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  return (
    <div className="pa-stack">
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <button type="button" className="pa-btn" data-kind="pink" onClick={copy}>
          {copied ? "Copied" : "Copy result"}
        </button>
        <button type="button" className="pa-btn" onClick={share}>Share…</button>
      </div>
      {fallback ? (
        <textarea readOnly aria-label="Share text" className="pa-input w-full min-h-28 py-2" value={fallback} ref={(el) => el?.select()} />
      ) : null}
    </div>
  );
}

function AnswerExplorer({ runId, promptId }: { runId: string; promptId: string }) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<TierId | null>(null);
  const [items, setItems] = useState<AnswerEntry[]>([]);
  const [counts, setCounts] = useState<Partial<Record<TierId, number>>>({});
  const [next, setNext] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  // Filters reload from their handlers, not from an effect, so each change is one fetch.
  async function fetchPage(cursor: number, filter: { tier: TierId | null; query: string }) {
    const params = new URLSearchParams({ run: runId, prompt: promptId, cursor: String(cursor) });
    if (filter.tier) params.set("tier", filter.tier);
    if (filter.query) params.set("q", filter.query);
    const data = await (await fetch(`/api/phoenix-ascent/answers?${params}`)).json();
    if (!data.ok) throw new Error(data.error);
    return data as { answers: AnswerEntry[]; counts: Partial<Record<TierId, number>>; next: number | null };
  }

  function load(cursor: number, filter = { tier: tierFilter, query }) {
    setStatus("loading");
    fetchPage(cursor, filter).then(
      (data) => {
        setItems((prev) => (cursor ? [...prev, ...data.answers] : data.answers));
        setCounts(data.counts);
        setNext(data.next);
        setStatus("ready");
      },
      () => setStatus("error"),
    );
  }

  function reload(filter: { tier: TierId | null; query: string }) {
    setTierFilter(filter.tier);
    setQuery(filter.query);
    load(0, filter);
  }

  useEffect(() => {
    fetchPage(0, { tier: null, query: "" }).then(
      (data) => {
        setItems(data.answers);
        setCounts(data.counts);
        setNext(data.next);
        setStatus("ready");
      },
      () => setStatus("error"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first page on mount; filters reload from handlers
  }, []);

  const all = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="space-y-3">
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          reload({ tier: tierFilter, query: q.trim() });
        }}
      >
        <input className="pa-input" aria-label="Search answers" value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} />
        <button type="submit" className="pa-btn" data-kind="small">Search</button>
      </form>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by tier">
        <button type="button" className="pa-chip" aria-pressed={tierFilter === null} onClick={() => reload({ tier: null, query })}>
          All {all}
        </button>
        {TIERS.map((t) => (
          <button key={t.id} type="button" className="pa-chip" aria-pressed={tierFilter === t.id} onClick={() => reload({ tier: t.id, query })}>
            {t.name} {counts[t.id] ?? 0}
          </button>
        ))}
      </div>
      {status === "error" ? (
        <button type="button" className="pa-btn" data-kind="small" onClick={() => reload({ tier: tierFilter, query })}>Retry</button>
      ) : null}
      <ul className="divide-y divide-[#3a4682]">
        {items.map((a) => (
          <li key={a.label} className="py-2">
            <span className="font-semibold">{a.label}</span>{" "}
            <span className="text-xs" style={{ color: TIER_COLORS[a.tier] }}>{tier(a.tier).name}</span>
            <p className="text-xs text-[#9aa3d6]">{a.explanation}</p>
          </li>
        ))}
      </ul>
      {next !== null ? (
        <button type="button" className="pa-btn" data-kind="small" disabled={status === "loading"} onClick={() => load(next)}>
          Load more
        </button>
      ) : null}
    </div>
  );
}

function ReportMissing({ runId, promptId }: { runId: string; promptId: string }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");

  async function send(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/phoenix-ascent/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId, promptId, text }),
      });
      setState((await res.json()).ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") return <p role="status" className="text-sm">Reported</p>;
  return (
    <form className="flex flex-wrap gap-2" onSubmit={send}>
      <input className="pa-input" aria-label="Report a missing answer" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} required />
      <button type="submit" className="pa-btn" data-kind="small">Report</button>
      {state === "error" ? <span role="status" className="self-center text-sm">Couldn&apos;t send</span> : null}
    </form>
  );
}

function RoundReview({ runId, round }: { runId: string; round: RoundView }) {
  const [open, setOpen] = useState(false);
  const accepted = round.outcome === "accepted" && round.answer;
  return (
    <details className="pa-round" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>
        <span>{round.idx + 1}</span>
        <span className="min-w-0">
          <span className="pa-pixel block truncate text-[10px] text-[#9aa3d6]">{round.text}</span>
          <span className="block truncate">{accepted ? round.answer!.label : round.outcome === "skipped" ? "skipped" : "grounded"}</span>
        </span>
        <span className="pa-pixel text-[11px]" style={{ color: accepted ? TIER_COLORS[round.answer!.tier] : "#9aa3d6" }}>
          +{round.score}
        </span>
        <span aria-hidden="true">+</span>
      </summary>
      {open ? (
        <div className="pa-stack pb-4 text-sm">
          {round.raw ? <p className="text-[#9aa3d6]">You typed: {round.raw}</p> : null}
          {round.answer ? <p>{round.answer.explanation}</p> : null}
          <AnswerExplorer runId={runId} promptId={round.promptId} />
          <ReportMissing runId={runId} promptId={round.promptId} />
        </div>
      ) : null}
    </details>
  );
}

const REALM_LINES: Record<string, string> = {
  courtyard: "Still in the courtyard. Plenty of sky left.",
  canopy: "Above the treetops.",
  "cloud-gardens": "Walking on clouds.",
  "storm-peaks": "Riding the storm.",
  "dawn-sanctuary": "Bathed in first light.",
  "phoenix-summit": "A perfect ascent. Legendary.",
};

/** A smoothed curve of every player's first total, with this run marked. */
function Curve({ run }: { run: RunView }) {
  const [d, setD] = useState<Distribution | null>(null);
  useEffect(() => {
    fetch(`/api/phoenix-ascent/distribution?run=${run.id}`)
      .then((res) => res.json())
      .then((data) => data.ok && setD(data.distribution), () => {});
  }, [run.id]);
  if (!d) return null;

  const W = 280;
  const H = 90;
  const MAX = PROMPTS_PER_DAY * 100;
  // Gaussian kernel density, bandwidth by Silverman's rule with a floor so a
  // tight crowd still reads as a hill.
  const mean = d.totals.reduce((a, [t, c]) => a + t * c, 0) / d.players;
  const sd = Math.sqrt(d.totals.reduce((a, [t, c]) => a + c * (t - mean) ** 2, 0) / d.players);
  const h = Math.max(25, 1.06 * sd * d.players ** -0.2);
  const density = (x: number) => d.totals.reduce((a, [t, c]) => a + c * Math.exp(-(((x - t) / h) ** 2) / 2), 0);
  const xs = Array.from({ length: MAX / 10 + 1 }, (_, i) => i * 10);
  const peak = Math.max(...xs.map(density));
  const px = (x: number) => 6 + (x / MAX) * (W - 12);
  const py = (x: number) => H - 14 - (density(x) / peak) * (H - 24);
  const line = xs.map((x, i) => `${i ? "L" : "M"}${px(x).toFixed(1)},${py(x).toFixed(1)}`).join("");

  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden="true">
        <path d={`${line}L${px(MAX)},${H - 14}L${px(0)},${H - 14}Z`} fill="#6ee7ff22" />
        <path d={line} fill="none" stroke="#6ee7ff" strokeWidth="2" />
        <line x1={px(0)} x2={px(MAX)} y1={H - 14} y2={H - 14} stroke="#3a4682" />
        {xs.filter((x) => x % 100 === 0).map((x) => (
          <text key={x} x={px(x)} y={H - 2} fontSize="7" textAnchor="middle" fill="#9aa3d6">{x}</text>
        ))}
        <line x1={px(run.total)} x2={px(run.total)} y1={py(run.total)} y2={H - 14} stroke="#ff5c8a" strokeDasharray="2 2" />
        <circle cx={px(run.total)} cy={py(run.total)} r="4" fill="#ff5c8a" />
        <text x={px(run.total)} y={py(run.total) - 8} fontSize="8" textAnchor="middle" fill="#ff5c8a" fontWeight="700">YOU</text>
      </svg>
      <figcaption className="pa-pixel mt-2 text-[10px] text-[#6ee7ff]">
        Better than {Math.round(d.beaten * 100)}% of {d.players} players&apos; first runs
      </figcaption>
    </figure>
  );
}

/** Cumulative altitude after each round, drawn upward. */
function FlightLog({ run }: { run: RunView }) {
  const W = 280;
  const H = 110;
  const pts = Array.from({ length: PROMPTS_PER_DAY + 1 }, (_, i) => run.rounds.slice(0, i).reduce((t, r) => t + r.score, 0));
  const xy = pts.map((p, i) => [12 + (i / PROMPTS_PER_DAY) * (W - 24), H - 10 - (p / (PROMPTS_PER_DAY * 100)) * (H - 20)] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden="true">
      <line x1="12" x2={W - 12} y1={H - 10} y2={H - 10} stroke="#3a4682" strokeWidth="2" />
      <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="#6ee7ff" strokeWidth="2" />
      {xy.slice(1).map(([x, y], i) => (
        <rect key={i} x={x - 4} y={y - 4} width="8" height="8" fill={run.rounds[i]?.answer && run.rounds[i]?.outcome === "accepted" ? TIER_COLORS[run.rounds[i]!.answer!.tier] : "#5b6390"} />
      ))}
    </svg>
  );
}

export function Results({ run, stats, nextReset }: { run: RunView; stats: Stats | null; nextReset: Date }) {
  const altitude = altitudeFor(run.total);
  const realm = realmFor(altitude);
  const countdown = useCountdown(nextReset);
  const bars = Array.from({ length: PROMPTS_PER_DAY }, (_, i) => run.rounds[i]);

  return (
    <>
      <section className="pa-box text-center" aria-labelledby="pa-results">
        <p className="pa-kicker">
          ▲ {run.mode === "practice" ? "Practice" : `Ascent ${run.date}`} {run.status === "expired" ? "expired" : "complete"}
        </p>
        <h2 id="pa-results" tabIndex={-1} className="pa-score my-3 outline-none">
          {run.total}
          <small>/{PROMPTS_PER_DAY * 100}</small>
        </h2>
        <div className="flex items-center justify-center gap-3">
          <Sprite id={`badge-${realm.id}` as SpriteId} scale={1} label={realm.name} />
          <p className="pa-pixel text-sm text-[#6ee7ff]">
            {fmt(altitude)}m · {realm.name}
          </p>
        </div>
        <Curve run={run} />
      </section>

      <section className="pa-box">
        <h3>Flight log · higher = rarer</h3>
        <FlightLog run={run} />
        <table className="sr-only">
          <caption>Points per round</caption>
          <thead>
            <tr><th scope="col">Round</th><th scope="col">Tier</th><th scope="col">Points</th></tr>
          </thead>
          <tbody>
            {bars.map((r, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{r?.answer && r.outcome === "accepted" ? tier(r.answer.tier).name : "None"}</td>
                <td>{r?.score ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pa-box">
        <h3>The realms</h3>
        <ol className="pa-realms">
          {[...REALMS].reverse().map((r) => (
            <li key={r.id} data-you={r.id === realm.id || undefined}>
              <b>{fmt(r.from)}m</b>
              <span>
                <span className="pa-pixel text-[11px]">{r.name}</span> · {REALM_LINES[r.id]}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <ShareButtons run={run} />

      {stats && run.mode === "daily" ? (
        <dl className="pa-box grid grid-cols-4 gap-2 p-4 text-center">
          {[
            ["Played", stats.played],
            ["Streak", stats.streak],
            ["Best", stats.best],
            ["Average", stats.average],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="pa-pixel text-[9px] text-[#9aa3d6]">{label}</dt>
              <dd className="pa-pixel text-lg text-[#6ee7ff]">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {run.mode === "daily" ? <p className="pa-pixel text-center text-[11px]">Next ascent in {countdown}</p> : null}

      {run.learnMore ? (
        <section className="pa-box pa-stack text-sm">
          <h3>One thing to learn today</h3>
          <p>{run.learnMore}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/ide" className="pa-btn" data-kind="small">WIT IDE</Link>
            <Link href="/coding-nights" className="pa-btn" data-kind="small">Coding Nights</Link>
          </div>
        </section>
      ) : null}

      <section className="pa-box">
        <h3>The flock · tap a round for every answer</h3>
        {run.rounds.map((r) => (
          <RoundReview key={r.idx} runId={run.id} round={r} />
        ))}
      </section>
    </>
  );
}
