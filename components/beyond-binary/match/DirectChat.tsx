"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { StreamChat, type Channel } from "stream-chat";

import { blockPerson, chatSession, sendChat, type ChatSession } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { CloseButton, Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { ERRORS, MESSAGE_MAX, type ChatPerson } from "@/lib/beyond-binary/match/schema";
import { Allowance } from "./Allowance";
import { Portrait } from "./Portrait";
import { ReportForm } from "./ReportForm";

const TYPE = "bb-direct"; // CHANNEL_TYPE in lib/match-chat.ts

type Someone = Omit<ChatPerson, "channelId" | "closed">;
type Props = {
  /** Open straight into a conversation with this person. */
  target: Someone | null;
  onClose: () => void;
  onUnread: (n: number) => void;
  onNeedProfile: () => void;
};

const time = new Intl.DateTimeFormat("en-SG", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "short" });
const when = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const x = new Date(d);
  return x.toDateString() === new Date().toDateString() ? time.format(x) : day.format(x);
};

/**
 * Inbox and conversations. Stream's free plan allows 100 open connections across the whole site, so this
 * connects only while it is on screen. Reading is live; sending goes through our server, which keeps count.
 */
export function DirectChat({ target, onClose, onUnread, onNeedProfile }: Props) {
  const [session, setSession] = useState<ChatSession | null>(null);
  const [client, setClient] = useState<StreamChat | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [withWhom, setWith] = useState<Someone | null>(target);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  /** The message on its way, shown at once, and how many of ours were there before it. */
  const [pending, setPending] = useState<{ to: string; text: string; before: number } | null>(null);
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState<"" | "block" | "report">("");
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const unread = useRef(onUnread);
  useEffect(() => {
    unread.current = onUnread;
  });

  useEffect(() => {
    let c: StreamChat | null = null;
    let cancelled = false;
    (async () => {
      const s = await chatSession();
      if (cancelled) return;
      if ("error" in s) {
        if (s.error === "no_profile") return onNeedProfile();
        const hint = s.error === "chat_off" && process.env.NODE_ENV !== "production" ? " (Developers: add NEXT_PUBLIC_STREAM_API_KEY and STREAM_API_SECRET to .env.)" : "";
        return setError(ERRORS[s.error] + hint);
      }
      setSession(s);
      c = new StreamChat(s.apiKey);
      const watch = async () => {
        const list: Channel[] = [];
        // Stream hands over 30 conversations at a time.
        for (let page = 0; page < 10 && list.length === page * 30; page++)
          list.push(...(await c!.queryChannels({ type: TYPE, members: { $in: [s.userId] } }, { last_message_at: -1 }, { limit: 30, offset: page * 30, message_limit: 50 })));
        if (!cancelled) setChannels(list);
      };
      c.on((e) => {
        if (e.total_unread_count !== undefined) unread.current(e.total_unread_count);
        if (e.type === "notification.added_to_channel" || e.type === "notification.message_new") {
          // Somebody new said hello: fetch who they are along with the conversation.
          chatSession().then((n) => !cancelled && !("error" in n) && setSession(n));
          void watch();
        }
        rerender();
      });
      await c.connectUser({ id: s.userId }, s.token);
      if (cancelled) return void c.disconnectUser();
      await watch();
      if (!cancelled) setClient(c);
    })().catch(() => !cancelled && setError("Messages are busy. Please try again in a minute."));
    return () => {
      cancelled = true;
      void c?.disconnectUser();
    };
    // Connects once, when the inbox opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me = session?.userId;
  const known = new Map(session?.people.map((p) => [p.channelId, p]));
  const inbox = channels.filter((ch) => known.has(ch.id!) && ch.state.messages.length > 0);
  const idFor = (userId: string) => session?.people.find((p) => p.userId === userId)?.channelId;
  const active = withWhom ? channels.find((ch) => ch.id === idFor(withWhom.userId)) : undefined;
  const messages = active?.state.messages ?? [];
  const sentByMe = messages.filter((m) => m.user?.id === me).length;
  const last = messages.at(-1)?.id;
  /** Why this conversation cannot go on, if it cannot. It stays readable either way. */
  const closed = withWhom && (session?.people.find((p) => p.userId === withWhom.userId) ?? session?.blocked.find((p) => p.userId === withWhom.userId))?.closed;
  const blockedOnly = session?.blocked.filter((p) => !session.people.some((x) => x.userId === p.userId)) ?? [];
  const left = session?.left ?? 0;
  const over = text.length > MESSAGE_MAX;

  useEffect(() => {
    if (active && active.countUnread() > 0) active.markRead()?.catch(() => {});
  }, [active, last]);

  const refresh = async () => {
    const s = await chatSession().catch(() => null);
    if (!s || "error" in s) return null;
    setSession(s);
    return s;
  };

  const send = async () => {
    const t = text.trim();
    if (!withWhom || !client || !session || !t || over || sending || left === 0) return;
    setError("");
    setSending(true);
    setText("");
    setPending({ to: withWhom.userId, text: t, before: sentByMe });
    const res = await sendChat({ to: withWhom.userId, text: t }).catch(() => ({ error: "unavailable" as const }));
    setSending(false);
    if ("error" in res) {
      setPending(null);
      setText(t);
      if (res.error === "no_messages_left") setSession({ ...session, left: 0 });
      if (res.error !== "not_found") return setError(ERRORS[res.error]);
      // Blocked or gone since this opened. Find out which, so the conversation can say so.
      const now = await refresh();
      if (![...(now?.people ?? []), ...(now?.blocked ?? [])].some((p) => p.userId === withWhom.userId && p.closed)) setError(`${withWhom.name} is not taking messages.`);
      return;
    }
    const person = { ...withWhom, channelId: res.channelId, closed: null };
    setSession((s) => s && { ...s, left: res.left, people: s.people.some((p) => p.userId === person.userId) ? s.people : [person, ...s.people] });
    if (!active) {
      const ch = client.channel(TYPE, res.channelId);
      await ch.watch().then(
        () => setChannels((l) => (l.some((x) => x.id === ch.id) ? l : [ch, ...l])),
        () => {},
      );
    }
  };

  // A block has no message of its own, so an open conversation asks now and then whether it still stands.
  const talkingTo = withWhom?.userId;
  useEffect(() => {
    if (!talkingTo) return;
    const t = setInterval(() => document.visibilityState === "visible" && void refresh(), 30_000);
    return () => clearInterval(t);
  }, [talkingTo]);

  const setBlocked = async (p: Someone, on: boolean) => {
    const res = await blockPerson(p.userId, on).catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) return setError(ERRORS[res.error]);
    await refresh();
    setAsking("");
  };

  return (
    <>
      <div className="relative z-10 m-3 flex shrink-0 items-center gap-3 p-3 max-md:m-[6px]">
        {/* A layer of its own, because the gradient clips and the note below must not be. */}
        <span aria-hidden="true" className="fill-dusk-glow !absolute inset-0 rounded-box" />
        {withWhom && (
          <button type="button" aria-label="All messages" onClick={() => { setWith(null); setAsking(""); setError(""); }} className="relative grid h-11 w-9 shrink-0 place-items-center rounded-btn transition-colors duration-300 hover:bg-white/40">
            <Icon name="back" />
          </button>
        )}
        {withWhom && <Portrait name={withWhom.name} src={withWhom.imageUrl} seed={withWhom.userId} small className="relative h-11 w-11 shrink-0 rounded-btn text-[20px]" />}
        <h2 className={cn("relative min-w-0 flex-1 truncate font-normal leading-[1.2] tracking-[-0.02em]", withWhom ? "text-p2" : "pl-2 text-h5 max-md:text-h5-m")}>{withWhom ? withWhom.name : "Inbox"}</h2>
        {withWhom && <SafetyNote />}
        <CloseButton onClick={onClose} className="relative" />
      </div>

      <p role="alert" className={cn("px-5 text-[14px] leading-[1.45] text-pink-deep", error && "pb-3")}>{error}</p>
      {!client && !error && (
        <p className="flex justify-center gap-[6px] pt-6" role="status">
          <span className="sr-only">Opening</span>
          {[0, 1, 2].map((n) => (
            <span key={n} aria-hidden="true" className="typing-dot h-2 w-2 rounded-full bg-pink" style={{ animationDelay: `${n * 160}ms` }} />
          ))}
        </p>
      )}

      {client && !withWhom && (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <ul>
            {inbox.map((ch) => {
              const p = known.get(ch.id!)!;
              const m = ch.state.messages.at(-1);
              const fresh = ch.countUnread() > 0;
              return (
                <li key={ch.cid}>
                  <button type="button" onClick={() => setWith(p)} className="flex w-full items-center gap-4 rounded-btn p-2 pr-3 text-left transition-colors duration-300 hover:bg-tag">
                    <Portrait name={p.name} src={p.imageUrl} seed={p.userId} small className="h-[52px] w-[52px] shrink-0 rounded-btn text-[1.6rem]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2 text-p4">
                          <span className="truncate">{p.name}</span>
                          {p.closed && <Icon name="block" className="h-4 w-4 shrink-0 text-muted" />}
                        </span>
                        <span className="shrink-0 text-[13px] text-muted">{when(m?.created_at)}</span>
                      </span>
                      <span className={cn("mt-[2px] block truncate text-[14px]", fresh ? "text-ink" : "text-muted")}>
                        {m?.user?.id === me && "You: "}
                        {m?.text}
                      </span>
                    </span>
                    {fresh && <span className="h-[9px] w-[9px] shrink-0 rounded-full bg-pink"><span className="sr-only">Unread</span></span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {inbox.length === 0 && <p className="px-2 text-p4 leading-[1.45] text-muted">No messages yet.</p>}
          {blockedOnly.length > 0 && (
            <div className="mt-6 border-t border-ink/10 px-2 pt-4 text-[14px] text-muted">
              <h3 className="font-normal">People you have blocked</h3>
              <ul className="mt-2">
                {blockedOnly.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between py-1">
                    {p.name}
                    <button type="button" onClick={() => setBlocked(p, false)} className="py-1 underline underline-offset-2 hover:text-ink">Unblock</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {client && withWhom && (
        <>
          <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-5">
            <div className="flex flex-col gap-[6px] py-3" aria-live="polite">
              {messages.map((m, i) => {
                const mine = m.user?.id === me;
                const next = messages[i + 1];
                return (
                  <div key={m.id} className={cn("flex max-w-[85%] flex-col", mine ? "items-end self-end" : "items-start self-start")}>
                    <Bubble mine={mine} text={m.text ?? ""} />
                    {(!next || next.user?.id !== m.user?.id) && <span className="px-1 pb-1 pt-[5px] text-[12px] leading-none text-muted">{when(m.created_at)}</span>}
                  </div>
                );
              })}
              {pending?.to === withWhom.userId && sentByMe <= pending.before && (
                <div className="flex max-w-[85%] flex-col items-end self-end opacity-60"><Bubble mine text={pending.text} /></div>
              )}
            </div>
          </div>

          {asking === "report" ? (
            <div className="m-3 max-h-[70%] shrink-0 overflow-y-auto max-md:m-[6px]">
              <ReportForm person={withWhom} onCancel={() => setAsking("")} onDone={() => void refresh().then(() => setAsking(""))} />
            </div>
          ) : asking === "block" ? (
            <div role="alert" className="m-3 rounded-box bg-white p-4 text-[14px]">
              <p className="leading-[1.45]">Neither of you can write here any more. {withWhom.name} will see that you blocked them.</p>
              <div className="mt-4 flex gap-[3px]">
                <button type="button" onClick={() => setBlocked(withWhom, true)} className="rounded-btn bg-pink-deep px-4 py-3 leading-none text-white hover:bg-night">Block</button>
                <button type="button" onClick={() => setAsking("")} className="rounded-btn bg-tag px-4 py-3 leading-none hover:bg-mist">Go back</button>
              </div>
            </div>
          ) : closed ? (
            <div className="m-3 shrink-0 max-md:m-[6px]">
              <div role="status" className="flex min-h-[64px] items-center gap-3 rounded-box bg-white py-[6px] pl-5 pr-[6px] text-p4">
                <Icon name="block" className="h-5 w-5 shrink-0 text-muted" />
                <span className="min-w-0 flex-1 leading-[1.3]">
                  {closed === "you" ? `You blocked ${withWhom.name}` : closed === "them" ? `${withWhom.name} has blocked you` : closed === "staff" ? "This is an organiser account" : "This account is no longer available"}
                </span>
                {closed === "you" && (
                  <button type="button" onClick={() => setBlocked(withWhom, false)} className="h-[46px] shrink-0 rounded-btn bg-tag px-5 text-[15px] transition-colors duration-300 hover:bg-night hover:text-white">Unblock</button>
                )}
              </div>
              <p className="flex pt-1 text-[14px] text-muted">
                <button type="button" onClick={() => setAsking("report")} className="flex h-10 items-center gap-2 rounded-btn px-3 transition-colors duration-300 hover:bg-tag hover:text-ink"><Icon name="flag" className="h-4 w-4" />Report</button>
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="m-3 shrink-0 max-md:m-[6px]"
            >
              <div className={cn("rounded-box border bg-white transition-colors duration-300", over ? "border-pink-deep" : "border-transparent focus-within:border-ink")}>
                <Allowance left={left} onRefill={refresh} />
                <div className="flex items-end gap-2 p-[6px]">
                  <label htmlFor="dm-input" className="sr-only">Message</label>
                  <textarea
                    id="dm-input"
                    value={text}
                    disabled={left === 0}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      void send();
                    }}
                    rows={1}
                    placeholder={left === 0 ? "Back tomorrow" : "Message"}
                    className="block max-h-[132px] min-h-[46px] min-w-0 flex-1 resize-none bg-transparent px-3 py-[11px] text-p4 leading-[1.4] outline-none [field-sizing:content] placeholder:text-muted"
                  />
                  {MESSAGE_MAX - text.length <= 100 && (
                    <span aria-label={over ? `${text.length - MESSAGE_MAX} characters too long` : `${MESSAGE_MAX - text.length} characters left`} className={cn("shrink-0 self-center text-[13px] tabular-nums", over ? "text-pink-deep" : "text-muted")}>
                      {MESSAGE_MAX - text.length}
                    </span>
                  )}
                  <button type="submit" aria-label="Send" disabled={!text.trim() || over || sending || left === 0} className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-btn bg-pink-deep text-white transition-colors duration-300 hover:bg-night disabled:bg-tag disabled:text-muted">
                    <Icon name="up" width={2.2} />
                  </button>
                </div>
              </div>
              <p className="flex gap-1 pt-1 text-[14px] text-muted">
                <button type="button" onClick={() => setAsking("report")} className="flex h-10 items-center gap-2 rounded-btn px-3 transition-colors duration-300 hover:bg-tag hover:text-ink"><Icon name="flag" className="h-4 w-4" />Report</button>
                <button type="button" onClick={() => setAsking("block")} className="flex h-10 items-center gap-2 rounded-btn px-3 transition-colors duration-300 hover:bg-tag hover:text-ink"><Icon name="block" className="h-4 w-4" />Block</button>
              </p>
            </form>
          )}
        </>
      )}
    </>
  );
}

function Bubble({ mine, text }: { mine: boolean; text: string }) {
  return (
    <p className={cn("max-w-full whitespace-pre-wrap break-words rounded-[16px] px-4 py-3 text-[15px] leading-[1.4]", mine ? "rounded-br-[4px] bg-pink-deep text-white" : "rounded-bl-[4px] bg-white")}>{text}</p>
  );
}

/** One quiet mark in the corner. Hover, focus or tap to read it. */
function SafetyNote() {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative shrink-0" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label="Before you share"
        aria-describedby="dm-safety"
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.preventDefault(); // closes the note, not the whole drawer
          setOpen(false);
        }}
        className="grid h-11 w-11 place-items-center rounded-btn transition-colors duration-300 hover:bg-white/40"
      >
        <span className="grid h-6 w-6 place-items-center rounded-full border-[1.75px] border-current">
          <Icon name="alert" className="h-[14px] w-[14px]" width={2.8} />
        </span>
      </button>
      <span
        id="dm-safety"
        role="tooltip"
        className={cn("absolute right-[-48px] top-[calc(100%+4px)] z-20 w-[272px] rounded-btn bg-night px-4 py-[14px] text-[14px] leading-[1.45] text-white transition-[opacity,translate] duration-300", open ? "opacity-100" : "pointer-events-none -translate-y-1 opacity-0")}
      >
        Feel free to move to Telegram or another app. Please keep sensitive information to yourself. Organisers can read chats here to keep everyone safe.
      </span>
    </span>
  );
}
