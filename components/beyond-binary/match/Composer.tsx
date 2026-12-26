"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useId, useRef, useState } from "react";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { HoverArrow } from "@/components/beyond-binary/ui/Button";
import { cn } from "@/lib/beyond-binary/cn";
import {
  BLOCKS,
  describe,
  hasWord,
  isEmptyQuery,
  LIMITS,
  optionsFor,
  sameWord,
  SKILL_GROUPS,
  type Kind,
  type Option,
  type Query,
} from "@/lib/beyond-binary/match/catalog";
import { Block } from "./Block";

const ease = [0.215, 0.61, 0.355, 1] as const;

const SHELVES: { kind: Kind; label: string; add: string }[] = [
  { kind: "role", label: "Role", add: "a role" },
  { kind: "skill", label: "Skills", add: "a skill" },
  { kind: "trait", label: "Working style", add: "a style" },
  { kind: "track", label: "Track", add: "a track" },
];

export const inQuery = (q: Query, kind: Kind, id: string) =>
  kind === "role" ? hasWord(q.roles, id) : kind === "skill" ? hasWord(q.skills, id) : kind === "trait" ? hasWord(q.traits, id) : q.track === id;

/** Adds the block, or takes it out if it is already there. A full shelf swaps its oldest block for the new one. */
export function toggle(q: Query, kind: Kind, id: string): Query {
  if (kind === "track") return { ...q, track: q.track === id ? null : id };
  const key = kind === "role" ? "roles" : kind === "skill" ? "skills" : "traits";
  const now = q[key];
  return { ...q, [key]: hasWord(now, id) ? now.filter((x) => !sameWord(x, id)) : [...now, id].slice(-LIMITS[key]) };
}

const last = (q: Query): [Kind, string] | null =>
  q.track ? ["track", q.track] : q.traits.length ? ["trait", q.traits.at(-1)!] : q.skills.length ? ["skill", q.skills.at(-1)!] : q.roles.length ? ["role", q.roles.at(-1)!] : null;

type Props = {
  query: Query;
  onChange: (q: Query) => void;
  onSend: (q: Query) => void;
  busy: boolean;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Once people are talking, a closed composer folds down to just the sentence. */
  compact: boolean;
};

