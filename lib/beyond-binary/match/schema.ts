import { z } from "zod";

import { isBlock, LIMITS, sameWord, toWord, WORD_MAX, type Kind } from "./catalog";

/** Shapes and rules shared by the page and the server. Safe to import from either side. */

/** Change this when the privacy notice changes in a way people need to agree to again. */
export const CONSENT_VERSION = "2026-12-26.3";
/** Matching closes 30 days after the Closing Ceremony, and every profile is deleted. */
export const MATCH_CLOSES_AT = "2027-03-15T00:00:00+08:00";
export const MATCH_CLOSES_LABEL = "15 March 2027";

/**
 * Stream's free plan sets no allowance per person, only one for the whole app: up to 1,000,000 API calls a
 * month across up to 1,000 people. A message is one call, so 25 a day for each of them comes to 750,000,
 * which leaves room for opening the inbox.
 */
export const MESSAGES_PER_DAY = 25;
export const MESSAGE_MAX = 500;

// Strips control and format characters (bidi overrides, zero-widths) but keeps newlines.
const text = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((s) => s.replace(/[\p{Cf}\x00-\x09\x0b-\x1f\x7f]/gu, "").trim().slice(0, max));

const PERSONAL: [name: string, pattern: RegExp][] = [
  ["an email address", /[^\s@]+@[^\s@]+\.[a-z]{2,}/i],
  // NRIC, FIN and NTU matriculation numbers share a shape: a letter, seven digits, a letter.
  ["an ID or matriculation number", /\b[A-Z]\d{7}[A-Z]\b/i],
  ["a phone number", /(?:\+\s?\d|\b\d)(?:[\s().-]?\d){7,13}\b/],
  ["a home address", /\b(?:blk|block)\s?\d+|#\d{1,2}-\d{1,4}\b|\b(?:s|singapore)\s?\(?\d{6}\b/i],
];

/** What kind of contact or identity detail this text seems to hold, if any. A nudge, not a guarantee. */
export function personalDetail(s: string): string | null {
  return PERSONAL.find(([, re]) => re.test(s))?.[0] ?? null;
}

/** Blocks, or any words of someone's own. */
const words = (kind: Kind, max: number) =>
  z
    .array(
      z
        .string()
        .max(WORD_MAX)
        .transform((w) => toWord(kind, w))
        .refine((w) => w.length > 0)
        .refine((w) => !personalDetail(w), { error: "personal" }),
    )
    .max(max)
    .transform((a) => a.filter((w, i) => a.findIndex((x) => sameWord(x, w)) === i));

const open = (max: number) => text(max).refine((s) => !personalDetail(s), { error: "personal" });

export const profileInput = z.object({
  name: open(40).pipe(z.string().min(1)),
  tagline: open(80).pipe(z.string().min(1)),
  about: open(500),
  building: open(300),
  roles: words("role", 2).pipe(z.array(z.string()).min(1)),
  skills: words("skill", 12).pipe(z.array(z.string()).min(1)),
  traits: words("trait", 3),
  track: z.string().refine((t) => isBlock("track", t)).nullable(),
  // https only, so a link can never be javascript: or data:.
  links: z.array(z.url({ protocol: /^https$/ }).max(200)).max(2),
  listed: z.boolean(),
});
export type ProfileInput = z.infer<typeof profileInput>;

/** Saving always carries the person's agreement to the notice they were shown. */
export const saveInput = z.object({ profile: profileInput, consent: z.literal(CONSENT_VERSION) });

export const EMPTY_PROFILE: ProfileInput = {
  name: "",
  tagline: "",
  about: "",
  building: "",
  roles: [],
  skills: [],
  traits: [],
  track: null,
  links: [],
  listed: false,
};

/** Enough to page through everyone, not only the first few screens. */
export const SEEN_MAX = 2000;

export const findInput = z.object({
  query: z
    .object({
      roles: words("role", LIMITS.roles),
      skills: words("skill", LIMITS.skills),
      traits: words("trait", LIMITS.traits),
      track: z.string().refine((t) => isBlock("track", t)).nullable(),
    })
    .refine((q) => q.roles.length + q.skills.length + q.traits.length > 0 || q.track !== null),
  /** People already shown for this request, so "show me more" moves on. */
  seen: z.array(z.string().max(64)).max(SEEN_MAX),
});

export const messageInput = z.object({
  to: z.string().min(1).max(64),
  // The length is checked, not trimmed to fit, so nobody sends half a sentence without noticing.
  text: z.string().max(MESSAGE_MAX).transform((s) => s.replace(/[\p{Cf}\x00-\x09\x0b-\x1f\x7f]/gu, "").trim()).pipe(z.string().min(1)),
});

export const REPORT_REASONS = {
  harassment: "Harassment",
  sexual: "Sexual content",
  threats: "Threats or stalking",
  private: "Sharing private details",
  scam: "Spam or scam",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const reportInput = z.object({
  id: z.string().min(1).max(64),
  reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]]),
  note: text(500),
  block: z.boolean(),
});

export type Device = { id: string; current: boolean; mobile: boolean; name: string; place: string; seenAt: string };

/** What another participant sees. No dates, no visibility flag, no consent record. */
export type PublicProfile = Omit<ProfileInput, "listed"> & { userId: string; imageUrl: string | null };

export type Match = {
  person: PublicProfile;
  /** Blocks from the request that this person has. */
  hits: { roles: string[]; skills: string[]; traits: string[] };
  reasons: string[];
};
export type FindResult = { reply: string; matches: Match[]; more: boolean };
export type ChatPerson = { userId: string; name: string; imageUrl: string | null; channelId: string; /** Why nobody can write here any more. */ closed: "you" | "them" | "gone" | "staff" | null };

export type Fail = {
  error: "signed_out" | "invalid" | "personal" | "rate_limited" | "not_found" | "no_profile" | "no_messages_left" | "chat_off" | "admin_account" | "unverified" | "staff" | "unavailable";
};

/** Short enough to take in at a glance. What can be shown instead of said is shown. */
export const ERRORS: Record<Fail["error"], string> = {
  signed_out: "Please refresh to sign in again.",
  rate_limited: "One moment, then try again.",
  invalid: "Something is missing.",
  personal: "Please leave private details out.",
  not_found: "This person is not available.",
  no_profile: "Save your profile first.",
  no_messages_left: "That was your last message today.",
  chat_off: "Messages open soon.",
  admin_account: "Admin accounts are removed in Clerk.",
  staff: "Organiser accounts cannot message participants.",
  unverified: "Please verify your email first.",
  unavailable: "That did not work. Please try again.",
};
