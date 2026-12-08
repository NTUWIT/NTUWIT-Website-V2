"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { email, REGISTER_URL } from "@/lib/beyond-binary/data";
import { useUI } from "@/components/beyond-binary/providers/UIProvider";
import { MediaSlot } from "@/components/beyond-binary/ui/MediaSlot";
import { RECAP_POSTER, RECAP_VIDEO } from "@/lib/beyond-binary/media";
import { Star } from "@/components/beyond-binary/ui/Logo";
import { Roll } from "@/components/beyond-binary/ui/Roll";
import { HoverArrow } from "@/components/beyond-binary/ui/Button";
import { cn } from "@/lib/beyond-binary/cn";

const ease = [0.215, 0.61, 0.355, 1] as const;

function Backdrop({ onClose, className }: { onClose: () => void; className?: string }) {
  return (
    <motion.button
      type="button"
      aria-label="Close"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease }}
      className={cn("fixed inset-0 z-[90] cursor-default bg-black/70", className)}
    />
  );
}

function CloseX({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className="fixed right-6 top-6 z-[95] grid h-8 w-8 place-items-center text-white hover:opacity-70"
    >
      <svg viewBox="0 0 14 14" className="h-[15px] w-[15px]" fill="none" aria-hidden="true">
        <path d="M1 1l12 12M13 1 1 13" stroke="currentColor" strokeWidth="2.4" />
      </svg>
    </button>
  );
}

/* ------------------------------- Reel ------------------------------- */
function Reel({ onClose }: { onClose: () => void }) {
  return (
    <>
      <Backdrop onClose={onClose} className="bg-black/90" />
      <CloseX onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.7, ease }}
        className="pointer-events-none fixed inset-0 z-[92] grid place-items-center p-6 max-md:p-3"
      >
        <MediaSlot
          src={RECAP_VIDEO}
          poster={RECAP_POSTER}
          fill="bg-night"
          label="recap-video"
          className="pointer-events-auto aspect-video w-full max-w-[1280px] rounded-box"
        />
      </motion.div>
    </>
  );
}

/* --------------------------- Save the dates --------------------------- */
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
/** The event week sits in February 2027; the calendar opens there. */
const EVENT_MONTH = { year: 2027, month: 1 };

function Book({ onClose }: { onClose: () => void }) {
  const [offset, setOffset] = useState(0);
  const view = useMemo(() => new Date(EVENT_MONTH.year, EVENT_MONTH.month + offset, 1), [offset]);
  const daysIn = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const lead = view.getDay();
  const month = view.toLocaleString("en-GB", { month: "long" });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const inEventMonth = offset === 0;

  const eventDay = (d: number) => inEventMonth && d >= 9 && d <= 13;

  return (
    <>
      <Backdrop onClose={onClose} />
      <CloseX onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[92] grid place-items-center p-3">
      <motion.div
        role="dialog"
        aria-label="Save the dates"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.6, ease }}
        className="pointer-events-auto flex max-h-[calc(100svh-80px)] w-[min(92vw,840px)] overflow-auto rounded-[8px] border border-white/10 bg-[#181818] text-white max-md:flex-col"
      >
        <div className="w-[222px] shrink-0 border-r border-white/10 p-5 max-md:w-full max-md:border-b max-md:border-r-0">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-night text-pink">
            <Star className="h-3" />
          </span>
          <p className="mt-3 text-[13px] text-white/60">NTU Women in Tech</p>
          <p className="mt-1 text-[19px] font-medium">Beyond Binary 2027</p>
          <ul className="mt-3 space-y-3 text-[13px] text-white/90">
            <li>◷ 5 days, 9 to 13 Feb</li>
            <li>▣ At NTU, with online rounds</li>
            <li>◍ All times in SGT (you&apos;re in {tz})</li>
          </ul>
          <a
            href={REGISTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-6 flex h-[42px] items-center justify-center rounded-[6px] bg-pink text-[13px] font-medium text-white transition-colors hover:bg-pink-deep"
          >
            <Roll text="Register Now" />
            <HoverArrow />
          </a>
        </div>
        <div className="flex-1 p-5">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-medium">
              {month} <span className="text-white/60">{view.getFullYear()}</span>
            </p>
            <div className="flex gap-3 text-white/60">
              <button type="button" aria-label="Previous month" disabled={offset <= -2} onClick={() => setOffset((o) => o - 1)} className="disabled:opacity-30">
                ‹
              </button>
              <button type="button" aria-label="Next month" disabled={offset >= 1} onClick={() => setOffset((o) => o + 1)} className="disabled:opacity-30">
                ›
              </button>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-7 gap-1 text-center text-[11px] font-medium tracking-wide text-white/80">
            {DAYS.map((d) => (
              <span key={d} className="pb-3">
                {d}
              </span>
            ))}
            {Array.from({ length: lead }).map((_, i) => (
              <span key={`l${i}`} />
            ))}
            {Array.from({ length: daysIn }).map((_, i) => {
              const d = i + 1;
              const on = eventDay(d);
              return (
                <span
                  key={d}
                  className={cn(
                    "grid aspect-square place-items-center rounded-[6px] text-[13px]",
                    on ? "bg-white/15 font-medium text-white" : "text-white/40",
                  )}
                >
                  {d}
                </span>
              );
            })}
          </div>
        </div>
      </motion.div>
      </div>
    </>
  );
}

