"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { browsePeople, findPeople, openPerson, unreadCount } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { cn } from "@/lib/beyond-binary/cn";
import { HOME_PATH, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { describe, EMPTY_QUERY, type Query } from "@/lib/beyond-binary/match/catalog";
import { ERRORS, SEEN_MAX, type Match, type ProfileInput, type PublicProfile } from "@/lib/beyond-binary/match/schema";
import { Block } from "./Block";
import { Composer } from "./Composer";
import { CookieNotice } from "./CookieNotice";
import { DirectChat } from "./DirectChat";
import { Discover } from "./Discover";
import { Drawer } from "./Drawer";
import { PersonCard } from "./PersonCard";
import { PersonDetail } from "./PersonDetail";
import { ProfilePanel } from "./ProfilePanel";
import { keepSearches, readOpen, readSearches, keepOpen } from "./searches";
import { SettingsPanel } from "./SettingsPanel";
import { Sidebar } from "./Sidebar";

const ease = [0.215, 0.61, 0.355, 1] as const;

type Msg =
  | { from: "me"; query: Query; more?: boolean }
  | { from: "bot"; text: string }
  | { from: "bot"; text: string; matches: Match[]; query: Query; more: boolean };
/** One search and everything said about it. The words outlive the tab (searches.ts), the answers do not. */
type Search = { id: number; query: Query; messages: Msg[] };

type Panel = { kind: "profile" } | { kind: "settings" } | { kind: "person"; person: PublicProfile; match?: Match } | { kind: "inbox"; person: PublicProfile | null };

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Props = {
  userId: string;
  /** An organiser. They can look around, but have no profile or messages, and participants never see them. */
  staff: boolean;
  initialProfile: ProfileInput;
  hasProfile: boolean;
  consented: boolean;
  imageUrl: string | null;
  /** From a link somebody shared. */
  personId: string | null;
};

export function Matcher({ userId, staff, initialProfile, hasProfile, consented, imageUrl, personId }: Props) {
  const [saved, setSaved] = useState(staff || (hasProfile && consented));
  const [name, setName] = useState(hasProfile || staff ? initialProfile.name : "");
  const [photo, setPhoto] = useState(imageUrl);
  // `panel` stays put while the drawer slides away, so it never empties on its way out.
  const [panel, setPanel] = useState<Panel>({ kind: staff ? "settings" : "profile" });
  const [open, setOpen] = useState(!staff && !(hasProfile && consented) && !personId);
  const [chatOpen, setChatOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [query, setQuery] = useState<Query>(EMPTY_QUERY);
  const [shelf, setShelf] = useState(false);
  const [searches, setSearches] = useState<Search[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [status, setStatus] = useState<{ id: number; text: string } | null>(null);
  const [notice, setNotice] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const ids = useRef(0);

  const search = searches.find((s) => s.id === current);
  const messages = search?.messages ?? [];
  const working = status && status.id === current ? status.text : null;

  /** Changes the list and remembers it. */
  const change = (f: (all: Search[]) => Search[]) =>
    setSearches((all) => {
      const next = f(all);
      keepSearches(userId, next);
      return next;
    });

  const show = (p: Panel) => {
    setPanel(p);
    setChatOpen(p.kind === "inbox");
    setOpen(true);
    setMenu(false);
  };

  useEffect(() => {
    void browsePeople().then(setPeople);
    if (!staff) void unreadCount().then(setUnread);
    if (!personId) return;
    window.history.replaceState(null, "", TEAMMATE_URL);
    void openPerson(personId).then((r) => ("error" in r ? setNotice(ERRORS[r.error]) : show({ kind: "person", person: r })));
  }, [personId, staff]);

  // A closed inbox must let go of its connection, once the drawer has finished sliding away.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setChatOpen(false), 600);
    return () => clearTimeout(t);
  }, [open]);

  // Bring the newest message to the top of the conversation, so a long answer is read from its start.
  useEffect(() => {
    const box = scroller.current;
    const el = latest.current;
    if (!box || !el) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 96;
    box.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages.length, working, current]);

  const say = (id: number, ...m: Msg[]) => setSearches((all) => all.map((s) => (s.id === id ? { ...s, messages: [...s.messages, ...m] } : s)));

  const ask = async (q: Query, more = false) => {
    if (status) return;
    setNotice("");
    if (!saved) {
      setNotice(ERRORS.no_profile);
      return show({ kind: "profile" });
    }
    const id = current ?? ++ids.current;
    if (current === null) change((all) => [{ id, query: q, messages: [] }, ...all]);
    else if (!more) change((all) => all.map((s) => (s.id === id ? { ...s, query: q } : s)));
    setCurrent(id);
    keepOpen(id);
    const seen = more ? messages.flatMap((m) => ("matches" in m ? m.matches.map((x) => x.person.userId) : [])) : [];
    setShelf(false);
    setQuery(EMPTY_QUERY);
    await run(id, q, seen, more);
  };

  /** Puts the request into a search and waits for its answer. */
  const run = async (id: number, q: Query, seen: string[], more = false) => {
    say(id, { from: "me", query: q, more });
    setStatus({ id, text: more ? "Looking further" : "Comparing profiles" });
    const answer = findPeople({ query: q, seen: [...new Set(seen)].slice(-SEEN_MAX) }).catch(() => ({ error: "unavailable" as const }));
    // The search itself takes milliseconds. A short pause lets the question land before the answer does.
    await pause(900);
    const res = await answer;
    setStatus(null);
    say(id, "error" in res ? { from: "bot", text: ERRORS[res.error] } : { from: "bot", text: res.reply, matches: res.matches, more: res.more, query: q });
    if ("error" in res && res.error === "no_profile") show({ kind: "profile" });
  };

  // Read after the first render, because the server cannot know what this browser remembers.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const past = readSearches(userId);
    if (!past.length) return;
    ids.current = Math.max(...past.map((s) => s.id));
    const last = past.find((s) => s.id === readOpen());
    queueMicrotask(() => {
      setSearches(past.map((s) => ({ ...s, messages: [] })));
      if (!last || !saved || personId) return;
      setCurrent(last.id);
      void run(last.id, last.query, []);
    });
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (to: number | null) => {
    setCurrent(to);
    keepOpen(to);
    setMenu(false);
    setNotice("");
    if (to === null) return scroller.current?.scrollTo({ top: 0 });
    // A search from another visit is only words so far. Look again, so it shows who is here now.
    const s = searches.find((x) => x.id === to);
    if (s && !s.messages.length && !status) {
      if (saved) void run(s.id, s.query, []);
      else show({ kind: "profile" });
    }
  };

  const forget = (id: number) => {
    change((all) => all.filter((s) => s.id !== id));
    if (current === id) go(null);
  };

  const sidebar = {
    view: open && panel.kind === "inbox" ? ("inbox" as const) : (current ?? ("discover" as const)),
    searches: searches.map((s) => ({ id: s.id, title: describe(s.query) })),
    unread,
    staff,
    me: { id: userId, name, photo },
    onDiscover: () => go(null),
    onInbox: () => show({ kind: "inbox", person: null }),
    onSearch: go,
    onForget: forget,
    onProfile: () => show({ kind: "profile" }),
    onSettings: () => show({ kind: "settings" }),
  };

  return (
    <div className="flex h-dvh gap-3 overflow-hidden bg-white p-3 max-md:p-[6px]">
      <aside className="flex w-[264px] shrink-0 flex-col overflow-hidden rounded-box bg-card text-ink max-md:hidden">
        <Sidebar {...sidebar} />
      </aside>

      <main className={cn("match-sky relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-box text-white", staff && "border-[3px] border-peach")}>
        {staff && (
          <p className="flex shrink-0 items-center justify-center gap-2 bg-peach px-3 pb-2 pt-[5px] text-[14px] leading-none text-ink">
            <Icon name="shield" className="h-4 w-4" />
            Organiser view
          </p>
        )}
        <header className="flex shrink-0 items-center justify-between gap-2 p-3 pb-1 md:hidden">
          <a href={HOME_PATH} aria-label="Beyond Binary 2027, home" className="grid h-[42px] w-[46px] place-items-center rounded-btn bg-pink">
            <Star className="h-[18px] translate-y-[-1px]" />
          </a>
          <div className="flex items-center gap-[3px]">
            {current !== null && <Bar onClick={() => go(null)}>Discover</Bar>}
            {!staff && <Bar onClick={sidebar.onInbox}>{unread ? `Inbox (${unread > 99 ? "99+" : unread})` : "Inbox"}</Bar>}
            <Bar onClick={() => setMenu(true)}>Menu</Bar>
          </div>
        </header>

        <div ref={scroller} className="chat-fade no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden" aria-live={search ? "polite" : undefined}>
          {!search ? (
            <Discover people={people} onOpen={(person) => show({ kind: "person", person })} onAsk={(q) => ask(q)} />
          ) : (
            <div className="@container mx-auto flex w-full max-w-[860px] flex-col gap-5 px-4 pb-8 pt-9 max-md:px-3">
              {messages.map((m, i) => {
                const newest = i === messages.length - 1 && !working;
                return (
                  <motion.div
                    key={`${search.id}-${i}`}
                    ref={newest ? latest : undefined}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease }}
                    className={m.from === "me" ? "self-end" : "w-full"}
                  >
                    {m.from === "me" ? (
                      <Sentence query={m.query} more={m.more} />
                    ) : (
                      <Said>
                        {"matches" in m && m.matches.length > 0 ? (
                          <Answer m={m} onOpen={(match) => show({ kind: "person", person: match.person, match })} onMessage={staff ? undefined : (person) => show({ kind: "inbox", person })} />
                        ) : (
                          <p className="max-w-[620px] pt-[5px] text-p4 leading-[1.5] text-white/85">{m.text}</p>
                        )}
                        {"matches" in m && newest && (
                          <div className="mt-5 flex flex-wrap gap-[6px]">
                            {m.more && (
                              <button type="button" onClick={() => ask(m.query, true)} className="group flex h-12 items-center gap-3 rounded-btn bg-white px-5 text-p4 leading-none text-ink transition-colors duration-500 hover:bg-pink hover:text-white">
                                <Roll text="Show other people" />
                                <Icon name="chevron" className="h-[18px] w-[18px]" />
                              </button>
                            )}
                            {m.query.track && <Reply onClick={() => ask({ ...m.query, track: null })}>Both tracks</Reply>}
                            <Reply
                              onClick={() => {
                                setQuery(m.query);
                                setShelf(true);
                              }}
                            >
                              Edit search
                            </Reply>
                          </div>
                        )}
                      </Said>
                    )}
                  </motion.div>
                );
              })}
              <AnimatePresence>
                {working && (
                  <motion.div key="dots" ref={latest} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={{ duration: 0.4, ease }}>
                    <Said busy>
                      <p className="inline-flex h-[34px] items-center gap-4 text-[15px] leading-none text-white/75">
                        <span className="flex gap-[5px]" aria-hidden="true">
                          {[0, 1, 2].map((n) => (
                            <span key={n} className="typing-dot h-[7px] w-[7px] rounded-full bg-white" style={{ animationDelay: `${n * 160}ms` }} />
                          ))}
                        </span>
                        {working}
                      </p>
                    </Said>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        <div className="mx-auto w-full max-w-[884px] shrink-0 px-3 pb-3 max-md:px-[6px] max-md:pb-[6px]">
          {notice && <p role="alert" className="px-2 pb-3 text-center text-[14px] leading-[1.4]">{notice}</p>}
          <Composer query={query} onChange={setQuery} onSend={(q) => ask(q)} busy={status !== null} open={shelf} setOpen={setShelf} compact={messages.length > 0} />
        </div>
      </main>

      <Drawer open={menu} onClose={() => setMenu(false)} label="Menu" side="left">
        <Sidebar {...sidebar} />
      </Drawer>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        label={panel.kind === "profile" ? "Your profile" : panel.kind === "settings" ? "Settings" : panel.kind === "inbox" ? "Messages" : panel.person.name}
      >
        {!staff && <div className={cn("min-h-0 flex-1 flex-col", panel.kind === "profile" ? "flex" : "hidden")}>
          <ProfilePanel
            onClose={() => setOpen(false)}
            userId={userId}
            initial={initialProfile}
            saved={saved}
            photo={photo}
            onPhoto={setPhoto}
            onSaved={(p) => {
              setSaved(true);
              setName(p.name);
              setNotice("");
            }}
          />
        </div>}
        {panel.kind === "settings" && open && <SettingsPanel userId={userId} staff={staff} hasProfile={hasProfile || (saved && !staff)} onClose={() => setOpen(false)} />}
        {panel.kind === "person" && (
          <PersonDetail
            key={panel.person.userId}
            person={panel.person}
            staff={staff}
            match={panel.match}
            onClose={() => setOpen(false)}
            onMessage={() => show({ kind: "inbox", person: panel.person })}
            onBlocked={() => {
              setPeople((all) => all && all.filter((p) => p.userId !== panel.person.userId));
              setOpen(false);
            }}
          />
        )}
        {panel.kind === "inbox" && chatOpen && (
          <DirectChat
            key={panel.person?.userId ?? "inbox"}
            target={panel.person}
            onClose={() => setOpen(false)}
            onUnread={setUnread}
            onNeedProfile={() => show({ kind: "profile" })}
          />
        )}
      </Drawer>
      <CookieNotice className="top-[24px]" />
    </div>
  );
}

/** One line, then the people. */
function Answer({ m, onOpen, onMessage }: { m: Extract<Msg, { matches: Match[] }>; onOpen: (m: Match) => void; onMessage?: (p: PublicProfile) => void }) {
  return (
    <>
      <p className="pt-[5px] text-p4 leading-[1.5] text-white/85">{m.text}</p>
      <div className="mt-5 grid grid-cols-1 gap-2 @[620px]:grid-cols-3">
        {m.matches.map((x) => (
          <PersonCard key={x.person.userId} match={x} onOpen={() => onOpen(x)} onMessage={onMessage && (() => onMessage(x.person))} />
        ))}
      </div>
    </>
  );
}

function Said({ children, busy }: { children: React.ReactNode; busy?: boolean }) {
  return (
    <div className="flex gap-4 max-sm:gap-3">
      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-pink">
        <Star className={cn("!h-[14px] translate-y-[-2.3px]", busy && "star-think")} />
        <span className="sr-only">Beyond Binary matcher</span>
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Sentence({ query: q, more }: { query: Query; more?: boolean }) {
  if (more) return <p className="rounded-[18px] rounded-br-[4px] bg-white px-5 py-4 text-p4 text-ink">Show other people</p>;
  return (
    <p className="flex max-w-[640px] flex-wrap items-center gap-x-[7px] gap-y-2 rounded-[18px] rounded-br-[4px] bg-white px-5 py-4 text-p4 text-ink">
      <span>I am looking for{!q.roles.length && " someone"}</span>
      {q.roles.map((r) => <Block key={r} kind="role" id={r} as="word" />)}
      {q.skills.length > 0 && <><span>who knows</span> {q.skills.map((s) => <Block key={s} kind="skill" id={s} as="word" />)}</>}
      {q.traits.length > 0 && <><span>{q.skills.length ? "and is" : "who is"}</span> {q.traits.map((t) => <Block key={t} kind="trait" id={t} as="word" />)}</>}
      {q.track && <><span>for</span> <Block kind="track" id={q.track} as="word" /></>}
    </p>
  );
}

function Bar({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex h-[42px] items-center rounded-btn px-4 text-[15px] transition-colors duration-500 glass hover:bg-night-soft">
      <Roll text={children} />
    </button>
  );
}

function Reply({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group h-12 rounded-btn bg-white/10 px-4 text-[15px] leading-none transition-colors duration-500 hover:bg-pink">
      <Roll text={children} />
    </button>
  );
}
