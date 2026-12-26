"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { after } from "next/server";

import {
  EMPTY_PROFILE,
  findInput,
  messageInput,
  reportInput,
  saveInput,
  type ChatPerson,
  type Device,
  type Fail,
  type FindResult,
  type PublicProfile,
} from "@/lib/beyond-binary/match/schema";
import {
  admit,
  browse,
  deleteProfile,
  emailKey,
  exportProfile,
  findPeople as find,
  getPerson,
  getProfile,
  isChatOn,
  isMatchOpen,
  isShut,
  isStaff,
  saveProfile as save,
  setPhoto,
  streamServer,
} from "@/lib/match";
import { chatPeople, ensureChannelType, messagesLeft, sendMessage, setBlock } from "@/lib/match-chat";
import { checkStaff } from "@/lib/match-staff";
import { fileReport, notifyOrganisers } from "@/lib/match-reports";
import { withinLimit, type LimitName } from "@/lib/ratelimit";

/**
 * Every export here is a public POST endpoint. Each one authenticates with Clerk itself, validates its
 * input with zod and rate-limits before any work. A user id is only ever taken from the session, never
 * from the client.
 */

/**
 * The signed-in user, within this limit, or why not. Nobody at all while the feature is shut. The ban and
 * the limit are checked together, to save a round trip.
 */
async function me(limit: LimitName): Promise<string | Fail> {
  if (!isMatchOpen()) return { error: "signed_out" };
  const { userId } = await auth();
  if (!userId) return { error: "signed_out" };
  const [banned, within] = await Promise.all([isShut(userId), withinLimit(limit, userId)]);
  // Someone the organisers have blocked is treated as signed out by every action here.
  if (banned) return { error: "signed_out" };
  return within ? userId : { error: "rate_limited" };
}

const oops = (e: unknown): Fail => {
  // Named parts only: a failed request to Stream carries our server token, which must never reach a log.
  const { name, message, status, code } = e as { name?: string; message?: string; status?: number; code?: string | number };
  console.error("match:", { name, message, status, code });
  return { error: "unavailable" };
};

/** The person's own photo. Clerk's generated placeholder does not count as one. */
async function photo(): Promise<string | null> {
  const user = await currentUser();
  return user?.hasImage ? user.imageUrl : null;
}

export async function saveProfile(raw: unknown): Promise<{ ok: true } | Fail> {
  const userId = await me("profile");
  if (typeof userId !== "string") return userId;
  const input = saveInput.safeParse(raw);
  if (!input.success) return { error: input.error.issues.some((i) => i.message === "personal") ? "personal" : "invalid" };
  try {
    const user = await currentUser();
    const address = user?.primaryEmailAddress;
    // Nobody appears here without an inbox they have proved is theirs.
    if (!address || address.verification?.status !== "verified") return { error: "unverified" };
    const key = emailKey(address.emailAddress);
    if (!(await admit(userId, key))) return { error: "signed_out" };
    await save(userId, user.hasImage ? user.imageUrl : null, input.data.profile, key);
    return { ok: true };
  } catch (e) {
    return oops(e);
  }
}

/** Called after the browser has given Clerk a new photo, so matches see it too. Returns the photo now in use. */
export async function syncPhoto(): Promise<{ imageUrl: string | null } | Fail> {
  const userId = await me("profile");
  if (typeof userId !== "string") return userId;
  try {
    const imageUrl = await photo();
    await setPhoto(userId, imageUrl);
    return { imageUrl };
  } catch (e) {
    return oops(e);
  }
}

export async function findPeople(raw: unknown): Promise<FindResult | Fail> {
  const userId = await me("match");
  if (typeof userId !== "string") return userId;
  const input = findInput.safeParse(raw);
  if (!input.success) return { error: "invalid" };
  try {
    const [profile, staff] = await Promise.all([getProfile(userId), isStaff(userId)]);
    // Organisers look around without a profile, so nobody is compared with them.
    const mine = staff ? { ...EMPTY_PROFILE, userId, imageUrl: null, consentVersion: "" } : profile;
    if (!mine) return { error: "no_profile" };
    return await find(userId, mine, input.data.query, input.data.seen);
  } catch (e) {
    return oops(e);
  }
}

