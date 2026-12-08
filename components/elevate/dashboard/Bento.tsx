"use client";

import "react-grid-layout/css/styles.css";

import { useState } from "react";
import { Responsive, useContainerWidth, type Layout } from "react-grid-layout";

import { BREAKPOINTS, CARDS, clampLayout, COLS, type Breakpoint } from "@/lib/elevate/cards";
import type { CardId, ClassId, LayoutItem } from "@/lib/elevate/classes";

import { post } from "@/components/elevate/player/post";

import { ArrangeBar, CardMenu } from "./ArrangeBar";

type Layouts = Record<Breakpoint, LayoutItem[]>;

/**
 * View mode: nothing moves. Arrange mode: drag by the handle, resize, add from
 * the tray, or use each card's menu without a mouse. Saved on Done only.
 */
export function Bento({ cls, initial, presets, cards }: { cls: ClassId; initial: Layouts; presets: Layouts; cards: Record<CardId, React.ReactNode> }) {
  const { width, containerRef, mounted } = useContainerWidth({ measureBeforeMount: true });
  const [layouts, setLayouts] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [bp, setBp] = useState<Breakpoint>("lg");
  const [arranging, setArranging] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const current = layouts[bp];
  const placed = new Set(current.map((l) => l.i));

  const update = (next: LayoutItem[]) => setLayouts((ls) => ({ ...ls, [bp]: clampLayout(next, COLS[bp]) }));

  const done = async () => {
    const changed = (Object.keys(layouts) as Breakpoint[]).filter((b) => JSON.stringify(layouts[b]) !== JSON.stringify(saved[b]));
    setArranging(false);
    if (!changed.length) return;
    const r = await post("/api/elevate/layout", { action: "save", class: cls, layouts: Object.fromEntries(changed.map((b) => [b, layouts[b]])) });
    if (r) { setSaved(layouts); setStatus("Layout saved"); } else setStatus("Your layout did not save. Press Arrange, then Done, to try again.");
  };
  const reset = async () => {
    setLayouts(presets);
    const r = await post("/api/elevate/layout", { action: "reset", class: cls });
    if (r) { setSaved(presets); setStatus("Back to your class layout"); }
  };

  // Keyboard and touch: move swaps with the neighbour in reading order.
  const move = (id: CardId, d: -1 | 1) => {
    const order = [...current].sort((a, b) => a.y - b.y || a.x - b.x);
    const k = order.findIndex((l) => l.i === id);
    const other = order[k + d];
    if (!other) return;
    const me = order[k]!;
    update(current.map((l) => (l.i === id ? { ...l, x: other.x, y: other.y } : l.i === other.i ? { ...l, x: me.x, y: me.y } : l)));
  };
  const resize = (id: CardId, d: -1 | 1) => update(current.map((l) => (l.i === id ? { ...l, w: l.w + d * (COLS[bp] > 4 ? 2 : 0), h: l.h + d } : l)));
  const remove = (id: CardId) => update(current.filter((l) => l.i !== id));
  const add = (id: CardId) => {
    const bottom = Math.max(0, ...current.map((l) => l.y + l.h));
    const [w, h] = CARDS[id].size;
    update([...current, { i: id, x: 0, y: bottom, w: Math.round((w * COLS[bp]) / 12), h }]);
  };

  return (
    <div className="space-y-4">
      <ArrangeBar
        arranging={arranging}
        onArrange={() => { setStatus(null); setArranging(true); }}
        onDone={() => void done()}
        onReset={() => void reset()}
        tray={(Object.keys(CARDS) as CardId[]).filter((id) => !placed.has(id))}
        onAdd={add}
      />
      <p role="status" className="sr-only" aria-live="polite">{status}</p>
      {status && !arranging && <p className="text-sm text-[var(--el-ink-3)]">{status}</p>}
      <div ref={containerRef} className="relative">
        {mounted && (
          <Responsive
            width={width}
            breakpoints={BREAKPOINTS}
            cols={COLS}
            layouts={layouts as Record<Breakpoint, Layout>}
            rowHeight={72}
            margin={[12, 12]}
            containerPadding={[0, 0]}
            dragConfig={{ enabled: arranging, handle: ".el-handle" }}
            resizeConfig={{ enabled: arranging }}
            onBreakpointChange={(b) => setBp(b as Breakpoint)}
            onLayoutChange={(_l, all) => { if (arranging) setLayouts((ls) => ({ ...ls, ...(all as unknown as Partial<Layouts>) })); }}
          >
            {current.map((l) => (
              <div key={l.i} className={`el-card flex flex-col ${arranging ? "[&:has(details[open])]:z-30" : "overflow-hidden"}`} data-arranging={arranging || undefined}>
                {arranging && (
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--el-hairline)] px-3 py-1.5">
                    <span className="el-handle flex-1 cursor-grab select-none text-sm text-[var(--el-ink-2)]" aria-hidden>⠿ {CARDS[l.i].title}</span>
                    <CardMenu title={CARDS[l.i].title} onMove={(d) => move(l.i, d)} onResize={(d) => resize(l.i, d)} onRemove={() => remove(l.i)} />
                  </div>
                )}
                <div className={`min-h-0 flex-1 overflow-auto ${arranging ? "pointer-events-none opacity-60" : ""}`} inert={arranging}>{cards[l.i]}</div>
              </div>
            ))}
          </Responsive>
        )}
      </div>
    </div>
  );
}
