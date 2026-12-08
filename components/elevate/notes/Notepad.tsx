"use client";

import "@blocknote/ariakit/style.css";

import { BlockNoteView } from "@blocknote/ariakit";
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from "@blocknote/core";
import { getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote, type DefaultReactSuggestionItem } from "@blocknote/react";
import { useEffect, useRef, useState } from "react";

import { notesContext } from "@/components/elevate/ask/context";
import { current } from "@/lib/elevate/video/youtube";

import { schema, type NoteEditor } from "./blocks";

export type Note = { id: string; slug: string | null; nodeId: string | null; title: string; doc: unknown[]; updatedAt: string };
type Props = {
  /** A node note: one per node, created on the first keystroke. */
  slug?: string;
  nodeId?: string;
  /** An existing note by id (the notes page). Neither: a new free note. */
  noteId?: string;
  /** The lesson this note sits beside, for "From the lesson" blocks. */
  lesson?: { title: string; href: string };
  onSaved?: (n: Note) => void;
};
// The spec's set: headings 1–3, lists, to-dos, code, quotes, dividers. No toggles or emoji.
const DROP = /^(toggle_|heading_[4-6]$|emoji$)/;
type Status = "idle" | "saving" | "saved" | "stale" | "error";

/** Loaded lazily: nothing here is downloaded until the notes rail opens. */
export default function Notepad(props: Props) {
  const [loaded, setLoaded] = useState<{ note: Note | null } | "error" | null>(props.noteId || props.nodeId ? null : { note: null });
  useEffect(() => {
    if (!props.noteId && !props.nodeId) return;
    const q = props.noteId ? `id=${props.noteId}` : `slug=${encodeURIComponent(props.slug ?? "")}&nodeId=${encodeURIComponent(props.nodeId!)}`;
    fetch(`/api/elevate/notes?${q}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((r: { note: Note | null }) => setLoaded({ note: r.note })).catch(() => setLoaded("error"));
  }, [props.noteId, props.slug, props.nodeId]);

  if (loaded === "error") return <p role="alert" className="text-sm text-[#ff8a8a]">Your note did not load. Refresh to try again.</p>;
  if (!loaded) return <div className="h-40 animate-pulse rounded-xl bg-[var(--el-surface-2)]" />;
  return <Editor key={loaded.note?.id ?? "new"} {...props} initial={loaded.note} />;
}

function Editor({ slug, nodeId, lesson, onSaved, initial }: Props & { initial: Note | null }) {
  const editor = useCreateBlockNote({ schema, initialContent: initial?.doc?.length ? (initial.doc as NoteEditor["document"]) : undefined });
  const meta = useRef<{ id?: string; base: string | null }>({ id: initial?.id, base: initial?.updatedAt ?? null });
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);
  const dirty = useRef(false);
  const lastPick = useRef("");

  // The last text the learner selected in the lesson, for "From the lesson".
  useEffect(() => {
    const on = () => {
      const sel = window.getSelection();
      const node = sel?.anchorNode;
      const el = node && (node.nodeType === 1 ? (node as Element) : node.parentElement);
      if (sel && !sel.isCollapsed && el?.closest("[data-llm]") && !el.closest(".bn-container")) lastPick.current = sel.toString().trim();
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  const title = () => {
    if (lesson) return lesson.title;
    const first = editor.document.find((b) => Array.isArray(b.content) && b.content.length);
    return (first && Array.isArray(first.content) ? first.content.map((c) => ("text" in c ? c.text : "")).join("") : "").slice(0, 120) || "Untitled";
  };

  const save = async (): Promise<void> => {
    if (inFlight.current) { await inFlight.current; if (!dirty.current) return; }
    dirty.current = false;
    setStatus("saving");
    const run = (async () => {
      try {
        const res = await fetch("/api/elevate/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save", id: meta.current.id, slug, nodeId, title: title(), doc: editor.document, base: meta.current.base }),
        });
        const r = await res.json().catch(() => null);
        if (r?.error === "STALE") return setStatus("stale");
        if (!res.ok || !r?.note) return setStatus("error");
        meta.current = { id: r.note.id, base: r.note.updatedAt };
        setStatus("saved");
        onSaved?.(r.note);
      } catch { setStatus("error"); }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
  };

  const publish = () => { notesContext.title = title(); notesContext.md = editor.blocksToMarkdownLossy(editor.document); };
  useEffect(() => {
    publish();
    return () => { clearTimeout(timer.current); notesContext.md = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = () => {
    if (status === "stale") return;
    dirty.current = true;
    publish();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 800);
  };

  const download = () => {
    const md = editor.blocksToMarkdownLossy(editor.document);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`# ${title()}\n\n${md}`], { type: "text/markdown" }));
    a.download = `${title().replace(/[^\w-]+/g, "-").toLowerCase() || "note"}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const [copied, setCopied] = useState(false);
  const copyContext = async () => {
    const md = editor.blocksToMarkdownLossy(editor.document);
    await navigator.clipboard.writeText(`Here are my notes on "${title()}". Use them as context for what I ask next.\n\n${md}`).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const extra = (): DefaultReactSuggestionItem[] => [
    ...(lesson ? [{
      title: "From the lesson", subtext: "Quote what you selected", group: "Elevate", aliases: ["quote", "excerpt"],
      onItemClick: () => { insertOrUpdateBlockForSlashMenu(editor, { type: "lessonQuote", props: { href: lesson.href, title: lesson.title }, content: lastPick.current }); },
    }] : []),
    ...(current ? [{
      title: "Timestamp", subtext: "This moment in the video", group: "Elevate", aliases: ["time", "video"],
      onItemClick: () => { const p = current!; insertOrUpdateBlockForSlashMenu(editor, { type: "timestamp", props: { videoId: p.videoId, seconds: Math.floor(p.time()), label: p.title } }); },
    }] : []),
    { title: "Question for later", subtext: "Collected on your dashboard", group: "Elevate", aliases: ["question", "ask", "later"], onItemClick: () => { insertOrUpdateBlockForSlashMenu(editor, { type: "question" }); } },
    { title: "Callout", subtext: "Tip, watch out or idea", group: "Elevate", aliases: ["tip", "warning", "note"], onItemClick: () => { insertOrUpdateBlockForSlashMenu(editor, { type: "callout" }); } },
  ];

  return (
    <div className="space-y-3">
      <div className="el-notes rounded-xl border border-[var(--el-hairline)] bg-[var(--el-surface)] py-3">
        <BlockNoteView editor={editor} theme="dark" slashMenu={false} onChange={onChange}>
          <SuggestionMenuController triggerCharacter="/" getItems={async (q) => filterSuggestionItems([...getDefaultReactSlashMenuItems(editor).filter((i) => !DROP.test((i as { key?: string }).key ?? "")), ...extra()], q)} />
        </BlockNoteView>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span role="status" className={status === "stale" || status === "error" ? "text-[#ff8a8a]" : "text-[var(--el-ink-3)]"}>
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "stale" ? "This note changed in another tab. Reload to see the newer version." : status === "error" ? "Not saved. Check your connection." : ""}
        </span>
        <span className="ml-auto flex gap-4">
          {status === "error" && <button type="button" className="el-link" onClick={() => void save()}>Retry</button>}
          <button type="button" className="el-link" onClick={download}>Export Markdown</button>
          <button type="button" className="el-link" onClick={copyContext}>{copied ? "Copied" : "Copy as prompt context"}</button>
        </span>
      </div>
    </div>
  );
}
