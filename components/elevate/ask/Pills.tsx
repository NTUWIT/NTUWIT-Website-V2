"use client";

import { createContext, useContext, useRef, useState } from "react";

import { assemble, deepLinks, pillsFor, toHtml, type Hook, type Pill } from "@/lib/elevate/prompts";

import { collect } from "./collect";
import { notesContext } from "./context";

export type AskContext = { course: string; node: string; learner: { className: string; when: string }; hooks: Hook[] };
const Ctx = createContext<AskContext | null>(null);
export const AskProvider = ({ value, children }: { value: AskContext; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;

type Scope = "lesson" | "item" | "sandbox";
const ROOT: Record<Scope, string> = { lesson: "main", item: "main", sandbox: "[data-llm-sandbox]" };

/**
 * A row of prompt pills. Each one copies a prompt built from what is on
 * screen. Renders nothing outside a lesson (no AskProvider).
 */
export function Pills({ scope, attempted }: { scope: Scope; attempted?: boolean }) {
  const ctx = useContext(Ctx);
  const here = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<{ pill: Pill; text: string; figure: HTMLElement | null } | null>(null);
  const [toast, setToast] = useState("");
  const [fallback, setFallback] = useState(false);
  if (!ctx) return null;

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2500); };

  const build = (pill: Pill) => {
    const me = here.current!;
    const root = me.closest(ROOT[scope]) ?? me.closest("main")!;
    const item = scope === "item" ? me.closest("[data-llm='item']") ?? undefined : undefined;
    const c = collect(root, { item });
    const text = assemble({ pill, learner: ctx.learner, course: ctx.course, node: ctx.node, ...c, notes: pill.id === "cheat" ? notesContext.md : undefined });
    const figure = (item ?? root).querySelector("figure[data-llm]") as HTMLElement | null;
    return { pill, text, figure };
  };

  const copy = async (pill: Pill) => {
    const m = build(pill);
    setMade(m);
    setFallback(false);
    void fetch("/api/elevate/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "signal", kind: "pill", ref: pill.id, value: scope }) }).catch(() => null);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([m.text], { type: "text/plain" }), "text/html": new Blob([toHtml(m.text)], { type: "text/html" }) })]);
      flash("Prompt copied. Paste it into your AI chat.");
    } catch {
      setFallback(true);
    }
  };

  const copyImage = async () => {
    if (!made?.figure) return;
    try {
      const blob = await png(made.figure);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash("Image copied.");
    } catch { flash("The image could not be copied. Try Download bundle."); }
  };

  const bundle = async () => {
    if (!made) return;
    const { zipSync, strToU8 } = await import("fflate");
    const files: Record<string, Uint8Array> = { "prompt.md": strToU8(made.text) };
    if (made.figure) { const b = await png(made.figure).catch(() => null); if (b) files["image-1.png"] = new Uint8Array(await b.arrayBuffer()); }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([zipSync(files) as BlobPart], { type: "application/zip" }));
    a.download = "elevate-prompt.zip";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const links = made ? deepLinks(made.text) : null;

  return (
    <div ref={here} data-llm-skip className="space-y-3">
      {/* mousedown is prevented so a selection in the lesson survives the click */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ask an AI">
        {pillsFor(ctx.hooks, { attempted }).map((p) => (
          <button key={p.id} type="button" className="el-pill" aria-pressed={made?.pill.id === p.id} onMouseDown={(e) => e.preventDefault()} onClick={() => void copy(p)}>{p.label}</button>
        ))}
      </div>
      {made && (
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <button type="button" className="el-link" onClick={() => void copy(made.pill)}>Copy prompt</button>
          {made.figure && <button type="button" className="el-link" onClick={() => void copyImage()}>Copy image</button>}
          <button type="button" className="el-link" onClick={() => void bundle()}>Download bundle</button>
          {links && <a className="el-link" href={links.chatgpt} target="_blank" rel="noopener noreferrer">Open in ChatGPT (may send right away)</a>}
          {links && <a className="el-link" href={links.claude}>Open in Claude</a>}
        </div>
      )}
      {fallback && made && (
        <label className="block space-y-1">
          <span className="text-sm text-[var(--el-ink-3)]">Copy this prompt</span>
          <textarea readOnly className="el-input el-mono w-full text-xs" rows={8} value={made.text} onFocus={(e) => e.currentTarget.select()} autoFocus />
        </label>
      )}
      <p role="status" aria-live="polite" className="text-sm text-[var(--el-pink)]">{toast}</p>
    </div>
  );
}

/** Renders a figure to PNG: computed styles inlined into an SVG foreignObject, drawn to a canvas. */
async function png(el: HTMLElement): Promise<Blob> {
  const { width, height } = el.getBoundingClientRect();
  const clone = el.cloneNode(true) as HTMLElement;
  const inline = (src: Element, dst: Element) => {
    const cs = getComputedStyle(src);
    const style = (dst as HTMLElement).style;
    for (const p of Array.from(cs)) style.setProperty(p, cs.getPropertyValue(p));
    Array.from(src.children).forEach((c, i) => dst.children[i] && inline(c, dst.children[i]!));
  };
  inline(el, clone);
  const xml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const g = canvas.getContext("2d")!;
  g.scale(2, 2);
  g.fillStyle = getComputedStyle(document.body).backgroundColor || "#000";
  g.fillRect(0, 0, width, height);
  g.drawImage(img, 0, 0);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("toBlob"))), "image/png"));
}
