"use client";

import { useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { saveProfile, syncPhoto } from "@/app/(beyond-binary)/beyond-binary/match/actions";
import { CloseButton, Icon } from "@/components/beyond-binary/ui/Icons";
import { cn } from "@/lib/beyond-binary/cn";
import { PRIVACY_PATH, RULES_PATH } from "@/lib/beyond-binary/data";
import { suggestedSkills } from "@/lib/beyond-binary/match/catalog";
import { CONSENT_VERSION, ERRORS, personalDetail, type ProfileInput } from "@/lib/beyond-binary/match/schema";
import { Field, FieldNote } from "./Field";
import { Portrait } from "./Portrait";
import { SaveButton, type SaveState } from "./SaveButton";
import { WordPicker } from "./WordPicker";

type Props = {
  onClose: () => void;
  userId: string;
  initial: ProfileInput;
  saved: boolean;
  photo: string | null;
  onPhoto: (url: string | null) => void;
  onSaved: (p: ProfileInput) => void;
};

type Errors = Partial<Record<"name" | "tagline" | "roles" | "skills" | "traits" | "about" | "building" | "link0" | "link1" | "agreed", string>>;

/**
 * Crops to a square and re-encodes in the browser. Smaller to load, and it drops everything a phone
 * hides inside a photo, such as where it was taken.
 */
async function preparePhoto(file: File): Promise<File> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(img.width, img.height);
  const size = Math.min(800, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  img.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new Error("Could not read that image");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

/** "github.com/ada" is a perfectly good way to write a link. */
const toLink = (s: string) => {
  const t = s.trim();
  return !t || /^[a-z]+:/i.test(t) ? t.replace(/^http:/i, "https:") : `https://${t}`;
};
const isLink = (s: string) => {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname.includes(".");
  } catch {
    return false;
  }
};

function check(p: ProfileInput, links: string[], agreed: boolean): Errors {
  const e: Errors = {};
  if (!p.name.trim()) e.name = "Add your name";
  if (!p.tagline.trim()) e.tagline = "Add a line about you";
  if (!p.roles.length) e.roles = "Choose at least one";
  if (!p.skills.length) e.skills = "Add at least one";
  for (const k of ["name", "tagline", "about", "building"] as const) if (personalDetail(p[k])) e[k] = ERRORS.personal;
  for (const k of ["roles", "skills", "traits"] as const) if (p[k].some((w) => personalDetail(w))) e[k] = ERRORS.personal;
  links.forEach((l, i) => {
    if (l.trim() && !isLink(toLink(l))) e[i ? "link1" : "link0"] = "Check this link";
  });
  if (!agreed) e.agreed = "Tick this to continue";
  return e;
}

/** Your own profile. Stays mounted while the drawer is shut, so nothing half-written is lost. */
export function ProfilePanel({ onClose, userId, initial, saved, photo, onPhoto, onSaved }: Props) {
  const { user } = useUser();
  const [draft, setDraft] = useState(initial);
  const [links, setLinks] = useState([initial.links[0] ?? "", initial.links[1] ?? ""]);
  const [agreed, setAgreed] = useState(saved);
  const [state, setState] = useState<SaveState>("idle");
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState("");
  const [photoState, setPhotoState] = useState<"idle" | "busy" | "done">("idle");
  const [more, setMore] = useState(Boolean(initial.about || initial.building || initial.traits.length || initial.links.length));
  const form = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const errors: Errors = tried ? check(draft, links, agreed) : {};
  const touch = () => {
    setProblem("");
    setState((s) => (s === "saving" || s === "saved" ? s : "idle"));
  };
  const set = <K extends keyof ProfileInput>(k: K, v: ProfileInput[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    touch();
  };

  // The ring around the photo fills as the profile does.
  const steps = [photo, draft.name.trim(), draft.tagline.trim(), draft.roles.length, draft.skills.length, draft.track, draft.about.trim() || draft.building.trim()];
  const progress = steps.filter(Boolean).length / steps.length;

  const fail = (message = "") => {
    setState("failed");
    setProblem(message);
  };

  const onSave = async () => {
    if (state === "saving" || state === "saved") return;
    const found = check(draft, links, agreed);
    setTried(true);
    if (Object.keys(found).length) {
      if (found.traits || found.about || found.building || found.link0 || found.link1) setMore(true);
      setState("idle");
      requestAnimationFrame(() => {
        fail();
        const first = form.current?.querySelector<HTMLElement>("[data-invalid]");
        first?.scrollIntoView({ block: "center", behavior: "smooth" });
        first?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
      });
      return;
    }
    setState("saving");
    setProblem("");
    const profile: ProfileInput = { ...draft, links: links.map(toLink).filter(Boolean) };
    const res = await saveProfile({ profile, consent: CONSENT_VERSION }).catch(() => ({ error: "unavailable" as const }));
    if ("error" in res) return fail(ERRORS[res.error]);
    setLinks([profile.links[0] ?? "", profile.links[1] ?? ""]);
    setState("saved");
    onSaved(profile);
    // Long enough to see the tick, then out of the way.
    timer.current = setTimeout(() => {
      onClose();
      timer.current = setTimeout(() => setState("idle"), 700);
    }, 1100);
  };

  const changePhoto = async (f: File | null) => {
    setPhotoState("busy");
    setProblem("");
    try {
      await user?.setProfileImage({ file: f && (await preparePhoto(f)) });
      await user?.reload();
      const res = await syncPhoto();
      if ("error" in res) throw new Error(res.error);
      onPhoto(res.imageUrl);
      setPhotoState("done");
      setTimeout(() => setPhotoState("idle"), 1600);
    } catch {
      setPhotoState("idle");
      setProblem("That photo did not work. Try a JPG or PNG.");
    }
  };

  return (
    <>
      <div ref={form} className="relative min-h-0 flex-1 overflow-y-auto p-3 max-md:p-[6px]">
        <div className="fill-ember relative rounded-box px-5 pb-6 pt-5 text-white">
          <CloseButton onClick={onClose} className="absolute right-3 top-3 z-10" />
          <div className="relative flex flex-col items-center">
            <div className="relative h-[132px] w-[132px]">
              <svg viewBox="0 0 132 132" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4" role="img" aria-label={`Profile ${Math.round(progress * 100)}% complete`}>
                <circle cx="66" cy="66" r="63" stroke="rgba(255,255,255,.25)" />
                <motion.circle cx="66" cy="66" r="63" stroke="#fff" strokeLinecap="round" initial={false} animate={{ pathLength: progress }} transition={{ duration: 0.7, ease: [0.215, 0.61, 0.355, 1] }} />
              </svg>
              <button type="button" disabled={photoState === "busy"} onClick={() => file.current?.click()} aria-label={photo ? "Change photo" : "Add a photo"} className="group absolute inset-[9px] rounded-full">
                <Portrait name={draft.name || "You"} src={photo} seed={userId} className={cn("h-full w-full rounded-full text-[4rem] transition-[filter] duration-300 group-hover:brightness-90", photoState === "busy" && "brightness-50")} />
                {photoState === "busy" && <span className="absolute inset-0 m-auto h-8 w-8 animate-spin rounded-full border-2 border-white/35 border-t-white" />}
                <span className={cn("absolute -bottom-[2px] -right-[2px] grid h-10 w-10 place-items-center rounded-full border-[3px] border-pink-deep transition-colors duration-300", photoState === "done" ? "bg-[#15803D] text-white" : "bg-white text-ink")}>
                  <Icon name={photoState === "done" ? "check" : "pencil"} className="h-[18px] w-[18px]" />
                </span>
              </button>
              {photo && photoState === "idle" && (
                <button type="button" onClick={() => changePhoto(null)} aria-label="Remove photo" title="Remove photo" className="absolute -left-[2px] bottom-[7px] grid h-10 w-10 place-items-center rounded-full glass hover:bg-night">
                  <Icon name="trash" className="h-[17px] w-[17px]" />
                </button>
              )}
            </div>
            <h2 className="mt-4 max-w-full truncate text-h5 font-normal leading-[1.1] tracking-[-0.02em] max-md:text-h5-m">{draft.name.trim() || "Your profile"}</h2>
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a photo"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void changePhoto(f);
            }}
          />
        </div>

        <p className="flex items-center gap-3 px-2 py-5 text-[14px] leading-[1.4] text-muted">
          <Icon name="lock" className="h-[18px] w-[18px]" />
          Everyone here can read this, so leave out anything you would rather keep private.
        </p>

        <div className="flex flex-col gap-7 px-2 pb-2">
          <Field label="Name" value={draft.name} max={40} error={errors.name} onChange={(v) => set("name", v)} />
          <Field label="You in one line" value={draft.tagline} max={80} placeholder="Design student who likes calm interfaces" error={errors.tagline} onChange={(v) => set("tagline", v)} />
          <WordPicker label="Your role" kind="role" max={2} value={draft.roles} placeholder="Pick one, or type your own" error={errors.roles} onChange={(v) => set("roles", v)} />
          <WordPicker label="Your skills" kind="skill" max={12} value={draft.skills} suggestions={suggestedSkills(draft.roles)} placeholder="Type anything" error={errors.skills} onChange={(v) => set("skills", v)} />

          <fieldset>
            <legend className="text-[15px] leading-none">Your track</legend>
            <div className="mt-[10px] grid grid-cols-3 gap-1 rounded-btn bg-white p-1">
              {[["hackathon", "Hackathon"], ["ideathon", "Ideathon"], [null, "Not sure"]].map(([id, label]) => {
                const on = draft.track === id;
                return (
                  <button key={label} type="button" aria-pressed={on} onClick={() => set("track", id ?? null)} className={cn("relative h-11 text-[15px] leading-none transition-colors duration-300", on ? "text-white" : "hover:text-pink-deep")}>
                    {on && <motion.span layoutId="track" className="absolute inset-0 rounded-[8px] bg-night" transition={{ duration: 0.35, ease: [0.215, 0.61, 0.355, 1] }} />}
                    <span className="relative">{label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <Fold title="Add more" open={more} onToggle={() => setMore((v) => !v)}>
            <Field label="About you" optional value={draft.about} max={500} rows={4} placeholder="What you enjoy, what you have tried" error={errors.about} onChange={(v) => set("about", v)} />
            <Field label="What you want to work on" optional value={draft.building} max={300} rows={2} placeholder="Tools that help older people see a doctor" error={errors.building} onChange={(v) => set("building", v)} />
            <WordPicker label="How you work" optional kind="trait" max={3} value={draft.traits} placeholder="Pick some, or type your own" error={errors.traits} onChange={(v) => set("traits", v)} />
            {links.map((l, i) => (
              <Field
                key={i}
                label={i ? "Another link" : "Link"}
                optional
                type="url"
                value={l}
                max={200}
                placeholder={i ? "github.com/you" : "linkedin.com/in/you"}
                error={errors[i ? "link1" : "link0"]}
                onBlur={() => setLinks((a) => a.map((x, n) => (n === i ? toLink(x) : x)))}
                onChange={(v) => {
                  setLinks((a) => a.map((x, n) => (n === i ? v : x)));
                  touch();
                }}
              />
            ))}
          </Fold>

          <label className="flex min-h-[60px] cursor-pointer items-center justify-between gap-5 rounded-btn bg-white px-4 py-3">
            <span className="text-p4">Let others find me</span>
            <input type="checkbox" role="switch" checked={draft.listed} onChange={(e) => set("listed", e.target.checked)} className="peer sr-only" />
            <span aria-hidden="true" className={cn("relative h-8 w-[54px] shrink-0 rounded-pill transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink", draft.listed ? "bg-[#15803D]" : "bg-mist")}>
              <span className={cn("absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-[#15803D] transition-transform duration-300 ease-out-cubic", draft.listed && "translate-x-[22px]")}>
                {draft.listed && <Icon name="check" className="h-[14px] w-[14px]" width={3} />}
              </span>
            </span>
          </label>

          {!saved && (
            <div data-invalid={errors.agreed ? "" : undefined}>
              <label className="flex cursor-pointer gap-3 text-[14px] leading-[1.45]">
                <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); touch(); }} className={cn("mt-px h-[22px] w-[22px] shrink-0 accent-pink-deep", errors.agreed && "outline outline-2 outline-offset-2 outline-pink-deep")} />
                <span>
                  I am 16 or older. I agree to the <a href={RULES_PATH} target="_blank" className="underline underline-offset-2">rules</a>, and to NTU Women in Tech using my profile and messages as the{" "}
                  <a href={PRIVACY_PATH} target="_blank" className="underline underline-offset-2">privacy notice</a> describes.
                </span>
              </label>
              <FieldNote id="agree-note" error={errors.agreed} />
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-tag p-3 max-md:p-[6px]">
        <p role="alert" className={cn("px-2 text-center text-[14px] leading-[1.35] text-pink-deep", problem && "pb-3 pt-1")}>{problem}</p>
        <SaveButton state={state} onClick={onSave} />
      </div>
    </>
  );
}

function Fold({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-[52px] w-full items-center justify-between rounded-btn border border-ink/15 px-4 text-p4 transition-colors duration-300 hover:border-ink">
        {title}
        <Icon name="chevron" className={cn("h-5 w-5 transition-transform duration-500 ease-out-cubic", open && "rotate-180")} />
      </button>
      <div className={cn("grid transition-[grid-template-rows] duration-500 ease-out-cubic", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-7 pt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
