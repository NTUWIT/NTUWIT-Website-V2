"use client";

import { Logo } from "@/components/beyond-binary/ui/Logo";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { HOME_PATH, PRIVACY_PATH } from "@/lib/beyond-binary/data";
import { Portrait } from "./Portrait";

type Props = {
  view: "discover" | "inbox" | number;
  searches: { id: number; title: string }[];
  unread: number;
  /** An organiser: hidden from participants, and without an inbox or a profile. */
  staff: boolean;
  me: { id: string; name: string; photo: string | null };
  onDiscover: () => void;
  onInbox: () => void;
  onSearch: (id: number) => void;
  onForget: (id: number) => void;
  onProfile: () => void;
  onSettings: () => void;
};

/** Where everything is: people, messages, past searches, and your own profile. */
export function Sidebar({ view, searches, unread, staff, me, onDiscover, onInbox, onSearch, onForget, onProfile, onSettings }: Props) {
  return (
    <div className="flex min-h-0 flex-1 flex-col p-3">
      <a href={HOME_PATH} aria-label="Beyond Binary 2027, home" className="self-start">
        <Logo flagClassName="text-ink" />
      </a>

      <nav aria-label="Matching" className="mt-7 flex flex-col gap-[3px]">
        <Item on={view === "discover"} onClick={onDiscover}>Discover</Item>
        {!staff && <Item on={view === "inbox"} onClick={onInbox}>
          Inbox
          {unread > 0 && (
            <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-pill bg-pink-deep px-[7px] text-[13px] tabular-nums leading-none text-white">
              {unread > 99 ? "99+" : unread}
              <span className="sr-only"> unread</span>
            </span>
          )}
        </Item>}
      </nav>

      <div className="mt-7 flex min-h-0 flex-1 flex-col">
        {searches.length > 0 && (
          <div className="flex min-h-0 flex-1 flex-col border-t border-ink/10 pt-5">
            <h2 className="pl-3 text-[14px] font-normal leading-none text-muted">Searches</h2>
            <ul className="no-scrollbar mt-2 min-h-0 flex-1 overflow-y-auto">
              {searches.map((s) => (
                <li key={s.id} className="group/item relative">
                  <Item on={view === s.id} onClick={() => onSearch(s.id)} small>
                    <span className="truncate group-hover/item:pr-7 pointer-coarse:pr-7 first-letter:uppercase">{s.title}</span>
                  </Item>
                  <button type="button" aria-label={`Remove ${s.title}`} onClick={() => onForget(s.id)} className="absolute right-0 top-0 grid h-full w-10 place-items-center text-muted opacity-0 transition-opacity duration-200 hover:text-ink focus-visible:opacity-100 group-hover/item:opacity-100 pointer-coarse:opacity-100">
                    <Icon name="close" className="h-[14px] w-[14px]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {staff && (
        <div className="mt-4 rounded-btn bg-night p-4 text-white">
          <p className="flex items-center gap-3 text-p4 leading-none">
            <Icon name="shield" className="h-5 w-5 text-peach" />
            Organiser
          </p>
          <p className="mt-2 text-[14px] leading-[1.35] text-white/70">Participants cannot see you.</p>
          {/* A different root layout, so this is a full page load either way: a plain <a> is right. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/admin/matching" className="mt-4 flex h-11 items-center justify-center rounded-[8px] bg-white/15 text-[15px] transition-colors duration-300 hover:bg-white hover:text-ink">Open console</a>
        </div>
      )}
      <div className={cn("flex gap-1", staff ? "mt-1" : "mt-4")}>
      {staff ? (
        <span className="flex min-w-0 flex-1 items-center gap-3 rounded-btn bg-white p-[6px] pr-4">
          <Portrait name={me.name || "Organiser"} src={me.photo} seed={me.id} small className="h-11 w-11 shrink-0 rounded-[8px] text-[20px]" />
          <span className="min-w-0 flex-1 truncate text-p4 leading-[1.2]">{me.name || "Organiser"}</span>
        </span>
      ) : (
      <button type="button" onClick={onProfile} className="group flex min-w-0 flex-1 items-center gap-3 rounded-btn bg-white p-[6px] pr-4 text-left transition-colors duration-300 hover:bg-tag">
        <Portrait name={me.name || "You"} src={me.photo} seed={me.id} small className="h-11 w-11 shrink-0 rounded-[8px] text-[20px]" />
        <span className="min-w-0 flex-1 truncate text-p4 leading-[1.2]">{me.name || "Your profile"}</span>
        <Icon name="pencil" className="h-[18px] w-[18px] text-muted transition-colors group-hover:text-ink" />
      </button>
      )}
      <button type="button" onClick={onSettings} aria-label="Settings" title="Settings" className="grid w-[56px] shrink-0 place-items-center rounded-btn bg-white transition-colors duration-300 hover:bg-tag">
        <Icon name="gear" />
      </button>
      </div>
      <a href={PRIVACY_PATH} target="_blank" className="mt-3 self-start px-3 pb-1 text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline">
        Privacy and cookies
      </a>
    </div>
  );
}

function Item({ on, small, onClick, children }: { on: boolean; small?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex w-full min-w-0 items-center rounded-btn px-3 text-left leading-[1.2] transition-colors duration-300",
        small ? "py-[10px] text-[15px]" : "py-[13px] text-p3 tracking-[-0.01em]",
        on ? "bg-white text-ink" : "text-ink/75 hover:bg-tag hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
