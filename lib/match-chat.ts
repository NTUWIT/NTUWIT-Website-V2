import "server-only";

import { createHash } from "node:crypto";

import { MESSAGES_PER_DAY, MESSAGE_MAX, type ChatPerson, type Fail } from "@/lib/beyond-binary/match/schema";
import { db, getPerson, getProfile, isBanned, isStaff, streamServer } from "@/lib/match";

/**
 * Direct messages. Stream delivers and stores them; this file decides who may send what.
 *
 * Browsers get a token that can only read. Every message goes through `sendMessage` on our server, because
 * a limit that lives in the browser is only a suggestion.
 */

/** Our own Stream channel type, so its permissions can be tightened without touching the built-in ones. */
export const CHANNEL_TYPE = "bb-direct";

const CHANNEL_CONFIG = {
  max_message_length: MESSAGE_MAX,
  uploads: false,
  url_enrichment: false,
  reactions: false,
  replies: false,
  typing_events: false,
  custom_events: false,
  search: false,
  mutes: false,
  read_events: true,
  connect_events: false,
  // Members can read. Nobody can write from a browser, including whoever started the conversation:
  // Stream gives "user" extra rights over channels they created, so that list is emptied too.
  grants: { channel_member: ["read-channel", "read-channel-members"], channel_moderator: [], user: [], guest: [], anonymous: [] },
};

let typeReady: Promise<unknown> | null = null;

const settled = (now: Record<string, unknown>) =>
  Object.entries(CHANNEL_CONFIG).every(([k, want]) =>
    k === "grants"
      ? Object.entries(CHANNEL_CONFIG.grants).every(([role, list]) => {
          const has = (now.grants as Record<string, string[]> | undefined)?.[role] ?? [];
          return has.length === list.length && list.every((g) => has.includes(g));
        })
      : now[k] === want,
  );

/**
 * Makes sure the channel type exists with exactly these settings. Saving them takes Stream about three
 * seconds, so it only happens when something differs, and opening the inbox gets it out of the way early.
 */
export function ensureChannelType() {
  typeReady ??= (async () => {
    const s = streamServer();
    const now = await s.getChannelType(CHANNEL_TYPE).catch((e: { status?: number }) => {
      if (e?.status === 404 || e?.status === 400) return null;
      throw e;
    });
    if (now && settled(now as unknown as Record<string, unknown>)) return;
    if (!now) await s.createChannelType({ name: CHANNEL_TYPE });
    await s.updateChannelType(CHANNEL_TYPE, CHANNEL_CONFIG);
  })().catch((e) => {
    typeReady = null; // retry on the next message instead of caching the failure
    throw e;
  });
  return typeReady;
}

const sorted = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);

/** The same two people always share the same conversation, and nobody can name a conversation they are not in. */
export const channelId = (x: string, y: string) => createHash("sha256").update(sorted(x, y).join("|")).digest("hex").slice(0, 40);

const TODAY = "(now() AT TIME ZONE 'Asia/Singapore')::date";

export async function messagesLeft(userId: string): Promise<number> {
  const q = await db();
  const [row] = await q(`SELECT n FROM bb_match_sends WHERE user_id = $1 AND day = ${TODAY}`, [userId]);
  return Math.max(0, MESSAGES_PER_DAY - ((row?.n as number | undefined) ?? 0));
}

/** Takes one message from today's allowance in a single statement, so two quick taps cannot share the last one. */
async function takeOne(userId: string): Promise<number | null> {
  const q = await db();
  const [row] = await q(
    `INSERT INTO bb_match_sends AS s (user_id, day, n) VALUES ($1, ${TODAY}, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET n = s.n + 1 WHERE s.n < $2 RETURNING n`,
    [userId, MESSAGES_PER_DAY],
  );
  return row ? MESSAGES_PER_DAY - (row.n as number) : null;
}

/** Gives a message back when it could not be delivered. */
async function giveBack(userId: string) {
  const q = await db();
  await q(`UPDATE bb_match_sends SET n = GREATEST(0, n - 1) WHERE user_id = $1 AND day = ${TODAY}`, [userId]);
}