/** The request, put together from blocks. It always reads as a sentence, so what you see is what is searched. */
export function Composer({ query, onChange, onSend, busy, open, setOpen, compact }: Props) {
  const [kind, setKind] = useState<Kind>("role");
  const [group, setGroup] = useState(SKILL_GROUPS[0]!);
  const [asked, setAsked] = useState<"role" | "trait" | null>(null);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shelfId = useId();

  const typed = text.trim();
  // Someone's own word is a skill, unless they have just tapped "a role" or "a style".
  const own: Kind = asked ?? "skill";
  const found = typed ? optionsFor(typed, own).filter((b) => !inQuery(query, b.kind, b.id)).slice(0, 12) : [];
  const shelf: Option[] = typed
    ? found
    : BLOCKS[kind].filter((b) => !inQuery(query, kind, b.id) && (kind !== "skill" || b.group === group));

  const flip = (k: Kind, id: string) => {
    onChange(toggle(query, k, id));
    setText("");
    setAsked(null);
  };
  const show = (k: Kind) => {
    setKind(k);
    setAsked(k === "role" || k === "trait" ? k : null);
    setText("");
    setOpen(true);
    input.current?.focus();
  };

  /** Everything typed so far, as part of the request. "redis, kafka" is two words. */
  const withTyped = () =>
    typed.split(/[,;]/).reduce((q, w) => {
      const o = optionsFor(w, own)[0];
      return o && !inQuery(q, o.kind, o.id) ? toggle(q, o.kind, o.id) : q;
    }, query);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !text) {
      const l = last(query);
      if (l) flip(...l);
    }
    if (e.key === "Escape") setOpen(false);
    // Enter adds the word. Enter again, with nothing typed, searches.
    if (e.key === "Enter" && typed && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onChange(withTyped());
      setText("");
      setAsked(null);
    }
  };

  /** One stretch of the sentence: the words that lead in, its blocks, and a gap to fill. */
  const slot = (k: Kind, lead: string, ids: string[], max: number) => {
    const add = SHELVES.find((s) => s.kind === k)!.add;
    const folded = compact && !open;
    if (folded && !ids.length && !isEmptyQuery(query)) return null;
    return (
      <span className="contents">
        <span className={cn("transition-colors duration-300", ids.length ? "text-ink" : "text-ink/45")}>{lead}</span>
        {ids.map((id) => (
          <Block key={id} kind={k} id={id} as="word" removable scope="ask" onClick={() => flip(k, id)} />
        ))}
        {ids.length < max && !(folded && !isEmptyQuery(query)) && (
          <button
            type="button"
            onClick={() => show(k)}
            aria-expanded={open && kind === k}
            aria-controls={shelfId}
            className={cn(
              "inline-flex h-9 items-center rounded-btn border border-dashed px-3 text-[15px] leading-none transition-colors duration-300",
              open && kind === k && !typed ? "border-pink-deep text-pink-deep" : "border-ink/35 text-muted hover:border-ink hover:text-ink",
            )}
          >
            {ids.length ? <span aria-label={`Add ${add}`}>+</span> : `+ ${add}`}
          </button>
        )}
      </span>
    );
  };

  return (
    <LayoutGroup id="composer">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = withTyped();
          if (isEmptyQuery(q) || busy) return;
          setText("");
          setAsked(null);
          onSend(q);
        }}
        className="rounded-card bg-white text-ink max-md:rounded-[18px]"
        aria-label="Describe who you are looking for"
      >
        <p className="sr-only" aria-live="polite">
          {isEmptyQuery(query) ? "" : `Looking for ${describe(query)}.`}
        </p>

        <div className={cn("flex flex-wrap items-center gap-x-[7px] gap-y-2 px-5 pb-4 pt-5 text-p2 leading-none tracking-[-0.01em] max-md:px-4 max-md:text-[17px]", compact && !open && isEmptyQuery(query) && "hidden")}>
          {slot("role", "I am looking for", query.roles, LIMITS.roles)}
          {slot("skill", "who knows", query.skills, LIMITS.skills)}
          {slot("trait", "and is", query.traits, LIMITS.traits)}
          {slot("track", "for", query.track ? [query.track] : [], 1)}
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={shelfId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.45, ease }}
              className="overflow-hidden"
            >
              <div className="border-t border-tag px-5 pt-3 max-md:px-4">
                {!typed && (
                  <>
                    <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1" role="group" aria-label="Kinds of block">
                      {SHELVES.map((s) => (
                        <button
                          key={s.kind}
                          type="button"
                          aria-pressed={kind === s.kind}
                          onClick={() => show(s.kind)}
                          className={cn(
                            "whitespace-nowrap rounded-pill px-4 py-[9px] text-[14px] leading-none transition-colors duration-300",
                            kind === s.kind ? "bg-tag text-ink" : "text-muted hover:text-ink",
                          )}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    {kind === "skill" && (
                      <div className="no-scrollbar mt-2 flex gap-4 overflow-x-auto px-1" role="group" aria-label="Kinds of skill">
                        {SKILL_GROUPS.map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={group === g}
                            onClick={() => setGroup(g)}
                            className={cn(
                              "whitespace-nowrap border-b py-[6px] text-[13px] leading-none transition-colors duration-300",
                              group === g ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
                            )}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                <div className="flex max-h-[148px] flex-wrap content-start gap-[6px] overflow-y-auto py-3 max-md:max-h-[26dvh]">
                  {shelf.map((b, i) => (
                    <span key={`${b.kind}-${b.id}`} className="inline-flex items-center gap-[6px]">
                      <Block kind={b.kind} id={b.id} scope="ask" onClick={() => flip(b.kind, b.id)} />
                      {typed && i === 0 && <Icon name="enter" className="mr-1 h-4 w-4 text-muted" />}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={cn("flex items-center gap-2 border-tag p-[6px] pl-5 max-md:pl-4", !(compact && !open && isEmptyQuery(query)) && "border-t")}>
          <input
            ref={input}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value) setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            maxLength={40}
            autoComplete="off"
            aria-label="Type any skill, role or word"
            enterKeyHint="done"
            aria-controls={shelfId}
            placeholder={asked === "role" ? "Any role" : asked === "trait" ? "Any style" : "Type anything"}
            className="min-w-0 flex-1 bg-transparent py-3 text-p4 outline-none placeholder:text-muted"
          />
          {!isEmptyQuery(query) && (
            <button type="button" onClick={() => onChange({ roles: [], skills: [], traits: [], track: null })} className="px-3 py-3 text-[14px] text-muted hover:text-ink max-sm:hidden">
              Clear
            </button>
          )}
          <button
            type="submit"
            disabled={busy || (!typed && isEmptyQuery(query))}
            className="group inline-flex h-[46px] shrink-0 items-center rounded-btn bg-pink px-7 text-p4 text-white transition-colors duration-500 hover:bg-pink-deep disabled:opacity-40 max-md:px-5 max-md:text-[15px]"
          >
            <Roll text="Find people" />
            <HoverArrow />
          </button>
        </div>
      </form>
    </LayoutGroup>
  );
}
