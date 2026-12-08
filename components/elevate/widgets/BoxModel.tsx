"use client";

import { useEffect, useState } from "react";

import { Slider, type WidgetProps } from "./Widget";

type Part = "content" | "padding" | "border" | "margin";
type Params = { content: [number, number]; padding: number; border: number; margin: number; locked: Part[] };

/** Drag padding, border or margin and watch the box's real size change. */
export function BoxModel({ params, revealed, onTouch, onDescribe }: WidgetProps<Params>) {
  const [s, setS] = useState({ width: params.content[0], padding: params.padding, border: params.border, margin: params.margin });
  const set = (k: keyof typeof s) => (v: number) => { onTouch(); setS((x) => ({ ...x, [k]: v })); };
  const total = s.width + 2 * s.padding + 2 * s.border;
  const space = total + 2 * s.margin;
  const free = (p: Part) => !params.locked?.includes(p);
  // The drawing is part of the consequence: it holds the starting box until the prediction is in.
  const [start] = useState(s);
  const d = revealed ? s : start;
  const dSpace = d.width + 2 * d.padding + 2 * d.border + 2 * d.margin;

  useEffect(() => {
    onDescribe(
      `Content is ${s.width}px wide.\nAdd ${s.padding}px of padding on each side: ${s.width + 2 * s.padding}px.\nAdd a ${s.border}px border on each side: ${total}px. That is the box's width.\nMargin adds ${s.margin}px of empty space outside each side, so it takes up ${space}px of the page.`,
    );
  }, [s, total, space, onDescribe]);

  const scale = Math.min(1, 320 / Math.max(dSpace, 1));
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
      <div className="flex min-h-56 items-center justify-center overflow-hidden rounded-lg bg-[var(--el-surface-2)] p-4">
        <div style={{ transform: `scale(${scale})` }} className="transition-transform">
          <div style={{ padding: d.margin }} className="border border-dashed border-[var(--el-ink-3)]">
            <div style={{ padding: d.padding, borderWidth: d.border, borderColor: "var(--el-pink)" }} className="border-solid bg-[var(--el-pink-wash)]">
              <div style={{ width: d.width, height: params.content[1] }} className="flex items-center justify-center bg-[var(--el-surface)] text-xs text-[var(--el-ink-3)]">content</div>
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {free("content") && <Slider label="Width" value={s.width} min={20} max={400} onChange={set("width")} />}
        {free("padding") && <Slider label="Padding" value={s.padding} min={0} max={80} onChange={set("padding")} />}
        {free("border") && <Slider label="Border" value={s.border} min={0} max={20} onChange={set("border")} />}
        {free("margin") && <Slider label="Margin" value={s.margin} min={0} max={80} onChange={set("margin")} />}
        <dl className="el-mono space-y-1 pt-2 text-sm" style={{ visibility: revealed ? "visible" : "hidden" }}>
          <div className="flex justify-between"><dt className="text-[var(--el-ink-3)]">Box width</dt><dd>{total}px</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--el-ink-3)]">Space taken</dt><dd>{space}px</dd></div>
        </dl>
      </div>
    </div>
  );
}
