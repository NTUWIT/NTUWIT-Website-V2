"use client";

import { useEffect, useState } from "react";

import type { WidgetProps } from "./Widget";

type Params = {
  items: number;
  direction: "row" | "column";
  justify: "flex-start" | "center" | "flex-end" | "space-between" | "space-around" | "space-evenly";
  align: "stretch" | "flex-start" | "center" | "flex-end";
  controls: ("direction" | "justify" | "align")[];
};
const OPTIONS = {
  direction: ["row", "column"],
  justify: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
  align: ["stretch", "flex-start", "center", "flex-end"],
} as const;
const CSS = { direction: "flex-direction", justify: "justify-content", align: "align-items" } as const;

/** Change one flex property at a time and watch the items move. */
export function FlexPlayground({ params, revealed, onTouch, onDescribe }: WidgetProps<Params>) {
  const [s, setS] = useState({ direction: params.direction ?? "row", justify: params.justify ?? "flex-start", align: params.align ?? "stretch" });
  // Before the reveal the boxes keep the starting layout.
  const [start] = useState(s);
  const shown = revealed ? s : start;

  useEffect(() => {
    const main = s.direction === "row" ? "left to right" : "top to bottom";
    onDescribe(`The ${params.items} items run ${main} (flex-direction: ${s.direction}).\njustify-content: ${s.justify} spaces them along that line.\nalign-items: ${s.align} places them across it.`);
  }, [s, params.items, onDescribe]);

  return (
    <div className="space-y-4">
      <div
        className="flex h-56 gap-2 rounded-lg bg-[var(--el-surface-2)] p-3 transition-all"
        style={{ flexDirection: shown.direction, justifyContent: shown.justify, alignItems: shown.align }}
        aria-label="Flex container"
      >
        {Array.from({ length: params.items }, (_, i) => (
          <div key={i} className="flex min-h-10 min-w-10 items-center justify-center rounded-md border border-[var(--el-pink)] bg-[var(--el-pink-wash)] text-sm">{i + 1}</div>
        ))}
      </div>
      <div className="el-mono flex flex-wrap gap-4 text-sm">
        {params.controls.map((c) => (
          <label key={c} className="flex items-center gap-2 text-[var(--el-ink-2)]">
            {CSS[c]}:
            <select
              className="el-input py-1"
              value={s[c]}
              onChange={(e) => { onTouch(); setS((x) => ({ ...x, [c]: e.target.value })); }}
            >
              {OPTIONS[c].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
