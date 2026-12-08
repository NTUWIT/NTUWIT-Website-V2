"use client";

import { CARDS } from "@/lib/elevate/cards";
import type { CardId } from "@/lib/elevate/classes";

export function ArrangeBar({ arranging, onArrange, onDone, onReset, tray, onAdd }: {
  arranging: boolean;
  onArrange: () => void;
  onDone: () => void;
  onReset: () => void;
  tray: CardId[];
  onAdd: (id: CardId) => void;
}) {
  if (!arranging) {
    return (
      <div className="flex justify-end">
        <button type="button" className="el-pill" onClick={onArrange}>Arrange</button>
      </div>
    );
  }
  return (
    <div className="el-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="el-card-title">Arrange your dashboard</p>
        <div className="flex items-center gap-4">
          <button type="button" className="el-link" onClick={onReset}>Reset to my class layout</button>
          <button type="button" className="el-btn el-btn-sm" onClick={onDone}>Done</button>
        </div>
      </div>
      {tray.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Cards you can add">
          <span className="el-caption mr-1">Add</span>
          {tray.map((id) => <button key={id} type="button" className="el-pill" onClick={() => onAdd(id)}>+ {CARDS[id].title}</button>)}
        </div>
      )}
    </div>
  );
}

/** The no-mouse way to arrange: every action the drag layer offers, as buttons. */
export function CardMenu({ title, onMove, onResize, onRemove }: { title: string; onMove: (d: -1 | 1) => void; onResize: (d: -1 | 1) => void; onRemove: () => void }) {
  const actions: [string, () => void][] = [
    ["Move up", () => onMove(-1)],
    ["Move down", () => onMove(1)],
    ["Smaller", () => onResize(-1)],
    ["Larger", () => onResize(1)],
    ["Remove", onRemove],
  ];
  return (
    <details className="relative">
      <summary className="el-pill cursor-pointer list-none px-2 py-0.5 text-xs" aria-label={`${title} options`}>•••</summary>
      <ul className="absolute right-0 z-20 mt-1 w-36 rounded-lg border border-[var(--el-hairline)] bg-[var(--el-surface-2)] p-1 text-sm shadow-lg">
        {actions.map(([label, fn]) => (
          <li key={label}>
            <button type="button" onClick={fn} className="w-full rounded px-2 py-1.5 text-left text-[var(--el-ink-2)] hover:bg-[var(--el-surface)] hover:text-[var(--el-ink)] focus-visible:text-[var(--el-ink)]">{label}</button>
          </li>
        ))}
      </ul>
    </details>
  );
}