/** Right of access and portability: everything stored about the person asking, as JSON. */
export async function downloadMyData(): Promise<{ data: string } | Fail> {
  const userId = await me("profile");
  if (typeof userId !== "string") return userId;
  try {
    const row = await exportProfile(userId);
    return row ? { data: JSON.stringify(row, null, 2) } : { error: "no_profile" };
  } catch (e) {
    return oops(e);
  }
}

/** "SG" becomes "Singapore". Anything unexpected is shown as it came. */
function country(code?: string) {
  try {
    return code && new Intl.DisplayNames("en", { type: "region" }).of(code);
  } catch {
    return code;
  }
}

/** Where this account is signed in. Read from Clerk each time, and only for the person asking. */
export async function listDevices(): Promise<Device[] | Fail> {
  const { userId, sessionId } = await auth();
  if (!userId) return { error: "signed_out" };
  if (!(await withinLimit("profile", userId))) return { error: "rate_limited" };
  try {
    const { data } = await (await clerkClient()).sessions.getSessionList({ userId, status: "active", limit: 50 });
    return data
      .map((s) => {
        const a = s.latestActivity;
        return {
          id: s.id,
          current: s.id === sessionId,
          mobile: a?.isMobile ?? false,
          name: [a?.browserName, a?.deviceType].filter(Boolean).join(" on ") || "Unknown device",
          place: [...new Set([a?.city, country(a?.country)])].filter(Boolean).join(", "),
          seenAt: new Date(s.lastActiveAt).toISOString(),
        };
      })
      .sort((x, y) => Number(y.current) - Number(x.current) || y.seenAt.localeCompare(x.seenAt));
  } catch (e) {
    return oops(e);
  }
}

/** Signs out one other device, or every other device. A session is only ever ended by the person it belongs to. */
export async function signOutDevice(id: unknown): Promise<{ ok: true } | Fail> {
  const { userId, sessionId } = await auth();
  if (!userId) return { error: "signed_out" };
  if (typeof id !== "string" || !id || id.length > 64) return { error: "invalid" };
  if (!(await withinLimit("profile", userId))) return { error: "rate_limited" };
  try {
    const { sessions } = await clerkClient();
    const { data } = await sessions.getSessionList({ userId, status: "active", limit: 50 });
    const others = data.filter((s) => s.id !== sessionId && (id === "others" || s.id === id));
    await Promise.all(others.map((s) => sessions.revokeSession(s.id)));
    return { ok: true };
  } catch (e) {
    return oops(e);
  }
}

/** Right to erasure: the profile and the sign-in account go at once. See deleteProfile for what stays until the event is over. */
export async function deleteAccount(): Promise<{ ok: true } | Fail> {
  const userId = await me("profile");
  if (typeof userId !== "string") return userId;
  try {
    const { users } = await clerkClient();
    if ((await users.getUser(userId)).publicMetadata?.role === "admin") return { error: "admin_account" };
    await deleteProfile(userId);
    await users.deleteUser(userId);
    return { ok: true };
  } catch (e) {
    return oops(e);
  }
}

/** Sends the organisers a copy of the whole conversation and the profile, as they are right now. */
export async function reportPerson(raw: unknown): Promise<{ id: string } | Fail> {
  const userId = await me("report");
  if (typeof userId !== "string") return userId;
  const input = reportInput.safeParse(raw);
  if (!input.success || input.data.id === userId) return { error: "invalid" };
  try {
    const res = await fileReport(userId, input.data);
    if ("error" in res) return res;
    if (input.data.block) await setBlock(userId, input.data.id, true);
    after(() => notifyOrganisers(res.id, input.data.reason).then(() => {}).catch((e) => void oops(e)));
    return res;
  } catch (e) {
    return oops(e);
  }
}

