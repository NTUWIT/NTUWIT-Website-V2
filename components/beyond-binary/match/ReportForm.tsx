"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { reportPerson } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { ERRORS, REPORT_REASONS, type ReportReason } from "@/lib/beyond-binary/match/schema";
import { inputStyle } from "./Field";

/** Pick a reason, send. The organisers get the profile and the whole conversation as they are now. */
export function ReportForm({ person, onCancel, onDone }: { person: { userId: string; name: string }; onCancel: () => void; onDone: (blocked: boolean) => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [block, setBlock] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const send = async () => {
    if (!reason || state !== "idle") return;
    setState("sending");
    setError("");
    const res = await reportPerson({ id: person.userId, reason, note, block }).catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) {
      setState("idle");
      return setError(ERRORS[res.error]);
    }
    setState("sent");
    setTimeout(() => onDone(block), 1900);
  };

  if (state === "sent")
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-box bg-white px-4 py-8 text-center">
        <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.4, ease: [0.215, 0.61, 0.355, 1] }} className="grid h-14 w-14 place-items-center rounded-full bg-[#15803D] text-white">
          <Icon name="check" className="h-7 w-7" width={2.4} />
        </motion.span>
        <p className="text-p3">Thank you. We are on it.</p>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
      className="rounded-box bg-white p-4"
    >
      <fieldset>
        <legend className="text-p3 tracking-[-0.01em]">What happened?</legend>
        <div className="mt-3 flex flex-wrap gap-[5px]">
          {(Object.entries(REPORT_REASONS) as [ReportReason, string][]).map(([id, label]) => (
            <label key={id} className={cn("cursor-pointer rounded-btn border px-3 py-[10px] text-[14px] leading-none transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink", reason === id ? "border-night bg-night text-white" : "border-ink/15 hover:border-ink")}>
              <input type="radio" name="reason" className="sr-only" checked={reason === id} onChange={() => setReason(id)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} aria-label="Anything to add (optional)" placeholder="Anything to add (optional)" className={cn(inputStyle, "mt-3 block resize-none !bg-card text-[15px]")} />
      <label className="mt-3 flex cursor-pointer items-center gap-3 text-[15px]">
        <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="h-5 w-5 accent-pink-deep" />
        Block {person.name} too
      </label>
      <p className="mt-3 text-[13px] leading-[1.4] text-muted">We will read this chat. {person.name} is not told about the report.</p>
      {error && <p role="alert" className="mt-2 text-[14px] text-pink-deep">{error}</p>}
      <div className="mt-4 flex gap-1">
        <button type="submit" disabled={!reason || state === "sending"} className="h-12 flex-1 rounded-btn bg-pink-deep text-p4 text-white transition-colors duration-300 hover:bg-night disabled:bg-tag disabled:text-muted">
          {state === "sending" ? "Sending" : "Send report"}
        </button>
        <button type="button" onClick={onCancel} className="h-12 rounded-btn bg-tag px-5 text-p4 transition-colors duration-300 hover:bg-mist">Cancel</button>
      </div>
    </form>
  );
}
