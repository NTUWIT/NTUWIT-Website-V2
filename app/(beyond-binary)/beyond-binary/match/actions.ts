"use server";

import { auth, currentUser } from "@clerk/nextjs/server";

import {
  askInput,
  completeJson,
  getListedProfile,
  getProfile,
  isMatchOpen,
  matchPrompt,
  matchReply,
  profileInput,
  rewriteInput,
  rewritePrompt,
  rewriteReply,
  sampleCandidates,
  saveProfile as save,
  streamServer,
  type PublicProfile,
} from "@/lib/match";
import { withinLimit } from "@/lib/ratelimit";

/**
 * Every export here is a public POST endpoint. Each one authenticates with
 * Clerk itself, validates its input with zod and rate-limits before any work.
 * A user id is only ever taken from the session, never from the client.
 */

type Fail = { error: "signed_out" | "invalid" | "rate_limited" | "agent_failed" | "not_found" | "no_profile" };

/** The signed-in user, or nobody at all while the feature is shut. */
async function me(): Promise<string | null> {
  if (!isMatchOpen()) return null;
  return (await auth()).userId;
}

export async function saveProfile(raw: unknown): Promise<{ ok: true } | Fail> {
  const userId = await me();
  if (!userId) return { error: "signed_out" };
  const input = profileInput.safeParse(raw);
  if (!input.success) return { error: "invalid" };
  if (!(await withinLimit("profile", userId))) return { error: "rate_limited" };
  // The avatar comes from Clerk, never the client.
  const user = await currentUser();
  await save(userId, user?.imageUrl ?? null, input.data);
  return { ok: true };
}

async function agentAllowed(userId: string) {
  return (
    (await withinLimit("agent", userId)) &&
    (await withinLimit("agentDay", userId)) &&
    (await withinLimit("agentAll", "all"))
  );
}

export async function ask(raw: unknown): Promise<{ reply: string; people: PublicProfile[] } | Fail> {
  const userId = await me();
  if (!userId) return { error: "signed_out" };
  const input = askInput.safeParse(raw);
  if (!input.success) return { error: "invalid" };
  if (!(await agentAllowed(userId))) return { error: "rate_limited" };

  const candidates = await sampleCandidates(userId, input.data.seen);
  const parsed = matchReply.safeParse(await completeJson(matchPrompt(candidates), input.data.messages.slice(-10)));
  if (!parsed.success) return { error: "agent_failed" };

  const people = [...new Set(parsed.data.picks)]
    .map((n) => candidates[n - 1])
    .filter((p): p is PublicProfile => Boolean(p));
  return { reply: parsed.data.reply, people };
}

export async function rewrite(raw: unknown) {
  const userId = await me();
  if (!userId) return { error: "signed_out" } as Fail;
  const input = rewriteInput.safeParse(raw);
  if (!input.success) return { error: "invalid" } as Fail;
  if (!(await agentAllowed(userId))) return { error: "rate_limited" } as Fail;

  const parsed = rewriteReply.safeParse(
    await completeJson(rewritePrompt(), [{ role: "user", content: JSON.stringify(input.data) }]),
  );
  // The model's output is untrusted too: it goes through the same schema as a
  // hand-typed save, and links/listed are never the model's to change.
  const draft = parsed.success
    ? profileInput.safeParse({ ...input.data.draft, ...parsed.data.profile })
    : null;
  if (!draft?.success) return { error: "agent_failed" } as Fail;
  return { note: parsed.success ? parsed.data.note : "", draft: draft.data };
}

/** A Stream token for the signed-in participant. Only people with a profile can message. */
export async function chatSession(): Promise<
  { apiKey: string; userId: string; name: string; image?: string; token: string } | Fail
> {
  const userId = await me();
  if (!userId) return { error: "signed_out" };
  if (!(await withinLimit("chat", userId))) return { error: "rate_limited" };
  const profile = await getProfile(userId);
  if (!profile) return { error: "no_profile" };

  const server = streamServer();
  const user = { id: userId, name: profile.name, image: profile.imageUrl ?? undefined };
  await server.upsertUser(user);
  return { apiKey: process.env.NEXT_PUBLIC_STREAM_API_KEY!, userId, name: user.name, image: user.image, token: server.createToken(userId) };
}

/** Opens (or reopens) a 1:1 channel with a listed participant. Returns its id. */
export async function startChat(targetId: unknown): Promise<{ channelId: string } | Fail> {
  const userId = await me();
  if (!userId) return { error: "signed_out" };
  if (typeof targetId !== "string" || targetId === userId || targetId.length > 64) return { error: "invalid" };
  if (!(await withinLimit("chat", userId))) return { error: "rate_limited" };

  const [mine, target] = await Promise.all([getProfile(userId), getListedProfile(targetId)]);
  if (!mine) return { error: "no_profile" };
  if (!target) return { error: "not_found" };

  const server = streamServer();
  await server.upsertUsers([
    { id: userId, name: mine.name, image: mine.imageUrl ?? undefined },
    { id: target.userId, name: target.name, image: target.imageUrl ?? undefined },
  ]);
  // Member-based (distinct) channel: the same pair always lands in the same thread.
  const channel = server.channel("messaging", { members: [userId, target.userId], created_by_id: userId });
  await channel.create();
  return { channelId: channel.id! };
}
