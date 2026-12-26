"use client";

import type { Match, PublicProfile } from "@/lib/beyond-binary/match/schema";
import { cn } from "@/lib/beyond-binary/cn";
import { hasWord, tagOf } from "@/lib/beyond-binary/match/catalog";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { TONES } from "./Block";
import { Portrait } from "./Portrait";

const lineFor = (p: PublicProfile) => p.tagline || [...p.roles.map((r) => tagOf("role", r)), ...p.skills.map((s) => tagOf("skill", s))].slice(0, 3).join(", ");

/** A person in the front page carousel. */
export function PersonTile({ person: p, onOpen, hidden }: { person: PublicProfile; onOpen: () => void; hidden?: boolean }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      tabIndex={hidden ? -1 : undefined}
      className="group flex h-[clamp(212px,34dvh,304px)] w-[clamp(190px,24dvh,232px)] shrink-0 snap-start flex-col overflow-hidden rounded-card bg-white text-left text-ink transition-transform duration-500 ease-out-cubic hover:-translate-y-1 max-md:rounded-[18px]"
    >
      <span className="relative block min-h-0 flex-1 overflow-hidden">
        <Portrait name={p.name} src={p.imageUrl} seed={p.userId} className="absolute inset-0 h-full w-full text-[6rem] transition-transform duration-700 ease-out-cubic group-hover:scale-[1.04]" />
      </span>
      <span className="block p-4">
        <span className="block truncate text-p3 leading-[1.15] tracking-[-0.01em]">{p.name}</span>
        <span className="mt-1 line-clamp-2 min-h-[2.6em] text-[14px] leading-[1.3] text-muted">{lineFor(p)}</span>
      </span>
    </button>
  );
}

/** An answer: who they are, why they came up, and one clear thing to do about it. */
export function PersonCard({ match: { person: p, hits }, onOpen, onMessage }: { match: Match; onOpen: () => void; /** Left out for organisers, who cannot write to anyone. */ onMessage?: () => void }) {
  const chips = [...hits.roles.map((id) => ["role", id] as const), ...hits.skills.map((id) => ["skill", id] as const), ...hits.traits.map((id) => ["trait", id] as const)];
  const rest = p.skills.filter((s) => !hasWord(hits.skills, s)).slice(0, Math.max(0, 4 - chips.length));
  return (
    <article className="flex min-w-0 flex-col rounded-[18px] bg-white p-[6px] text-ink">
      <button type="button" onClick={onOpen} aria-label={`Read ${p.name}'s profile`} className="group flex min-w-0 flex-1 flex-col text-left @max-[620px]:flex-row @max-[620px]:gap-4">
        <span className="relative block h-[150px] w-full shrink-0 overflow-hidden rounded-[13px] @max-[620px]:h-[104px] @max-[620px]:w-[104px]">
          <Portrait name={p.name} src={p.imageUrl} seed={p.userId} small className="h-full w-full text-[4rem] transition-transform duration-700 ease-out-cubic group-hover:scale-[1.04]" />
        </span>
        <span className="block min-w-0 px-2 pb-4 pt-4 @max-[620px]:px-0 @max-[620px]:pt-2">
          <span className="block truncate text-p3 leading-[1.15] tracking-[-0.01em]">{p.name}</span>
          <span className="mt-1 line-clamp-2 text-[14px] leading-[1.35] text-muted">{lineFor(p)}</span>
          <span className="mt-3 flex flex-wrap gap-1">
            {chips.map(([k, id]) => (
              <span key={`${k}-${id}`} className={cn("rounded-[7px] px-[9px] py-[6px] text-[13px] leading-none", TONES[k])}>{tagOf(k, id)}</span>
            ))}
            {rest.map((id) => (
              <span key={id} className="rounded-[7px] bg-tag px-[9px] py-[6px] text-[13px] leading-none">{tagOf("skill", id)}</span>
            ))}
          </span>
        </span>
      </button>
      {onMessage && <button type="button" onClick={onMessage} aria-label={`Message ${p.name}`} className="flex h-12 w-full items-center justify-center gap-[10px] rounded-[13px] bg-pink-deep text-p4 text-white transition-colors duration-300 hover:bg-night">
        <Icon name="chat" className="h-[18px] w-[18px]" />
        Message
      </button>}
    </article>
  );
}
