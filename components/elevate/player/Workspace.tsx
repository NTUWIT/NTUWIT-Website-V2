"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

import { extLanguage, srcdoc, type SandboxFile } from "@/lib/elevate/sandbox";

import { post } from "./post";

/**
 * Elevate's own VS Code-style workspace: file tree, tabs, real file names, a
 * run button. Bundled Monaco (see components/ide/editor.tsx for why not a CDN),
 * loaded only when a learner opens a sandbox. The IDE's editor is untouched.
 */
const Monaco = dynamic(async () => {
  const [{ default: MonacoReact, loader }, monaco] = await Promise.all([import("@monaco-editor/react"), import("monaco-editor")]);
  window.MonacoEnvironment = {
    getWorker(_id: string, label: string) {
      if (label === "typescript" || label === "javascript") {
        return new Worker(new URL("../../ide/monaco-ts.worker.ts", import.meta.url), { type: "module" });
      }
      if (label === "html" || label === "handlebars" || label === "razor") {
        return new Worker(new URL("./monaco-html.worker.ts", import.meta.url), { type: "module" });
      }
      if (label === "css" || label === "scss" || label === "less") {
        return new Worker(new URL("./monaco-css.worker.ts", import.meta.url), { type: "module" });
      }
      return new Worker(new URL("../../ide/monaco-editor.worker.ts", import.meta.url), { type: "module" });
    },
  };
  loader.config({ monaco });
  return MonacoReact;
}, { ssr: false, loading: () => <div className="h-full animate-pulse bg-[var(--el-surface-2)]" /> });

type Lang = "web" | "python" | "javascript" | "cpp" | "java";
type Log = { k: string; t: string };

export default function Workspace({ lang, files: initial, goals, breakIt }: { lang: Lang; files: SandboxFile[]; goals: string[]; breakIt: string[] }) {
  const [files, setFiles] = useState(initial);
  const [open, setOpen] = useState([initial[0]!.name]);
  const [active, setActive] = useState(initial[0]!.name);
  const [doc, setDoc] = useState<string | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [running, setRunning] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const file = files.find((f) => f.name === active)!;

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Only our own preview frame; its origin is opaque ("null"), so match the source window.
      if (e.source !== frame.current?.contentWindow || !e.data?.__el) return;
      setLogs((l) => [...l.slice(-199), { k: String(e.data.k), t: String(e.data.t) }]);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const run = async () => {
    setLogs([]);
    if (lang === "web") return setDoc(srcdoc(files));
    setRunning(true);
    const r = await post<{ stdout: string; stderr: string; compileError: string | null; timedOut: boolean }>("/api/elevate/exercise", { language: lang, source: files[0]!.code });
    setRunning(false);
    if (!r) return setLogs([{ k: "error", t: "The run did not go through. You may be running too often; wait a minute and try again." }]);
    setLogs([
      ...(r.compileError ? [{ k: "error", t: r.compileError }] : []),
      ...(r.stdout ? [{ k: "log", t: r.stdout }] : []),
      ...(r.stderr && !r.compileError ? [{ k: "error", t: r.stderr }] : []),
      ...(r.timedOut ? [{ k: "warn", t: "It ran out of time. Look for a loop that never ends." }] : []),
      ...(!r.stdout && !r.stderr && !r.compileError ? [{ k: "info", t: "It ran and printed nothing." }] : []),
    ]);
  };

  const tree = useMemo(() => [...files].sort((a, b) => a.name.localeCompare(b.name)), [files]);
  const openFile = (name: string) => { setOpen((o) => (o.includes(name) ? o : [...o, name])); setActive(name); };
  const close = (name: string) => {
    const rest = open.filter((n) => n !== name);
    if (!rest.length) return;
    setOpen(rest);
    if (active === name) setActive(rest[rest.length - 1]!);
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-[var(--el-hairline)] bg-[var(--el-surface)]">
        <div className="grid h-[26rem] grid-cols-[10rem_1fr] max-md:grid-cols-1">
          <nav aria-label="Files" className="border-r border-[var(--el-hairline)] p-2 text-sm max-md:hidden">
            <p className="el-caption px-2 py-1">Explorer</p>
            {tree.map((f) => (
              <button key={f.name} type="button" onClick={() => openFile(f.name)} aria-current={f.name === active} className={`el-mono block w-full truncate rounded px-2 py-1 text-left ${f.name === active ? "bg-[var(--el-surface-2)] text-[var(--el-ink)]" : "text-[var(--el-ink-2)] hover:text-[var(--el-ink)]"}`}>
                {f.name}
              </button>
            ))}
          </nav>
          <div className="flex min-w-0 flex-col">
            <div role="tablist" aria-label="Open files" className="flex items-center border-b border-[var(--el-hairline)] text-sm">
              {open.map((name) => (
                <div key={name} className={`flex items-center border-r border-[var(--el-hairline)] ${name === active ? "bg-[var(--el-surface-2)]" : ""}`}>
                  <button role="tab" type="button" aria-selected={name === active} onClick={() => setActive(name)} className="el-mono px-3 py-2 text-[var(--el-ink-2)] aria-selected:text-[var(--el-ink)]">{name}</button>
                  {open.length > 1 && <button type="button" aria-label={`Close ${name}`} onClick={() => close(name)} className="pr-2 text-[var(--el-ink-3)] hover:text-[var(--el-ink)]">×</button>}
                </div>
              ))}
              <button type="button" onClick={() => void run()} disabled={running} className="el-btn el-btn-sm ml-auto mr-2 my-1">{running ? "Running…" : "Run"}</button>
            </div>
            <div className="min-h-0 flex-1" data-llm="code" data-llm-label={file.name} data-llm-value={file.code}>
              <Monaco
                path={file.name}
                language={extLanguage(file.name)}
                value={file.code}
                theme="el-dark"
                beforeMount={(m) => m.editor.defineTheme("el-dark", { base: "vs-dark", inherit: true, rules: [], colors: { "editor.background": "#0a0a0a", "editor.lineHighlightBackground": "#121212" } })}
                onChange={(v) => setFiles((fs) => fs.map((f) => (f.name === active ? { ...f, code: v ?? "" } : f)))}
                options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2 }}
              />
            </div>
          </div>
        </div>
        {(doc !== null || logs.length > 0) && (
          <div className={`grid border-t border-[var(--el-hairline)] ${lang === "web" ? "md:grid-cols-2" : ""}`}>
            {lang === "web" && doc !== null && (
              <iframe ref={frame} title="Preview" sandbox="allow-scripts" srcDoc={doc} className="h-72 w-full bg-white" />
            )}
            <pre className="el-mono h-72 overflow-auto whitespace-pre-wrap p-3 text-sm" aria-live="polite" aria-label="Console">
              {logs.length === 0 ? <span className="text-[var(--el-ink-3)]">Console output appears here.</span> : logs.map((l, i) => (
                <div key={i} className={l.k === "error" ? "text-[#ff8a8a]" : l.k === "warn" ? "text-[#ffd28a]" : "text-[var(--el-ink-2)]"}>{l.t}</div>
              ))}
            </pre>
          </div>
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <p className="el-caption mb-2">Goals</p>
          <ul className="list-disc space-y-1 pl-5 text-[var(--el-ink-2)]">{goals.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
        {breakIt.length > 0 && (
          <div>
            <p className="el-caption mb-2">Now break it</p>
            <ul className="list-disc space-y-1 pl-5 text-[var(--el-ink-2)]">{breakIt.map((g) => <li key={g}>{g}</li>)}</ul>
          </div>
        )}
      </div>
    </div>
  );
}
