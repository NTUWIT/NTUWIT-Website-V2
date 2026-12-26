"use client";

import { useState, useTransition } from "react";

import { blockAccount, finishReport, sendAlert, unblockAccount, type Result } from "@/app/(wit)/(admin)/admin/matching/actions";
import { PrimaryButton, SecondaryButton, Spinner } from "@/components/ide/primitives";

/** Runs an admin action and says so if it fails. */
function useAction() {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const act = (work: () => Promise<Result>, done?: () => void) =>
    start(async () => {
      setError("");
      const r = await work().catch((): Result => ({ ok: false, error: "That did not work. Please try again." }));
      if (r.ok) done?.();
      else setError(r.error);
    });
  return { busy, error, act };
}

const field = "w-full rounded-control bg-ide-panel-2 px-3 py-2.5 text-sm text-ide-ink outline-none placeholder:text-ide-ink-3 focus-visible:outline-2 focus-visible:outline-ide-accent";

function Ask({ label, placeholder, confirm, onSend, onCancel, busy, error }: { label: string; placeholder: string; confirm: string; onSend: (text: string) => void; onCancel: () => void; busy: boolean; error: string }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend(text);
      }}
      className="w-full max-w-md"
    >
      <label className="block text-xs text-ide-ink-3">
        {label}
        <input autoFocus value={text} maxLength={200} placeholder={placeholder} onChange={(e) => setText(e.target.value)} className={`${field} mt-1.5`} />
      </label>
      {error && <p role="alert" className="mt-2 text-xs text-ide-fail">{error}</p>}
      <div className="mt-3 flex gap-2">
        <PrimaryButton type="submit" disabled={busy}>{busy && <Spinner />}{confirm}</PrimaryButton>
        <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
      </div>
    </form>
  );
}

export function BlockControl({ userId, banned }: { userId: string; banned: string | null }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, act } = useAction();
  if (asking)
    return <Ask label="Why? Other organisers will see this." placeholder="Harassing messages" confirm="Block account" busy={busy} error={error} onCancel={() => setAsking(false)} onSend={(t) => act(() => blockAccount(userId, t), () => setAsking(false))} />;
  return (
    <span className="flex flex-col items-end gap-1">
      {banned !== null ? (
        <SecondaryButton disabled={busy} onClick={() => act(() => unblockAccount(userId))}>{busy && <Spinner />}Unblock</SecondaryButton>
      ) : (
        <SecondaryButton onClick={() => setAsking(true)} className="!text-ide-fail">Block</SecondaryButton>
      )}
      {error && <span role="alert" className="text-xs text-ide-fail">{error}</span>}
    </span>
  );
}

export function CloseControl({ reportId }: { reportId: string }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, act } = useAction();
  if (asking)
    return <Ask label="What was decided?" placeholder="Warned by email" confirm="Close report" busy={busy} error={error} onCancel={() => setAsking(false)} onSend={(t) => act(() => finishReport(reportId, t), () => setAsking(false))} />;
  return <PrimaryButton onClick={() => setAsking(true)}>Close report</PrimaryButton>;
}

/** Saves the receipt as a text file. */
export function ReceiptButton({ name, text }: { name: string; text: string }) {
  return (
    <SecondaryButton
        onClick={() => {
          const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
          Object.assign(document.createElement("a"), { href: url, download: `${name}.txt` }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        Download receipt
      </SecondaryButton>
  );
}

/** Tests the Telegram alert, or sends one again for a report that was missed. */
export function AlertButton({ reportId }: { reportId?: string }) {
  const { busy, error, act } = useAction();
  const [sent, setSent] = useState(false);
  return (
    <span className="flex flex-wrap items-center gap-3">
      <SecondaryButton disabled={busy} onClick={() => act(() => sendAlert(reportId), () => setSent(true))}>
        {busy && <Spinner />}
        {sent ? "Sent" : reportId ? "Send alert again" : "Test Telegram alert"}
      </SecondaryButton>
      {error && <span role="alert" className="text-xs text-ide-fail">{error}</span>}
    </span>
  );
}
