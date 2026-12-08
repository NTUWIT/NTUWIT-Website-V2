"use client";

import { useEffect, useReducer, useState } from "react";
import { StreamChat, type Channel } from "stream-chat";

import { chatSession, startChat } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { cn } from "@/lib/beyond-binary/cn";

export const ERRORS = {
  signed_out: "you've been signed out. refresh to sign in again.",
  rate_limited: "slow down a little, try again in a minute.",
  agent_failed: "i couldn't think that one through. try again?",
  invalid: "something in there didn't look right. links need https://.",
  not_found: "they're not around anymore.",
  no_profile: "save your profile first so people know who's messaging.",
} as const;

/**
 * 1:1 messages over Stream Chat. Connects only while this panel is open.
 * ponytail: Stream's free plan allows 100 concurrent connections, so nobody
 * holds a socket while just browsing. Cost: no live unread badge when closed.
 */
export function DirectChat({ target, onClose }: { target: string | null; onClose: () => void }) {
  const [client, setClient] = useState<StreamChat | null>(null);
  const [me, setMe] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<Channel | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    let c: StreamChat | null = null;
    let cancelled = false;
    (async () => {
      const s = await chatSession();
      if ("error" in s) return setError(ERRORS[s.error]);
      c = new StreamChat(s.apiKey);
      await c.connectUser({ id: s.userId, name: s.name, image: s.image }, s.token);
      if (cancelled) return void c.disconnectUser();
      const list = await c.queryChannels(
        { type: "messaging", members: { $in: [s.userId] } },
        { last_message_at: -1 },
        { limit: 30 },
      );
      c.on("message.new", rerender);
      setMe(s.userId);
      setChannels(list);
      setClient(c);
    })().catch(() => setError("couldn't connect to messages."));
    return () => {
      cancelled = true;
      void c?.disconnectUser();
    };
  }, []);

  useEffect(() => {
    if (!client || !target) return;
    startChat(target)
      .then(async (r) => {
        if ("error" in r) return setError(ERRORS[r.error]);
        const ch = client.channel("messaging", r.channelId);
        await ch.watch();
        setChannels((list) => (list.some((x) => x.cid === ch.cid) ? list : [ch, ...list]));
        setActive(ch);
      })
      .catch(() => setError("couldn't open that chat."));
  }, [client, target]);

  const other = (ch: Channel) => Object.values(ch.state.members).find((m) => m.user_id !== me)?.user;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!active || !t) return;
    setText("");
    await active.sendMessage({ text: t.slice(0, 2000) }).catch(() => setError("message didn't send."));
  };

  return (
    <aside aria-label="messages" className="flex w-[380px] shrink-0 flex-col border-l border-white/10 bg-night-soft max-md:fixed max-md:inset-0 max-md:z-30 max-md:w-full">
      <div className="flex items-center justify-between px-5 py-4">
        {active ? (
          <button type="button" onClick={() => setActive(null)} className="text-[14px] text-white/50 hover:text-white">
            ← all messages
          </button>
        ) : (
          <h2 className="font-serif text-p1 lowercase">messages</h2>
        )}
        <button type="button" onClick={onClose} className="text-[14px] text-white/50 hover:text-white">
          close
        </button>
      </div>

      {error && <p className="px-5 pb-3 text-[13px] text-pink-soft" role="alert">{error}</p>}
      {!client && !error && <p className="animate-pulse px-5 text-white/40">connecting…</p>}

      {client && !active && (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {channels.map((ch) => (
            <li key={ch.cid}>
              <button type="button" onClick={() => setActive(ch)} className="w-full px-5 py-3 text-left hover:bg-white/5">
                <span className="block text-p4 text-pink-soft">{other(ch)?.name ?? "someone"}</span>
                <span className="block truncate text-[13px] text-white/50">{ch.state.messages.at(-1)?.text ?? ""}</span>
              </button>
            </li>
          ))}
          {channels.length === 0 && <li className="px-5 text-white/40">no messages yet.</li>}
        </ul>
      )}

      {active && (
        <>
          <p className="px-5 pb-2 text-p3 text-pink-soft">{other(active)?.name}</p>
          <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-5" aria-live="polite">
            <div className="flex flex-col gap-2 py-2">
              {active.state.messages.map((m) => (
                <p
                  key={m.id}
                  className={cn(
                    "max-w-[85%] rounded-box px-3 py-2 text-[14px] whitespace-pre-wrap",
                    m.user?.id === me ? "self-end bg-pink" : "self-start bg-white/10",
                  )}
                >
                  {m.text}
                </p>
              ))}
            </div>
          </div>
          <form onSubmit={send} className="flex gap-2 p-4">
            <label htmlFor="dm-input" className="sr-only">
              message
            </label>
            <input
              id="dm-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              autoComplete="off"
              className="min-w-0 flex-1 rounded-[8px] border border-white/10 bg-white/5 px-3 py-2 text-[14px] outline-none focus:border-pink"
            />
            <button type="submit" className="group rounded-[8px] bg-pink px-4 text-[14px] hover:bg-pink-deep">
              <Roll text="Send" />
            </button>
          </form>
        </>
      )}
    </aside>
  );
}
