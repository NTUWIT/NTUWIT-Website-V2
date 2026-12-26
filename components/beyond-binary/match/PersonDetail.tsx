"use client";

import { useState } from "react";
import { blockPerson } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { ArrowUpRight } from "@/components/beyond-binary/ui/Button";
import { CloseButton, Icon } from "@/components/beyond-binary/ui/Icons";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { cn } from "@/lib/beyond-binary/cn";
import { TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { tagOf } from "@/lib/beyond-binary/match/catalog";
import { ERRORS, type Match, type PublicProfile } from "@/lib/beyond-binary/match/schema";
import { Portrait } from "./Portrait";
import { ReportForm } from "./ReportForm";

type Props = { person: PublicProfile; match?: Match; staff: boolean; onClose: () => void; onMessage: () => void; onBlocked: () => void };

/** Everything one participant has chosen to share, and why the matcher picked them. */
export function PersonDetail({ person: p, match, staff, onClose, onMessage, onBlocked }: Props) {
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<"" | "block" | "report">("");
  const [error, setError] = useState("");
  const asked = new Set(match ? [...match.hits.skills, ...match.hits.roles, ...match.hits.traits] : []);
  const copy = async () => {
    const url = `${window.location.origin}${TEAMMATE_URL}?person=${encodeURIComponent(p.userId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Your browser would not copy the link. Here it is: ${url}`);
    }
  };
  const block = async () => {
    const res = await blockPerson(p.userId, true).catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) return setError(ERRORS[res.error]);
    onBlocked();
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 max-md:p-[6px]">
      <div className="relative overflow-hidden rounded-box">
        <Portrait name={p.name} src={p.imageUrl} seed={p.userId} className="h-[clamp(200px,34dvh,320px)] w-full text-[9rem]" />
        <CloseButton onClick={onClose} className="absolute right-3 top-3" />
        {p.track && <span className="absolute left-3 top-3 rounded-pill px-4 py-3 text-[14px] leading-none text-white glass">{tagOf("track", p.track)}</span>}
      </div>

      <div className="px-3 pb-6 pt-6 max-md:px-2">
        <h2 className="text-h4 font-normal leading-[1] tracking-[-0.03em] max-md:text-h4-m">{p.name}</h2>
        {p.tagline && <p className="mt-3 text-p3 leading-[1.3] text-muted">{p.tagline}</p>}

        <div className="mt-6 flex flex-wrap gap-[3px]">
          {staff ? (
            <a href={`/admin/matching/people?q=${encodeURIComponent(p.userId)}`} className="flex h-[52px] flex-1 items-center justify-center gap-[10px] rounded-btn bg-night px-6 text-p4 text-white transition-colors duration-300 hover:bg-night-soft">
              <Icon name="shield" className="h-[18px] w-[18px]" />
              Open in console
            </a>
          ) : (
          <button type="button" onClick={onMessage} className="flex h-[52px] flex-1 items-center justify-center gap-[10px] rounded-btn bg-pink-deep px-6 text-p4 text-white transition-colors duration-300 hover:bg-night">
            <Icon name="chat" className="h-[18px] w-[18px]" />
            Message
          </button>
          )}
          <button type="button" onClick={copy} className="group h-[52px] min-w-[132px] rounded-btn bg-white px-6 text-p4 transition-colors duration-500 hover:bg-tag">
            {copied ? <span className="flex items-center justify-center text-[#15803D]"><Icon name="check" width={2.4} /><span className="sr-only">Copied</span></span> : <Roll text="Copy link" />}
          </button>
        </div>
        <p role="alert" className={cn("break-words text-[14px] leading-[1.4] text-pink-deep", error && "mt-4")}>{error}</p>

        {match && (
          <Part title="Why they fit">
            <ul className="flex flex-col gap-[9px]">
              {match.reasons.map((r) => (
                <li key={r} className="flex gap-[10px]">
                  <Icon name="check" className="mt-[2px] h-[18px] w-[18px] text-[#15803D]" width={2.4} />
                  {r}
                </li>
              ))}
            </ul>
          </Part>
        )}

        {p.about && <Part title="About"><p className="whitespace-pre-wrap break-words">{p.about}</p></Part>}
        {p.building && <Part title="Wants to work on"><p className="whitespace-pre-wrap break-words">{p.building}</p></Part>}
        {p.roles.length + p.skills.length + p.traits.length > 0 && (
          <Part title="What they bring">
            <ul className="flex flex-wrap gap-[5px]">
              {[...p.roles.map((r) => ["role", r] as const), ...p.skills.map((s) => ["skill", s] as const), ...p.traits.map((t) => ["trait", t] as const)].map(([k, id]) => (
                <li key={`${k}-${id}`} className={cn("rounded-[8px] px-3 py-2 text-[14px] leading-none", asked.has(id) ? "bg-pink-deep text-white" : "bg-white text-ink")}>
                  {tagOf(k, id)}
                </li>
              ))}
            </ul>
          </Part>
        )}
        {p.links.length > 0 && (
          <Part title="Find them at">
            <div className="flex flex-wrap gap-[5px]">
              {p.links.map((l) => (
                <a key={l} href={l} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-10 items-center gap-2 rounded-btn bg-night px-4 text-[14px] text-white transition-colors duration-500 hover:bg-night-soft">
                  {new URL(l).hostname.replace(/^www\./, "")}
                  <ArrowUpRight className="h-2 w-2" />
                </a>
              ))}
            </div>
          </Part>
        )}

        {!staff && <div className="mt-8 border-t border-ink/10 pt-5 text-[14px] text-muted [&_form]:text-ink">
          {asking === "report" ? (
            <ReportForm person={p} onCancel={() => setAsking("")} onDone={(blocked) => (blocked ? onBlocked() : setAsking(""))} />
          ) : asking === "block" ? (
            <div role="alert" className="rounded-box bg-white p-4 text-ink">
              <p className="leading-[1.45]">You will not see each other in matching. If you have talked, {p.name} will see that you blocked them.</p>
              <div className="mt-4 flex gap-[3px]">
                <button type="button" onClick={block} className="rounded-btn bg-pink-deep px-4 py-3 leading-none text-white hover:bg-night">Block {p.name}</button>
                <button type="button" onClick={() => setAsking("")} className="rounded-btn bg-tag px-4 py-3 leading-none hover:bg-mist">Go back</button>
              </div>
            </div>
          ) : (
            <p className="-ml-3 flex gap-1">
              <button type="button" onClick={() => setAsking("report")} className="flex h-10 items-center gap-2 rounded-btn px-3 transition-colors duration-300 hover:bg-tag hover:text-ink"><Icon name="flag" className="h-4 w-4" />Report</button>
              <button type="button" onClick={() => setAsking("block")} className="flex h-10 items-center gap-2 rounded-btn px-3 transition-colors duration-300 hover:bg-tag hover:text-ink"><Icon name="block" className="h-4 w-4" />Block</button>
            </p>
          )}
        </div>}
      </div>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7 border-t border-ink/10 pt-5">
      <h3 className="text-p2 font-normal leading-[1] tracking-[-0.02em]">{title}</h3>
      <div className="mt-4 text-p4 leading-[1.45]">{children}</div>
    </section>
  );
}