/* ----------------------------- Get in touch ----------------------------- */
function Mail({ onClose }: { onClose: () => void }) {
  const [from, setFrom] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams({ subject, body: `${body}\n\n— ${from}` }).toString().replace(/\+/g, "%20");
    window.location.href = `mailto:${email}?${q}`;
  };

  return (
    <>
      <Backdrop onClose={onClose} className="bg-transparent" />
      <div className="pointer-events-none fixed inset-0 z-[92] grid place-items-center p-3">
      <motion.form
        onSubmit={send}
        role="dialog"
        aria-label="Get in touch"
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.6, ease }}
        className="pointer-events-auto flex h-[540px] max-h-[calc(100svh-40px)] w-[735px] max-w-full flex-col overflow-hidden rounded-box text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,.5)] glass"
      >
        <div className="relative flex h-[38px] shrink-0 items-center gap-[6px] bg-[#191919] px-3">
          <button type="button" aria-label="Close" onClick={onClose} className="h-3 w-3 rounded-full bg-[#FF5F57]" />
          <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
          <span className="h-3 w-3 rounded-full bg-[#7D7D7D]" />
          <span className="absolute inset-x-0 text-center text-[14px]">Get in touch</span>
        </div>
        <div className="flex flex-1 flex-col bg-gradient-to-b from-white/[.08] to-black/30 px-5">
          <label className="flex items-center gap-2 border-b border-white/10 py-3 text-[14px]">
            <span className="text-white/90">To</span>
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-white/15 px-2 py-1">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-pink text-night">
                <Star className="h-[6px]" />
              </span>
              NTU Women in Tech
            </span>
            <span className="text-white/90">({email})</span>
          </label>
          <label className="flex items-center gap-2 border-b border-white/10 py-3 text-[14px]">
            <span>From</span>
            <input
              type="email"
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="your@email.com"
              className="flex-1 bg-transparent outline-none placeholder:text-white/30"
            />
          </label>
          <label className="flex items-center gap-2 border-b border-white/10 py-3 text-[14px]">
            <span>Subject</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="A question about Beyond Binary"
              className="flex-1 bg-transparent outline-none placeholder:text-white/30"
            />
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Say something..."
            className="flex-1 resize-none bg-transparent py-4 text-[14px] outline-none placeholder:text-white/30"
          />
        </div>
        <div className="flex shrink-0 justify-end border-t border-white/10 bg-black/20 p-3">
          <button type="submit" className="group inline-flex items-center rounded-[8px] bg-white/15 px-8 py-[14px] text-[14px] hover:bg-pink">
            <Roll text="Send" />
            <HoverArrow />
          </button>
        </div>
      </motion.form>
      </div>
    </>
  );
}

