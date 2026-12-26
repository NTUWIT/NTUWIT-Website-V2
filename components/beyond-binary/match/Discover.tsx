"use client";

import { Scramble } from "@/components/beyond-binary/ui/Scramble";
import { cn } from "@/lib/beyond-binary/cn";
import { EMPTY_QUERY, type Query } from "@/lib/beyond-binary/match/catalog";
import type { PublicProfile } from "@/lib/beyond-binary/match/schema";
import { PersonTile } from "./PersonCard";

const ask = (text: string, q: Partial<Query>) => ({ text, query: { ...EMPTY_QUERY, ...q } });

/** Ready-made requests. Each one is only blocks, so what is searched is what the words say. */
const PROMPTS = [
  [
    ask("A designer who knows Figma", { roles: ["designer"], skills: ["figma"] }),
    ask("A developer for the Hackathon", { roles: ["developer"], track: "hackathon" }),
    ask("Someone else who is new to hackathons", { traits: ["first-timer"] }),
    ask("Somebody who understands healthcare", { skills: ["healthcare"] }),
    ask("A night owl who writes code", { roles: ["developer"], traits: ["night-owl"] }),
    ask("A storyteller for the Ideathon", { skills: ["storytelling"], track: "ideathon" }),
  ],
  [
    ask("Someone who talks to users", { skills: ["ux-research"] }),
    ask("A business mind who is good with finance", { roles: ["business"], skills: ["finance"] }),
    ask("Someone who works with AI agents", { skills: ["ai-agents", "llms"] }),
    ask("A hardware maker who knows Arduino", { roles: ["hardware"], skills: ["arduino"] }),
    ask("A presenter who loves to pitch", { roles: ["presenter"], skills: ["pitching"] }),
    ask("Someone who cares about sustainability", { skills: ["sustainability"] }),
  ],
];

type Props = { people: PublicProfile[] | null; onOpen: (p: PublicProfile) => void; onAsk: (q: Query) => void };

/** The front page: who is here, and a few ways to begin. */
export function Discover({ people, onOpen, onAsk }: Props) {
  const enough = (people?.length ?? 0) >= 6;
  return (
    <div className="my-auto flex w-full flex-col items-center gap-[clamp(20px,4dvh,44px)] py-6">
      <div className="px-4 text-center">
        <Scramble as="h1" lines={["Who would you like", "to work with?"]} className="text-h3 font-normal leading-[0.98] tracking-[-0.035em] max-md:text-[2.6rem]" />
      </div>

      {people && people.length > 0 && (
        <section aria-label="People looking for a team" className={cn("w-full", enough && "marquee overflow-hidden max-md:overflow-x-auto")}>
          <div
            className={cn("flex", enough ? "marquee-track w-max max-md:animate-none" : "flex-wrap justify-center gap-3 px-4")}
            style={enough ? { animationDuration: `${people.length * 7}s` } : undefined}
          >
            {(enough ? [0, 1] : [0]).map((copy) => (
              <div key={copy} aria-hidden={copy ? "true" : undefined} className={enough ? cn("flex shrink-0 gap-3 pr-3", copy === 1 && "max-md:hidden", copy === 0 && "max-md:px-4") : "contents"}>
                {people.map((p) => (
                  <PersonTile key={p.userId} person={p} hidden={copy === 1} onOpen={() => onOpen(p)} />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
      {people?.length === 0 && (
        <p className="max-w-[440px] px-4 text-center text-p4 leading-[1.45] text-white/75">
          Nobody is here yet. Be the first.
        </p>
      )}

      <div className="flex w-full flex-col gap-2" role="group" aria-label="Ready-made requests">
        {PROMPTS.map((row, r) => (
          <div key={r} className="marquee overflow-hidden">
            <div className={cn("marquee-track flex w-max", r === 1 && "[animation-direction:reverse]")} style={{ animationDuration: `${70 + r * 14}s` }}>
              {[0, 1].map((copy) => (
                <div key={copy} aria-hidden={copy ? "true" : undefined} className="flex shrink-0 gap-2 pr-2">
                  {row.map((p) => (
                    <Prompt key={p.text} text={p.text} hidden={copy === 1} onClick={() => onAsk(p.query)} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Prompt({ text, hidden, onClick }: { text: string; hidden?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={hidden ? -1 : undefined}
      className="h-11 whitespace-nowrap rounded-btn bg-white/10 px-5 text-[15px] leading-none text-white transition-colors duration-500 hover:bg-white hover:text-ink"
    >
      {text}
    </button>
  );
}
