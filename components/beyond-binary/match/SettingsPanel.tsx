"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

import { deleteAccount, downloadMyData, listDevices, signOutDevice } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { CloseButton, Icon, type IconName } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { HOME_PATH, PRIVACY_PATH, RULES_PATH, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { ERRORS, type Device } from "@/lib/beyond-binary/match/schema";
import { forgetSearches } from "./searches";

const ago = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function since(at: string) {
  const mins = Math.round((Date.parse(at) - Date.now()) / 60_000);
  if (mins > -5) return "Active now";
  if (mins > -60) return ago.format(mins, "minute");
  if (mins > -60 * 24) return ago.format(Math.round(mins / 60), "hour");
  return ago.format(Math.round(mins / 1440), "day");
}

/** The account, as opposed to the profile: where it is signed in, its data, and how to leave. */
export function SettingsPanel({ userId, hasProfile, staff, onClose }: { userId: string; hasProfile: boolean; staff: boolean; onClose: () => void }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState("");
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => listDevices().then((r) => ("error" in r ? setError(ERRORS[r.error]) : setDevices(r)), () => setError(ERRORS.unavailable)), []);
  useEffect(() => {
    void load();
  }, [load]);

  const end = async (id: string) => {
    setLeaving(id);
    setError("");
    const r = await signOutDevice(id).catch(() => ({ error: "unavailable" as const }));
    if ("error" in r) setError(ERRORS[r.error]);
    else setDevices((all) => all && all.filter((d) => d.current || (id !== "others" && d.id !== id)));
    setLeaving("");
  };

  const leave = () => {
    forgetSearches(userId);
    void signOut({ redirectUrl: TEAMMATE_URL });
  };

  const download = async () => {
    setError("");
    const res = await downloadMyData().catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) return setError(ERRORS[res.error]);
    const url = URL.createObjectURL(new Blob([res.data], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "beyond-binary-data.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const remove = async () => {
    setDeleting(true);
    setError("");
    const res = await deleteAccount().catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) {
      setDeleting(false);
      return setError(ERRORS[res.error]);
    }
    forgetSearches(userId);
    // The account is gone, so signing out can fail. Leaving is what matters.
    await signOut({ redirectUrl: HOME_PATH }).catch(() => {});
    window.location.assign(HOME_PATH);
  };

  const others = devices?.filter((d) => !d.current) ?? [];
  const withGoogle = user?.externalAccounts?.some((a) => a.provider === "google");

  return (
    <>
      <div className="relative m-3 flex shrink-0 items-center justify-between p-3 pl-5 max-md:m-[6px]">
        <span aria-hidden="true" className="fill-dusk-glow !absolute inset-0 rounded-box" />
        <h2 className="relative text-h5 font-normal leading-[1.1] tracking-[-0.02em] max-md:text-h5-m">Settings</h2>
        <CloseButton onClick={onClose} className="relative" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 max-md:px-[6px]">
        <p role="alert" className={cn("px-2 text-[14px] text-pink-deep", error && "pb-3")}>{error}</p>

        <Group title="Signed in as">
          <div className="flex items-center gap-3 px-4 py-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-p4">{user?.primaryEmailAddress?.emailAddress ?? ""}</span>
              {withGoogle && <span className="mt-1 block text-[14px] text-muted">With Google</span>}
            </span>
            <Small onClick={leave} icon="out">Sign out</Small>
          </div>
        </Group>

        <Group title="Devices" action={others.length > 1 ? <button type="button" disabled={leaving !== ""} onClick={() => end("others")} className="text-[14px] underline underline-offset-4 hover:text-pink-deep">Sign out all others</button> : null}>
          {!devices && !error && (
            <div className="flex justify-center gap-[6px] py-7" role="status">
              <span className="sr-only">Loading</span>
              {[0, 1, 2].map((n) => <span key={n} aria-hidden="true" className="typing-dot h-2 w-2 rounded-full bg-pink" style={{ animationDelay: `${n * 160}ms` }} />)}
            </div>
          )}
          <ul className="divide-y divide-ink/10">
            {devices?.map((d) => (
              <li key={d.id} className={cn("flex items-center gap-3 px-4 py-4 transition-opacity duration-300", (leaving === d.id || (leaving === "others" && !d.current)) && "opacity-40")}>
                <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-btn", d.current ? "bg-pink-deep text-white" : "bg-tag")}>
                  <Icon name={d.mobile ? "phone" : "laptop"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-p4 leading-[1.25]">{d.name}</span>
                  <span className="mt-[2px] block truncate text-[14px] text-muted">{[d.current ? "This device" : since(d.seenAt), d.place].filter(Boolean).join(", ")}</span>
                </span>
                {!d.current && <Small onClick={() => end(d.id)} label={`Sign out ${d.name}`}>Sign out</Small>}
              </li>
            ))}
          </ul>
        </Group>

        <Group title="Your data">
          {hasProfile && <Row icon={saved ? "check" : "download"} onClick={download}>{saved ? "Downloaded" : "Download my data"}</Row>}
          <Row icon="lock" href={PRIVACY_PATH}>Privacy notice</Row>
          <Row icon="flag" href={RULES_PATH}>Rules</Row>
        </Group>

        {/* Admin accounts are removed in Clerk, so that nobody deletes the console's keys by accident. */}
        {!staff && <Group title="Leave">
          {asking ? (
            <div role="alert" className="p-4">
              <p className="text-p4 leading-[1.4]">Your profile and sign-in will be deleted for good. People you wrote to keep the conversation, without your name.</p>
              <div className="mt-4 flex gap-1">
                <button type="button" onClick={remove} disabled={deleting} className="h-12 flex-1 rounded-btn bg-pink-deep text-p4 text-white transition-colors duration-300 hover:bg-night disabled:opacity-60">{deleting ? "Deleting" : "Delete account"}</button>
                <button type="button" onClick={() => setAsking(false)} disabled={deleting} className="h-12 rounded-btn bg-tag px-5 text-p4 transition-colors duration-300 hover:bg-mist">Keep it</button>
              </div>
            </div>
          ) : (
            <Row icon="trash" danger onClick={() => setAsking(true)}>Delete my account</Row>
          )}
        </Group>}
      </div>
    </>
  );
}

function Group({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <div className="flex items-center justify-between px-2 pb-[10px]">
        <h3 className="text-[15px] font-normal text-muted">{title}</h3>
        {action}
      </div>
      <div className="overflow-hidden rounded-box bg-white">{children}</div>
    </section>
  );
}

function Small({ icon, label, onClick, children }: { icon?: IconName; label?: string; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="flex h-10 shrink-0 items-center gap-2 rounded-btn bg-tag px-4 text-[14px] transition-colors duration-300 hover:bg-night hover:text-white">
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}

function Row({ icon, danger, href, onClick, children }: { icon: IconName; danger?: boolean; href?: string; onClick?: () => void; children: string }) {
  const cls = cn("flex h-[56px] w-full items-center gap-4 border-b border-ink/10 px-4 text-left text-p4 transition-colors duration-300 last:border-0 hover:bg-tag", danger && "text-pink-deep");
  const inside = (
    <>
      <Icon name={icon} />
      {children}
    </>
  );
  return href ? <a href={href} target="_blank" className={cls}>{inside}</a> : <button type="button" onClick={onClick} className={cls}>{inside}</button>;
}
