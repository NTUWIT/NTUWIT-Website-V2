"use client";

import { useEffect, useRef, useState } from "react";

import { LANGUAGE_LABELS, type Language } from "@/lib/languages";
import type { PublicItem } from "@/lib/elevate/mark";

import { Pills } from "@/components/elevate/ask/Pills";

import { CodeCopy } from "./Lab";
import { Markdown } from "./Markdown";
import { post } from "./post";

type Result = { correct: boolean; explanation: string; state: "open" | "done" | "gold"; tests?: { passed: number; total: number } };
type Starter = Partial<Record<Language, string>>;
/** The lesson page adds starter code to code items from the problem bank. */
export type ItemWithStarter = PublicItem & { starter?: Starter | null };

/** One check item. The key never reaches here; the server marks and returns the explanation. */
export function CheckItem({ item, slug, index, onState, onResult }: { item: ItemWithStarter; slug: string; index: number; onState?: (s: Result["state"]) => void; onResult?: (correct: boolean) => void }) {
  const [response, setResponse] = useState<unknown>(initial(item));
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  useEffect(() => { started.current = Date.now(); }, []);
  const locked = result?.correct === true;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(false);
    const r = await post<Result>("/api/elevate/attempt", { slug, itemId: item.id, response, hinted, ms: Date.now() - started.current });
    setBusy(false);
    if (!r) return setError(true); // includes the judge being down
    setResult(r);
    onState?.(r.state);
    onResult?.(r.correct);
  };
  const retry = () => { setResult(null); started.current = Date.now(); };

  return (
    <form onSubmit={submit} className="el-card space-y-4 p-5" data-active={result ? String(!result.correct) : undefined} data-llm="item">
      <Header index={index} prompt={item.prompt} />
      <fieldset disabled={locked || busy || !!result} className="space-y-2" data-llm="attempt">
        <legend className="sr-only">Your answer</legend>
        <Input item={item} value={response} onChange={setResponse} />
      </fieldset>
      {item.hint && hinted && !result && <p className="text-sm text-[var(--el-ink-2)]"><span className="text-[var(--el-ink-3)]">Hint: </span>{item.hint}</p>}
      {error && <p role="alert" className="text-sm text-[#ff8a8a]">That did not reach the server. Check your connection and press Check again.</p>}
      {result ? (
        <div role="status" className="space-y-3 border-t border-[var(--el-hairline)] pt-4">
          <p className={result.correct ? "text-[var(--el-pink)]" : "text-[var(--el-ink)]"}>{result.correct ? "Right." : "Not this time."}{result.tests && ` Passed ${result.tests.passed} of ${result.tests.total} tests.`}</p>
          <Markdown md={result.explanation} />
          {!result.correct && <button type="button" className="el-btn el-btn-sm" onClick={retry}>Try again</button>}
          <Pills scope="item" attempted />
        </div>
      ) : (
        <div className="flex items-center gap-5">
          <button className="el-btn el-btn-sm" disabled={busy || !answered(item, response)}>{busy ? "Checking…" : "Check"}</button>
          {item.hint && !hinted && <button type="button" className="el-link" onClick={() => setHinted(true)}>Show a hint</button>}
        </div>
      )}
    </form>
  );
}

const Header = ({ index, prompt }: { index: number; prompt: string }) => (
  <div className="flex gap-3">
    <span className="el-mono text-[var(--el-ink-3)]" data-llm-skip>{index + 1}</span>
    <div data-llm="prompt"><Markdown md={prompt} /></div>
  </div>
);

function initial(item: ItemWithStarter): unknown {
  switch (item.type) {
    case "code": {
      const language = (Object.keys(item.starter ?? {})[0] as Language | undefined) ?? "python";
      return { language, source: item.starter?.[language] ?? "" };
    }
    case "multi": return [];
    case "order": return item.items;
    case "match": return [];
    case "fill":
    case "predict": return "";
    default: return null;
  }
}

function answered(item: PublicItem, v: unknown): boolean {
  if (item.type === "code") return (v as { source: string }).source.trim().length > 0;
  if (item.type === "match") return Array.isArray(v) && v.length === item.left.length;
  if (Array.isArray(v)) return v.length > 0;
  return typeof v === "string" ? v.trim().length > 0 : v !== null;
}