/* ----------------------------- Cookies panel ----------------------------- */
function Cookies({ onClose }: { onClose: () => void }) {
  const { setCookies } = useUI();
  const [gtm, setGtm] = useState<"allow" | "deny" | null>(null);
  const pick = (v: "allow" | "deny") => setGtm(v);
  const box = (on: boolean) => (
    <span className={cn("inline-block h-[9px] w-[9px] border border-current", on && "bg-current")} />
  );
  return (
    <>
      <Backdrop onClose={onClose} className="bg-white/50" />
      <div className="pointer-events-none fixed inset-0 z-[92] grid place-items-center p-3">
      <motion.div
        role="dialog"
        aria-label="Cookies management panel"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.6, ease }}
        className="pointer-events-auto relative w-[526px] max-w-full text-white"
      >
        <button
          type="button"
          onClick={() => {
            setCookies("custom");
            onClose();
          }}
          className="absolute -top-[22px] right-[18px] rounded-t-[4px] bg-[#222] px-3 py-1 text-[11px]"
        >
          Close
        </button>
        <div className="overflow-hidden rounded-[6px] bg-[#222] shadow-[0_20px_60px_rgba(0,0,0,.4)]">
          <div className="px-6 pb-4 pt-5 text-center">
            <p className="text-[19px]">Cookies management panel</p>
            <p className="mx-auto mt-4 max-w-[400px] border-t border-white/10 pt-3 text-[12px] leading-[1.35]">
              By allowing these third party services, you accept their cookies and the use of tracking technologies
              necessary for their proper functioning.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-white/10 px-3 py-3 text-[13px]">
            <span>Preference for all services</span>
            <span className="flex gap-1 text-[11px] text-white/60">
              <button type="button" onClick={() => pick("allow")} className="flex items-center gap-1 border border-white/15 px-2 py-1 hover:text-white">
                {box(gtm === "allow")} Allow all cookies
              </button>
              <button type="button" onClick={() => pick("deny")} className="flex items-center gap-1 border border-white/15 px-2 py-1 hover:text-white">
                {box(gtm === "deny")} Deny all cookies
              </button>
            </span>
          </div>
          <div className="bg-white text-ink">
            <p className="inline-block bg-[#222] px-3 py-1 text-[11px] text-white">+ Mandatory cookies</p>
            <p className="bg-tag px-3 py-4 text-[11px] leading-[1.3]">
              This site uses cookies necessary for its proper functioning which
              <br />
              cannot be deactivated.
            </p>
            <p className="mt-4 inline-block bg-[#222] px-3 py-1 text-[11px] text-white">+ APIs</p>
            <div className="flex items-center justify-between bg-tag px-3 py-3">
              <span>
                <span className="block text-[13px]">Google Tag Manager</span>
                <span className="block text-[9px] text-ink/60">Read more - View the official website</span>
              </span>
              <span className="flex gap-1 text-[11px] text-ink/60">
                <button type="button" onClick={() => pick("allow")} className="flex items-center gap-1 border border-ink/20 px-2 py-1">
                  {box(gtm === "allow")} Allow
                </button>
                <button type="button" onClick={() => pick("deny")} className="flex items-center gap-1 border border-ink/20 px-2 py-1">
                  {box(gtm === "deny")} Deny
                </button>
              </span>
            </div>
          </div>
        </div>
      </motion.div>
      </div>
    </>
  );
}

export function Modals() {
  const { modal, closeModal } = useUI();
  return (
    <AnimatePresence>
      {modal === "reel" && <Reel key="reel" onClose={closeModal} />}
      {modal === "book" && <Book key="book" onClose={closeModal} />}
      {modal === "mail" && <Mail key="mail" onClose={closeModal} />}
      {modal === "cookies" && <Cookies key="cookies" onClose={closeModal} />}
    </AnimatePresence>
  );
}
