"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/beyond-binary/cn";
import { BLOCKS, hasWord, optionsFor, sameWord, tagOf, WORD_MAX, type Kind } from "@/lib/beyond-binary/match/catalog";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { Block } from "./Block";
import { FieldNote, inputStyle } from "./Field";

type Props = {
  label: string;
  kind: Kind;
  value: string[];
  max: number;
  /** Offered before anything is typed. Everything else is a word away. */
  suggestions?: string[];
  placeholder: string;
  error?: string;
  optional?: boolean;
  onChange: (v: string[]) => void;
};

/** Tap a suggestion, or type any word and press Enter. */
export function WordPicker({ label, kind, value, max, suggestions, placeholder, error, optional, onChange }: Props) {
  const [text, setText] = useState("");
  const input = useId();
  const note = useId();
  const full = value.length >= max;
  const typed = text.trim();
  const offers = (typed ? optionsFor(typed, kind, [kind]).map((o) => o.id) : (suggestions ?? BLOCKS[kind].map((b) => b.id))).filter((id) => !hasWord(value, id)).slice(0, 10);

  const add = (words: string[]) => {
    const next = [...value];
    for (const w of words) if (w && next.length < max && !hasWord(next, w)) next.push(w);
    onChange(next);
    setText("");
  };
  /** "redis, kafka" is two words. */
  const enter = (t: string) => add(t.split(/[,;\n]/).map((w) => optionsFor(w, kind, [kind])[0]?.id ?? ""));

  return (
    <div data-invalid={error ? "" : undefined}>
      <label htmlFor={input} className="flex justify-between text-[15px] leading-none">
        {label}
        {optional && <span className="text-[13px] text-muted">Optional</span>}
      </label>
      <div className={cn(inputStyle, "mt-[10px] flex flex-wrap items-center gap-[5px] !p-[6px]", error && "!border-pink-deep")}>
        {value.map((id) => (
          <Block key={id} kind={kind} id={id} removable onClick={() => onChange(value.filter((x) => !sameWord(x, id)))} />
        ))}
        {!full && (
          <input
            id={input}
            value={text}
            onChange={(e) => (/[,;]/.test(e.target.value) ? enter(e.target.value) : setText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (typed) enter(typed);
              }
              if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
            }}
            onBlur={() => typed && enter(typed)}
            maxLength={WORD_MAX * 3}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            aria-describedby={note}
            placeholder={value.length ? "Add another" : placeholder}
            className="h-9 min-w-[130px] flex-1 bg-transparent px-[10px] text-p4 outline-none placeholder:text-ink/45"
          />
        )}
      </div>
      <FieldNote id={note} error={error} />
      {!full && offers.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-[5px]" role="group" aria-label={`Suggestions for ${label.toLowerCase()}`}>
          {offers.map((id, i) => (
            <button
              key={id}
              type="button"
              // Keeps the field focused, so its blur does not add the half-typed word first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add([id])}
              className={cn(
                "inline-flex h-9 max-w-full items-center gap-2 rounded-btn border px-3 text-[14px] leading-none transition-colors duration-300 hover:border-ink hover:bg-white",
                typed && i === 0 ? "border-ink bg-white" : "border-ink/15",
              )}
            >
              <span className="truncate">{tagOf(kind, id)}</span>
              {typed && i === 0 && <Icon name="enter" className="h-[14px] w-[14px] text-muted" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