function Input({ item, value, onChange }: { item: ItemWithStarter; value: unknown; onChange: (v: unknown) => void }) {
  const name = `item-${item.id}`;
  switch (item.type) {
    case "code": {
      // ponytail: a plain editor; the IDE's Monaco is a separate bundle we do not need for one function.
      const v = value as { language: Language; source: string };
      const langs = Object.keys(item.starter ?? { python: "" }) as Language[];
      return (
        <div className="space-y-2">
          <label className="flex items-center gap-3 text-sm text-[var(--el-ink-3)]">
            Language
            <select className="el-input" value={v.language} onChange={(e) => { const language = e.target.value as Language; onChange({ language, source: item.starter?.[language] ?? "" }); }}>
              {langs.map((l) => <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>)}
            </select>
          </label>
          <textarea aria-label="Your code" spellCheck={false} className="el-input el-mono w-full text-sm" rows={12} value={v.source}
            onChange={(e) => onChange({ ...v, source: e.target.value })} />
        </div>
      );
    }
    case "mcq":
      return item.options.map((o) => (
        <label key={o.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--el-hairline)] p-3 has-[:checked]:border-[var(--el-pink)]">
          <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-1 accent-[var(--el-pink)]" />
          <Markdown md={o.text} inline />
        </label>
      ));
    case "multi": {
      const set = new Set(value as string[]);
      return (
        <>
          <p className="text-sm text-[var(--el-ink-3)]">Pick all that apply.</p>
          {item.options.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--el-hairline)] p-3 has-[:checked]:border-[var(--el-pink)]">
              <input type="checkbox" checked={set.has(o.id)} onChange={(e) => { const s = new Set(set); if (e.target.checked) s.add(o.id); else s.delete(o.id); onChange([...s]); }} className="mt-1 accent-[var(--el-pink)]" />
              <Markdown md={o.text} inline />
            </label>
          ))}
        </>
      );
    }
    case "order": {
      const lines = value as string[];
      const move = (i: number, d: -1 | 1) => { const x = [...lines]; [x[i], x[i + d]] = [x[i + d]!, x[i]!]; onChange(x); };
      return (
        <ol className="space-y-2">
          {lines.map((l, i) => (
            <li key={l} className="flex items-center gap-2 rounded-lg border border-[var(--el-hairline)] p-2">
              <span className="el-mono w-6 text-center text-[var(--el-ink-3)]">{i + 1}</span>
              <code className="el-mono flex-1 whitespace-pre-wrap text-sm">{l}</code>
              <button type="button" className="el-pill px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move "${l}" up`}>↑</button>
              <button type="button" className="el-pill px-2" disabled={i === lines.length - 1} onClick={() => move(i, 1)} aria-label={`Move "${l}" down`}>↓</button>
            </li>
          ))}
        </ol>
      );
    }
    case "match": {
      const pairs = new Map(value as [string, string][]);
      return (
        <div className="space-y-2">
          {item.left.map((l) => (
            <label key={l} className="grid items-center gap-3 md:grid-cols-[1fr_1fr]">
              <span>{l}</span>
              <select className="el-input" value={pairs.get(l) ?? ""} onChange={(e) => { const m = new Map(pairs); if (e.target.value) m.set(l, e.target.value); else m.delete(l); onChange([...m]); }}>
                <option value="">Choose…</option>
                {item.right.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
          ))}
        </div>
      );
    }
    case "fill":
      return <input className="el-input w-full" value={value as string} onChange={(e) => onChange(e.target.value)} aria-label="Your answer" autoComplete="off" />;
    case "predict":
      return (
        <>
          <CodeCopy code={item.code} />
          <label className="block text-sm text-[var(--el-ink-3)]" htmlFor={`${name}-out`}>What does it print?</label>
          <textarea id={`${name}-out`} className="el-input el-mono w-full" rows={3} value={value as string} onChange={(e) => onChange(e.target.value)} />
        </>
      );
    case "spot":
      return (
        <div role="radiogroup" aria-label="Pick the line with the bug" className="el-mono overflow-x-auto rounded-lg bg-[var(--el-surface-2)] py-2 text-sm">
          {item.lines.map((l, i) => (
            <button key={l.id} type="button" role="radio" aria-checked={value === l.id} onClick={() => onChange(l.id)}
              className={`flex w-full gap-4 px-3 py-0.5 text-left ${value === l.id ? "bg-[var(--el-pink-wash)] outline outline-1 outline-[var(--el-pink)]" : "hover:bg-[var(--el-surface)]"}`}>
              <span className="w-6 text-right text-[var(--el-ink-3)]">{i + 1}</span>
              <span className="whitespace-pre">{l.code}</span>
            </button>
          ))}
        </div>
      );
    default:
      return null;
  }
}