/** The front page carousel: a few visible participants. */
export async function browsePeople(): Promise<PublicProfile[]> {
  const userId = await me("match");
  if (typeof userId !== "string") return [];
  try {
    return await browse(userId);
  } catch (e) {
    oops(e);
    return [];
  }
}

/** One visible participant, for a link somebody shared. */
export async function openPerson(id: unknown): Promise<PublicProfile | Fail> {
  const userId = await me("match");
  if (typeof userId !== "string") return userId;
  if (typeof id !== "string" || !id || id.length > 64) return { error: "invalid" };
  try {
    return (await getPerson(userId, id)) ?? { error: "not_found" };
  } catch (e) {
    return oops(e);
  }
}

export type ChatSession = {
  apiKey: string;
  userId: string;
  /** Lets this browser read its own conversations. Sending only ever happens in sendChat. */
  token: string;
  left: number;
  people: ChatPerson[];
  blocked: ChatPerson[];
};

/** Everything the inbox needs to open. Only people with a profile can message. */
export async function chatSession(): Promise<ChatSession | Fail> {
  const userId = await me("chat");
  if (typeof userId !== "string") return userId;
  if (!isChatOn()) return { error: "chat_off" };
  try {
    const [profile, staff] = await Promise.all([getProfile(userId), isStaff(userId)]);
    if (staff) return { error: "staff" };
    if (!profile) return { error: "no_profile" };
    const server = streamServer();
    after(() => ensureChannelType().then(() => {}, oops)); // so the first message does not have to wait for it
    // No upsertUser here: connecting creates the Stream user, and the first message sets their name.
    const [left, people] = await Promise.all([messagesLeft(userId), chatPeople(userId)]);
    const now = Math.floor(Date.now() / 1000);
    // The issue time is what lets us cancel tokens when an account is blocked. Short-lived, so a copied token is not worth much.
    const token = server.createToken(userId, now + 6 * 60 * 60, now - 5);
    return { apiKey: process.env.NEXT_PUBLIC_STREAM_API_KEY!, userId, token, left, ...people };
  } catch (e) {
    return oops(e);
  }
}

/** The only way to send a message. The daily allowance and blocks are checked here, on the server. */
export async function sendChat(raw: unknown): Promise<{ channelId: string; left: number } | Fail> {
  const userId = await me("message");
  if (typeof userId !== "string") return userId;
  if (!isChatOn()) return { error: "chat_off" };
  const input = messageInput.safeParse(raw);
  if (!input.success || input.data.to === userId) return { error: "invalid" };
  try {
    // Puts the answer where sendMessage looks for it.
    await Promise.all([checkStaff(userId), checkStaff(input.data.to)]);
    return await sendMessage(userId, input.data.to, input.data.text);
  } catch (e) {
    return oops(e);
  }
}

export async function blockPerson(id: unknown, on: unknown): Promise<{ ok: true } | Fail> {
  const userId = await me("chat");
  if (typeof userId !== "string") return userId;
  if (typeof id !== "string" || !id || id.length > 64 || id === userId || typeof on !== "boolean") return { error: "invalid" };
  try {
    await setBlock(userId, id, on);
    return { ok: true };
  } catch (e) {
    return oops(e);
  }
}

/** How many unread messages are waiting, for the badge. Asked once per visit, without opening a connection. */
export async function unreadCount(): Promise<number> {
  if (!isChatOn()) return 0;
  const userId = await me("chat");
  if (typeof userId !== "string") return 0;
  // Someone who has never had a conversation is unknown to Stream, which is the same as nothing unread.
  return streamServer().getUnreadCount(userId).then((r) => r.total_unread_count, () => 0);
}
