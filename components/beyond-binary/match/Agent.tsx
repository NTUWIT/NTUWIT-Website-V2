"use client";

import { UserButton } from "@clerk/nextjs";
import { useEffect, useRef, useState, useTransition } from "react";

import { ask, rewrite, saveProfile } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { DirectChat, ERRORS } from "@/components/beyond-binary/match/DirectChat";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { cn } from "@/lib/beyond-binary/cn";
import type { ProfileInput, PublicProfile } from "@/lib/match";

type Msg = { role: "user" | "assistant"; content: string; people?: PublicProfile[] };


const PROMPTS = ["who's good at frontend?", "anyone building with hardware?", "i need a designer for my team"];

export function Agent({
  initialProfile,
  hasProfile,
  imageUrl,
}: {
  initialProfile: ProfileInput;
  hasProfile: boolean;
  imageUrl: string | null;
}) {
  const [drawer, setDrawer] = useState(!hasProfile);
  const [chatWith, setChatWith] = useState<string | null | undefined>(undefined); // undefined = closed, null = inbox
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [thinking, startThinking] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [messages, thinking]);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || thinking) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    const seen = [...new Set(next.flatMap((m) => m.people?.map((p) => p.userId) ?? []))].slice(-6);
    startThinking(async () => {
      const res = await ask({ messages: next.map(({ role, content }) => ({ role, content })), seen });
      setMessages((m) => [
        ...m,
        "error" in res ? { role: "assistant", content: ERRORS[res.error] } : { role: "assistant", content: res.reply, people: res.people },
      ]);
    });
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-night font-sans text-white">
      <ProfileDrawer open={drawer} onClose={() => setDrawer(false)} initial={initialProfile} imageUrl={imageUrl} />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-4">
          <button
            type="button"
            onClick={() => setDrawer((o) => !o)}
            aria-expanded={drawer}
            className="glass rounded-btn px-4 py-2 text-[14px] hover:bg-night-soft"
          >
            {drawer ? "hide profile" : "your profile"}
          </button>
          <p className="text-[14px] text-white/50">wit agent</p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setChatWith(null)} className="glass rounded-btn px-4 py-2 text-[14px] hover:bg-night-soft">
              messages
            </button>
            <UserButton />
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5" aria-live="polite">
          <div className="mx-auto flex max-w-[760px] flex-col gap-6 py-8">
            {messages.length === 0 && (
              <div className="flex flex-col items-center gap-8 pt-[12vh] text-center">
                <h1 className="font-serif text-h4 lowercase max-md:text-h4-m">find and be found.</h1>
                <div className="flex flex-wrap justify-center gap-2">
                  {PROMPTS.map((p) => (
                    <button key={p} type="button" onClick={() => send(p)} className="rounded-btn border border-white/15 px-4 py-2 text-[14px] text-white/70 hover:border-pink hover:text-white">
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className="self-end rounded-box bg-night-soft px-4 py-3 text-p4 whitespace-pre-wrap">
                  {m.content}
                </p>
              ) : (
                <div key={i} className="flex flex-col gap-5">
                  <p className="text-[12px] text-white/40">wit agent</p>
                  <p className="-mt-3 text-p3 leading-[1.4] whitespace-pre-wrap text-white/90">{m.content}</p>
                  {m.people && m.people.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {m.people.map((p) => (
                        <PersonCard key={p.userId} p={p} onChat={() => setChatWith(p.userId)} />
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
            {thinking && <p className="animate-pulse text-white/40">thinking…</p>}
            <div ref={end} />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="mx-auto mb-5 flex w-[calc(100%-40px)] max-w-[760px] shrink-0 items-center gap-2 rounded-btn p-[6px] pl-5 glass"
        >
          <label htmlFor="agent-input" className="sr-only">
            ask the wit agent
          </label>
          <input
            id="agent-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={1500}
            placeholder="who are you looking for?"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-p4 outline-none placeholder:text-white/40"
          />
          <button type="submit" disabled={thinking || !input.trim()} className="group rounded-[8px] bg-pink px-6 py-3 text-[14px] transition-colors hover:bg-pink-deep disabled:opacity-40">
            <Roll text="Ask" />
          </button>
        </form>
      </main>

      {chatWith !== undefined && <DirectChat target={chatWith} onClose={() => setChatWith(undefined)} />}
    </div>
  );
}

function Avatar({ name, src, size = 48 }: { name: string; src: string | null; size?: number }) {
  return src ? (
    // Clerk-hosted avatar; next/image would need remotePatterns for one 48px thumbnail.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="rounded-box object-cover grayscale" style={{ width: size, height: size }} />
  ) : (
    <span className="grid place-items-center rounded-box bg-plum font-serif text-p3" style={{ width: size, height: size }}>
      {name.slice(0, 1).toLowerCase()}
    </span>
  );
}

function PersonCard({ p, onChat }: { p: PublicProfile; onChat: () => void }) {
  return (
    <article className="flex flex-col gap-3 rounded-box bg-night-soft p-4">
      <div className="flex items-center gap-3">
        <Avatar name={p.name} src={p.imageUrl} />
        <div className="min-w-0">
          <h3 className="truncate text-p4 text-pink-soft">{p.name}</h3>
          {p.location && <p className="truncate text-[12px] text-white/40">{p.location}</p>}
        </div>
      </div>
      {p.headline && <p className="text-[14px] leading-[1.3] text-white/70">{p.headline}</p>}
      {p.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {p.skills.slice(0, 6).map((s) => (
            <li key={s} className="rounded-[6px] bg-white/10 px-2 py-[3px] text-[11px]">
              {s}
            </li>
          ))}
        </ul>
      )}
      {p.links.length > 0 && (
        <ul className="flex flex-col gap-1 text-[12px]">
          {p.links.map((l) => (
            <li key={l} className="truncate">
              <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="text-dusk-soft underline underline-offset-2 hover:text-white">
                {l.replace(/^https:\/\/(www\.)?/, "")}
              </a>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onChat} className="group mt-auto rounded-[8px] bg-pink py-2 text-[14px] transition-colors hover:bg-pink-deep">
        <Roll text={`chat with ${p.name.split(" ")[0]}`} />
      </button>
    </article>
  );
}

const field = "w-full rounded-[8px] border border-white/10 bg-white/5 px-3 py-2 text-[14px] outline-none focus:border-pink";

function ProfileDrawer({
  open,
  onClose,
  initial,
  imageUrl,
}: {
  open: boolean;
  onClose: () => void;
  initial: ProfileInput;
  imageUrl: string | null;
}) {
  const [draft, setDraft] = useState(initial);
  // Kept as typed text so commas and spaces survive editing; split on save.
  const [skills, setSkills] = useState(initial.skills.join(", "));
  const [links, setLinks] = useState(initial.links.join("\n"));
  const [instruction, setInstruction] = useState("");
  const [status, setStatus] = useState("");
  const [busy, start] = useTransition();

  const current = (): ProfileInput => ({
    ...draft,
    skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
    links: links.split(/\s+/).filter(Boolean),
  });
  const set = (k: keyof ProfileInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  const onRewrite = () =>
    start(async () => {
      setStatus("");
      const res = await rewrite({ draft: current(), instruction });
      if ("error" in res) return setStatus(ERRORS[res.error]);
      setDraft(res.draft);
      setSkills(res.draft.skills.join(", "));
      setInstruction("");
      setStatus(`${res.note || "updated"}, not saved yet.`);
    });

  const onSave = () =>
    start(async () => {
      const res = await saveProfile(current());
      setStatus("error" in res ? ERRORS[res.error] : "saved.");
    });

  return (
    <aside
      aria-label="your profile"
      className={cn(
        "z-20 shrink-0 overflow-hidden bg-night-soft transition-[width] duration-500 ease-out max-md:fixed max-md:inset-y-0 max-md:left-0",
        open ? "w-[400px] max-md:w-full" : "w-0",
      )}
    >
      <div className="flex h-full w-[400px] flex-col max-md:w-screen" inert={!open}>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-p1 lowercase">your profile</h2>
            <span className="group relative">
              <button type="button" aria-describedby="share-note" aria-label="privacy note" className="grid h-5 w-5 place-items-center rounded-full bg-pink text-[12px] font-bold">
                !
              </button>
              <span
                id="share-note"
                role="tooltip"
                className="invisible absolute left-0 top-7 z-30 w-60 rounded-box bg-white p-3 text-[12px] leading-[1.35] text-ink opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
              >
                every participant can see this. only put info here you&apos;re ok sharing with the world.
              </span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="text-[14px] text-white/50 hover:text-white">
            close
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4">
          <div className="flex items-center gap-3">
            <Avatar name={draft.name || "?"} src={imageUrl} size={56} />
            <label className="flex-1 text-[12px] text-white/50">
              name
              <input value={draft.name} onChange={set("name")} maxLength={60} className={field} />
            </label>
          </div>
          <label className="text-[12px] text-white/50">
            headline
            <input value={draft.headline} onChange={set("headline")} maxLength={120} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            location
            <input value={draft.location} onChange={set("location")} maxLength={80} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            skills, comma separated
            <input value={skills} onChange={(e) => setSkills(e.target.value)} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            what i&apos;m building
            <textarea value={draft.building} onChange={set("building")} maxLength={600} rows={2} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            looking for
            <textarea value={draft.lookingFor} onChange={set("lookingFor")} maxLength={400} rows={2} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            about
            <textarea value={draft.bio} onChange={set("bio")} maxLength={1200} rows={5} className={field} />
          </label>
          <label className="text-[12px] text-white/50">
            links, one per line
            <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={2} className={field} />
          </label>
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={draft.listed} onChange={(e) => setDraft((d) => ({ ...d, listed: e.target.checked }))} className="accent-pink" />
            let the agent suggest me to others
          </label>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 px-5 py-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (instruction.trim()) onRewrite();
            }}
            className="flex gap-2"
          >
            <label htmlFor="rewrite" className="sr-only">
              ask the agent to edit your profile
            </label>
            <input
              id="rewrite"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              maxLength={500}
              placeholder="write me a better bio"
              className={field}
            />
            <button type="submit" disabled={busy || !instruction.trim()} className="shrink-0 rounded-[8px] border border-white/15 px-4 text-[14px] hover:border-pink disabled:opacity-40">
              rewrite
            </button>
          </form>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] text-white/60" role="status">
              {busy ? "working…" : status}
            </p>
            <button type="button" onClick={onSave} disabled={busy} className="group shrink-0 rounded-[8px] bg-pink px-6 py-3 text-[14px] transition-colors hover:bg-pink-deep disabled:opacity-40">
              <Roll text="Save" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
