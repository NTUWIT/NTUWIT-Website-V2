"use client";

import Link from "next/link";
import { useState } from "react";

import { LazyNotepad } from "./LazyNotepad";

type Item = { id: string; title: string; updatedAt: string; lesson: string | null };

/** Free notes plus links to lesson notes. A new note is created on its first keystroke. */
export function NotesBrowser({ notes: initial, open: first }: { notes: Item[]; open: string | null }) {
  const [notes, setNotes] = useState(initial);
  const [open, setOpen] = useState<string | null>(first);
  // The editor is keyed by what was picked, so a new note's first save does not remount it.
  const [picked, setPicked] = useState<string>(first ?? "new-0");
  const [confirm, setConfirm] = useState(false);
  const current = notes.find((n) => n.id === open);

  const pick = (id: string | null) => { setOpen(id); setConfirm(false); setPicked(id ?? `new-${Date.now()}`); window.history.replaceState(null, "", id ? `?id=${id}` : "?"); };
  const remove = async () => {
    if (!open) return;
    const res = await fetch("/api/elevate/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id: open }) });
    if (res.ok) { setNotes((ns) => ns.filter((n) => n.id !== open)); pick(null); }
  };

  return (
    <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
      <nav aria-label="Your notes" className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="el-h2">Notes</h1>
          <button type="button" className="el-btn el-btn-sm" onClick={() => pick(null)}>New note</button>
        </div>
        <ul className="space-y-1 text-sm">
          {notes.map((n) => (
            <li key={n.id}>
              <button type="button" aria-current={n.id === open} onClick={() => pick(n.id)} className={`block w-full truncate rounded px-2 py-1 text-left ${n.id === open ? "bg-[var(--el-surface-2)] text-[var(--el-ink)]" : "text-[var(--el-ink-2)] hover:text-[var(--el-ink)]"}`}>
                {n.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <section className="min-w-0 space-y-3">
        {current && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            {current.lesson ? <Link href={current.lesson} className="el-link">Open the lesson <span className="el-arrow" aria-hidden>→</span></Link> : <span />}
            {confirm
              ? <span className="flex gap-4"><button type="button" className="el-link text-[#ff8a8a]" onClick={() => void remove()}>Delete for good</button><button type="button" className="el-link" onClick={() => setConfirm(false)}>Keep it</button></span>
              : <button type="button" className="el-link" onClick={() => setConfirm(true)}>Delete</button>}
          </div>
        )}
        <LazyNotepad
          key={picked}
          noteId={picked.startsWith("new-") ? undefined : picked}
          onSaved={(n) => {
            setNotes((ns) => [{ id: n.id, title: n.title || "Untitled", updatedAt: n.updatedAt, lesson: ns.find((x) => x.id === n.id)?.lesson ?? null }, ...ns.filter((x) => x.id !== n.id)]);
            if (!open) { setOpen(n.id); window.history.replaceState(null, "", `?id=${n.id}`); }
          }}
        />
      </section>
    </div>
  );
}
