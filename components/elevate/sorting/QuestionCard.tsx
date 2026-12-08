"use client";

import type { PublicQuestion } from "@/lib/elevate/quiz/bank";

// Where each option floats around the crystal in 3D: four corners, or left/right for the interlude.
const SPOTS4 = ["left-[6%] top-[30%]", "right-[6%] top-[30%]", "left-[6%] bottom-[16%]", "right-[6%] bottom-[16%]"];
const SPOTS2 = ["left-[6%] top-1/2 -translate-y-1/2", "right-[6%] top-1/2 -translate-y-1/2"];

/**
 * One question in the DOM, over the scene: selectable, read by screen readers,
 * keys 1–4. `plain` is the fallback layout, a simple stacked list.
 */
export function QuestionCard({
  question,
  number,
  plain,
  onChoose,
}: {
  question: PublicQuestion;
  number: string;
  plain: boolean;
  onChoose: (optionId: string, el: HTMLElement) => void;
}) {
  const spots = question.options.length === 2 ? SPOTS2 : SPOTS4;
  return (
    <fieldset className="contents">
      <legend className={plain ? "el-h2 mb-8 max-w-2xl text-center" : "el-h2 pointer-events-auto absolute left-1/2 top-[9%] w-[min(42rem,90vw)] -translate-x-1/2 text-center"}>
        <span className="el-caption el-mono mb-3 block">{number}</span>
        {question.title}
      </legend>
      <div className={plain ? "grid w-full max-w-xl gap-3" : "contents"}>
        {question.options.map((o, n) => (
          <button
            key={o.id}
            type="button"
            data-option
            onClick={(e) => onChoose(o.id, e.currentTarget)}
            className={`el-card pointer-events-auto flex items-start gap-3 p-4 text-left text-[0.95rem] leading-snug text-[var(--el-ink)] ${
              plain ? "" : `absolute w-[min(19rem,40vw)] ${spots[n]}`
            }`}
          >
            <kbd className="el-caption mt-0.5 shrink-0">{n + 1}</kbd>
            <span>{o.text}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