export async function sendMessage(userId: string, targetId: string, text: string): Promise<{ channelId: string; left: number } | Fail> {
  const q = await db();
  const [a, b] = sorted(userId, targetId);
  // All in one go: `visible` is only needed for a first message, but asking anyway saves a round trip.
  const [mine, target, banned, meStaff, themStaff, visible, [pair]] = await Promise.all([
    getProfile(userId),
    getProfile(targetId),
    isBanned(targetId),
    isStaff(userId),
    isStaff(targetId),
    getPerson(userId, targetId),
    q("SELECT started_at, blocked_by FROM bb_match_pairs WHERE a = $1 AND b = $2", [a, b]),
  ]);
  if (meStaff) return { error: "staff" };
  if (!mine) return { error: "no_profile" };
  if (!target || banned || themStaff || (pair?.blocked_by as string[] | undefined)?.length) return { error: "not_found" };
  // Someone who hides their profile keeps the conversations they have, and gets no new ones.
  if (!pair?.started_at && !visible) return { error: "not_found" };

  const left = await takeOne(userId);
  if (left === null) return { error: "no_messages_left" };

  const id = channelId(userId, targetId);
  try {
    const s = streamServer();
    const channel = s.channel(CHANNEL_TYPE, id, { members: [userId, targetId], created_by_id: userId });
    if (!pair?.started_at) {
      await Promise.all([
        ensureChannelType(),
        s.upsertUsers([
          { id: userId, name: mine.name },
          { id: targetId, name: target.name },
        ]),
      ]);
      await channel.create();
      await q(
        `INSERT INTO bb_match_pairs (a, b, started_at) VALUES ($1, $2, now())
         ON CONFLICT (a, b) DO UPDATE SET started_at = COALESCE(bb_match_pairs.started_at, now())`,
        [a, b],
      );
    }
    await channel.sendMessage({ text, user_id: userId });
  } catch (e) {
    await giveBack(userId);
    throw e;
  }
  return { channelId: id, left };
}

/**
 * Everyone this person has a conversation with, and everyone they have blocked. A conversation never vanishes:
 * `closed` says why it cannot go on. Names come from us, not from Stream.
 */
export async function chatPeople(userId: string): Promise<{ people: ChatPerson[]; blocked: ChatPerson[] }> {
  const q = await db();
  const rows = await q(
    `SELECT o.id AS "userId", COALESCE(p.name, 'Deleted account') AS name, p.image_url AS "imageUrl", x.started_at IS NOT NULL AS started,
       CASE WHEN p.user_id IS NULL OR EXISTS (SELECT 1 FROM bb_match_bans n WHERE n.user_id = o.id) THEN 'gone'
            WHEN EXISTS (SELECT 1 FROM bb_match_staff s WHERE s.user_id = o.id) THEN 'staff'
            WHEN $1 = ANY(x.blocked_by) THEN 'you' WHEN o.id = ANY(x.blocked_by) THEN 'them' END AS closed
     FROM bb_match_pairs x CROSS JOIN LATERAL (SELECT CASE WHEN x.a = $1 THEN x.b ELSE x.a END AS id) o
       LEFT JOIN bb_match_profiles p ON p.user_id = o.id
     WHERE x.a = $1 OR x.b = $1`,
    [userId],
  );
  const slim = (r: Record<string, unknown>): ChatPerson => ({
    userId: r.userId as string,
    name: r.name as string,
    // Somebody who has blocked this person no longer shows them a face.
    imageUrl: r.closed === "them" || r.closed === "gone" ? null : (r.imageUrl as string | null),
    channelId: channelId(userId, r.userId as string),
    closed: r.closed as ChatPerson["closed"],
  });
  return { people: rows.filter((r) => r.started).map(slim), blocked: rows.filter((r) => r.closed === "you").map(slim) };
}

export type Line = { at: string; from: string; text: string };

/** Everything said in one conversation, oldest first. */
export async function transcript(id: string): Promise<Line[]> {
  const channel = streamServer().channel(CHANNEL_TYPE, id);
  const lines: Line[] = [];
  let before: string | undefined;
  // Two people at 25 messages a day cannot come near this many before matching closes.
  while (lines.length < 6000) {
    const { messages } = await channel.query({ messages: { limit: 300, ...(before ? { id_lt: before } : {}) } });
    lines.unshift(...messages.map((m) => ({ at: new Date(m.created_at as unknown as string).toISOString(), from: m.user?.id ?? "", text: m.text ?? "" })));
    if (messages.length < 300) break;
    before = messages[0]!.id;
  }
  return lines;
}

/** True once two people have actually talked. */
export async function hasTalked(x: string, y: string): Promise<boolean> {
  const q = await db();
  const [a, b] = sorted(x, y);
  return (await q("SELECT 1 FROM bb_match_pairs WHERE a = $1 AND b = $2 AND started_at IS NOT NULL", [a, b])).length > 0;
}

/** Neither person can find or message the other while a block is in place. */
export async function setBlock(userId: string, targetId: string, on: boolean) {
  const q = await db();
  const [a, b] = sorted(userId, targetId);
  if (on)
    await q(
      `INSERT INTO bb_match_pairs (a, b, blocked_by) SELECT $1, $2, ARRAY[$3::text] WHERE EXISTS (SELECT 1 FROM bb_match_profiles WHERE user_id = $4)
       ON CONFLICT (a, b) DO UPDATE SET blocked_by = array_append(array_remove(bb_match_pairs.blocked_by, $3::text), $3::text)`,
      [a, b, userId, targetId],
    );
  else await q("UPDATE bb_match_pairs SET blocked_by = array_remove(blocked_by, $3::text) WHERE a = $1 AND b = $2", [a, b, userId]);
}
