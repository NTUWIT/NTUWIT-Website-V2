import "server-only";

import { createHmac } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { StreamChat } from "stream-chat";

import { describe, labelOf, list, nearBy, type Query } from "@/lib/beyond-binary/match/catalog";
import { DIMENSIONS, embed } from "@/lib/beyond-binary/match/embed";
import { mentionPattern, resultReply, toMatch, WEIGHTS, type Scored } from "@/lib/beyond-binary/match/explain";
import {
  CONSENT_VERSION,
  MATCH_CLOSES_AT,
  type FindResult,
  type ProfileInput,
  type PublicProfile,
} from "@/lib/beyond-binary/match/schema";

/**
 * Beyond Binary participant matching: profiles and their vectors in their own Neon database (pgvector),
 * and direct messages over Stream Chat. No language model, no vector service.
 */

/**
 * Matching is open until profiles are due for deletion. MATCH_OPEN=false shuts it early, for the page and
 * for every action. Server-side only, so nothing a browser sends can open it again.
 */
export const isMatchOver = () => Date.now() >= Date.parse(MATCH_CLOSES_AT);
export const isMatchOpen = () => process.env.MATCH_OPEN !== "false" && !isMatchOver();

export const isDatabaseSet = () => Boolean(run || process.env.MATCH_DATABASE_URL);

/** Messages are optional. Without Stream keys, people reach each other through the links on a profile. */
export const isChatOn = () => Boolean(process.env.NEXT_PUBLIC_STREAM_API_KEY && process.env.STREAM_API_SECRET);

/* --------------------------------- Database --------------------------------- */

type Row = Record<string, unknown>;
type Run = (text: string, params?: unknown[]) => Promise<Row[]>;

let run: Run | null = null;
/** Runs the schema statements. Neon sends them in one round trip; a test database runs them in turn. */
let setup: (texts: string[]) => Promise<unknown> = async (texts) => {
  for (const t of texts) await run!(t);
};
let ready: Promise<unknown> | null = null;

/** Tests swap in a local Postgres here. */
export function setDatabase(r: Run) {
  run = r;
  setup = async (texts) => {
    for (const t of texts) await r(t);
  };
  ready = null;
}

const SCHEMA = [
  "CREATE EXTENSION IF NOT EXISTS vector",
  // Vectors are scanned exactly. At a few thousand rows that takes milliseconds, and an index would
  // trade away accuracy for nothing.
  `CREATE TABLE IF NOT EXISTS bb_match_profiles (
    user_id         text PRIMARY KEY,
    name            text NOT NULL,
    image_url       text,
    tagline         text NOT NULL,
    about           text NOT NULL,
    building        text NOT NULL,
    roles           text[] NOT NULL,
    skills          text[] NOT NULL,
    traits          text[] NOT NULL,
    track           text,
    links           text[] NOT NULL,
    listed          boolean NOT NULL DEFAULT false,
    profile_vec     vector(${DIMENSIONS}),
    consent_version text NOT NULL,
    consent_at      timestamptz NOT NULL DEFAULT now(),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
  )`,
  // CREATE TABLE IF NOT EXISTS leaves an older table as it was, so databases from before this version are
  // brought up to date here. Without it, saving fails on columns that no longer exist in the code.
  // Profiles used to say who someone hoped to meet. That is asked in the search now, so it is not kept.
  `DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
               AND table_name = 'bb_match_profiles' AND column_name IN ('want_roles', 'want_skills', 'want_note', 'want_vec', 'offer_vec')) THEN
      ALTER TABLE bb_match_profiles DROP COLUMN IF EXISTS want_roles, DROP COLUMN IF EXISTS want_skills,
        DROP COLUMN IF EXISTS want_note, DROP COLUMN IF EXISTS want_vec, DROP COLUMN IF EXISTS offer_vec;
    END IF;
  END $$`,
  // Two people who have talked, or where one has blocked the other. a sorts before b.
  `CREATE TABLE IF NOT EXISTS bb_match_pairs (
    a          text NOT NULL,
    b          text NOT NULL,
    started_at timestamptz,
    blocked_by text[] NOT NULL DEFAULT '{}',
    PRIMARY KEY (a, b)
  )`,
  // The primary key covers lookups by a; this covers "every pair someone is in".
  "CREATE INDEX IF NOT EXISTS bb_match_pairs_b ON bb_match_pairs (b)",
  // How many messages someone has sent today. Never what they said, or to whom.
  `CREATE TABLE IF NOT EXISTS bb_match_sends (
    user_id text NOT NULL,
    day     date NOT NULL,
    n       int  NOT NULL,
    PRIMARY KEY (user_id, day)
  )`,
  // Someone asked us to look at a person. What was said is copied here at that moment, so that deleting a
  // message or an account later does not take the record with it. json, not jsonb, keeps the text exactly
  // as it was written, so its fingerprint can be checked as it is.
  `CREATE TABLE IF NOT EXISTS bb_match_reports (
    id            text PRIMARY KEY,
    reporter_id   text NOT NULL,
    reporter_name text NOT NULL,
    target_id     text NOT NULL,
    target_name   text NOT NULL,
    reason        text NOT NULL,
    note          text NOT NULL,
    profile       json NOT NULL,
    messages      json NOT NULL,
    digest        text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    closed_at     timestamptz,
    closed_by     text,
    outcome       text
  )`,
  // An earlier version used jsonb, which reorders keys and would make every receipt look altered.
  `DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
               AND table_name = 'bb_match_reports' AND column_name = 'messages' AND data_type = 'jsonb') THEN
      ALTER TABLE bb_match_reports ALTER COLUMN profile TYPE json USING profile::json, ALTER COLUMN messages TYPE json USING messages::json;
    END IF;
  END $$`,
  "CREATE INDEX IF NOT EXISTS bb_match_reports_target ON bb_match_reports (target_id)",
  // Accounts the organisers have blocked from matching.
  `CREATE TABLE IF NOT EXISTS bb_match_bans (
    user_id text PRIMARY KEY,
    reason  text NOT NULL,
    by_id   text NOT NULL,
    at      timestamptz NOT NULL DEFAULT now()
  )`,
  // Which organiser looked at or changed what, because reading people's messages has to be accountable.
  `CREATE TABLE IF NOT EXISTS bb_match_audit (
    id      bigserial PRIMARY KEY,
    by_id   text NOT NULL,
    action  text NOT NULL,
    subject text NOT NULL,
    at      timestamptz NOT NULL DEFAULT now()
  )`,
  // Who has left. The profile is gone, but their conversations and any report still need to say who it was.
  `CREATE TABLE IF NOT EXISTS bb_match_left (
    user_id   text PRIMARY KEY,
    name      text NOT NULL,
    email_key text,
    at        timestamptz NOT NULL DEFAULT now()
  )`,
  // Organisers. Their accounts can look around, but participants never see them. The role itself lives in Clerk.
  "CREATE TABLE IF NOT EXISTS bb_match_staff (user_id text PRIMARY KEY)",
  // email_key: a fingerprint of the address, so a new account cannot undo a block. alert: whether Telegram got it.
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
                   AND table_name = 'bb_match_reports' AND column_name = 'alert') THEN
      ALTER TABLE bb_match_profiles ADD COLUMN IF NOT EXISTS email_key text;
      ALTER TABLE bb_match_bans ADD COLUMN IF NOT EXISTS email_key text;
      ALTER TABLE bb_match_reports ADD COLUMN IF NOT EXISTS alert text;
    END IF;
  END $$`,
];

/**
 * Created on first query (no secrets at build time). The tables create themselves once per server instance,
 * so there is no migration step. Exported for lib/match-chat.ts only.
 */
export async function db(): Promise<Run> {
  if (!run) {
    const url = process.env.MATCH_DATABASE_URL;
    if (!url) throw new Error("MATCH_DATABASE_URL is not set");
    const sql = neon(url);
    run = (text, params) => sql.query(text, params) as Promise<Row[]>;
    setup = (texts) => sql.transaction(texts.map((t) => sql.query(t)));
  }
  const r = run;
  ready ??= setup(SCHEMA).catch((e) => {
    ready = null; // retry on the next request instead of caching the failure
    throw e;
  });
  await ready;
  return r;
}

const COLS = `user_id AS "userId", name, image_url AS "imageUrl", tagline, about, building, roles, skills, traits,
  track, links`;

/** True when neither person has blocked the other. $1 is always the person asking. */
const NOT_BLOCKED = `NOT EXISTS (SELECT 1 FROM bb_match_pairs x WHERE cardinality(x.blocked_by) > 0
  AND x.a = LEAST($1, p.user_id) AND x.b = GREATEST($1, p.user_id))`;

/** People others can find: visible by choice, not blocked by the organisers, and not an organiser. */
const VISIBLE = `p.listed AND NOT EXISTS (SELECT 1 FROM bb_match_bans n WHERE n.user_id = p.user_id)
  AND NOT EXISTS (SELECT 1 FROM bb_match_staff s WHERE s.user_id = p.user_id)`;

export async function isStaff(userId: string): Promise<boolean> {
  const q = await db();
  return (await q("SELECT 1 FROM bb_match_staff WHERE user_id = $1", [userId])).length > 0;
}

/** Copies the admin role from Clerk, so the queries here can leave organisers out. Run whenever one of them turns up. */
export async function setStaff(userId: string, on: boolean) {
  const q = await db();
  await q(on ? "INSERT INTO bb_match_staff (user_id) VALUES ($1) ON CONFLICT DO NOTHING" : "DELETE FROM bb_match_staff WHERE user_id = $1", [userId]);
}

export async function isBanned(userId: string): Promise<boolean> {
  const q = await db();
  return (await q("SELECT 1 FROM bb_match_bans WHERE user_id = $1", [userId])).length > 0;
}

/** Blocked by the organisers, or deleted moments ago with a session that has not run out yet. */
export async function isShut(userId: string): Promise<boolean> {
  const q = await db();
  return (await q("SELECT 1 FROM bb_match_bans WHERE user_id = $1 UNION ALL SELECT 1 FROM bb_match_left WHERE user_id = $1", [userId])).length > 0;
}

/**
 * The same for every way of writing one address (capitals, "+anything", dots in Gmail), and of no use to
 * anyone who does not hold our secret.
 */
export function emailKey(email: string): string {
  const [name = "", domain = ""] = email.trim().toLowerCase().split("@");
  const gmail = domain === "gmail.com" || domain === "googlemail.com";
  const plain = name.split("+")[0]!;
  return createHmac("sha256", process.env.CLERK_SECRET_KEY ?? "").update(`${gmail ? plain.replaceAll(".", "") : plain}@${gmail ? "gmail.com" : domain}`).digest("hex");
}

/**
 * Run when someone opens matching or saves a profile. If the organisers blocked an earlier account with this
 * address, this one is blocked too. False means they may not come in.
 */
export async function admit(userId: string, key: string): Promise<boolean> {
  const q = await db();
  await q(
    `INSERT INTO bb_match_bans (user_id, reason, by_id, email_key)
     SELECT $1, reason, by_id, email_key FROM bb_match_bans WHERE email_key = $2 LIMIT 1 ON CONFLICT DO NOTHING`,
    [userId, key],
  );
  await q("UPDATE bb_match_profiles SET email_key = $2 WHERE user_id = $1 AND email_key IS DISTINCT FROM $2", [userId, key]);
  return !(await isShut(userId));
}

export type SavedProfile = PublicProfile & { listed: boolean; consentVersion: string };

export async function getProfile(userId: string): Promise<SavedProfile | null> {
  const q = await db();
  const rows = await q(
    `SELECT ${COLS}, listed, consent_version AS "consentVersion" FROM bb_match_profiles WHERE user_id = $1`,
    [userId],
  );
  return (rows[0] as SavedProfile | undefined) ?? null;
}

/** One visible participant, or nobody if they are hidden or either person has blocked the other. */
export async function getPerson(meId: string, id: string): Promise<PublicProfile | null> {
  const q = await db();
  const rows = await q(`SELECT ${COLS} FROM bb_match_profiles p WHERE p.user_id = $2 AND ${VISIBLE} AND ${NOT_BLOCKED}`, [meId, id]);
  return (rows[0] as PublicProfile | undefined) ?? null;
}

/** A handful of visible participants for the front page. Reshuffled daily, so everyone gets a turn at being seen. */
export async function browse(meId: string): Promise<PublicProfile[]> {
  const q = await db();
  return (await q(
    `SELECT ${COLS} FROM bb_match_profiles p WHERE ${VISIBLE} AND p.user_id <> $1 AND ${NOT_BLOCKED}
     ORDER BY md5(p.user_id || $1 || current_date::text) LIMIT 14`,
    [meId],
  )) as PublicProfile[];
}

/** What a profile is embedded as, so it can be compared by meaning. */
export const profileText = (p: ProfileInput) =>
  [
    `${p.roles.length ? list(p.roles.map((r) => labelOf("role", r))) : "someone"}${p.skills.length ? ` who knows ${list(p.skills.map((s) => labelOf("skill", s)))}` : ""}`,
    p.building && `Wants to work on ${p.building}`,
    p.traits.length && `Is ${list(p.traits.map((t) => labelOf("trait", t)))}`,
    p.track && `Joining ${labelOf("track", p.track)}`,
    p.tagline,
    p.about,
  ]
    .filter(Boolean)
    .join(". ");

export async function saveProfile(userId: string, imageUrl: string | null, p: ProfileInput, key: string | null = null) {
  const [q, vec] = await Promise.all([db(), embed(profileText(p))]);
  await q(
    `INSERT INTO bb_match_profiles
       (user_id, name, image_url, tagline, about, building, roles, skills, traits, track, links, listed, profile_vec, consent_version, email_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7::text[], $8::text[], $9::text[], $10, $11::text[], $12, $13::vector, $14, $15)
     ON CONFLICT (user_id) DO UPDATE SET
       name = EXCLUDED.name, image_url = EXCLUDED.image_url, tagline = EXCLUDED.tagline, about = EXCLUDED.about,
       building = EXCLUDED.building, roles = EXCLUDED.roles, skills = EXCLUDED.skills, traits = EXCLUDED.traits,
       track = EXCLUDED.track, links = EXCLUDED.links, listed = EXCLUDED.listed, profile_vec = EXCLUDED.profile_vec,
       consent_at = CASE WHEN bb_match_profiles.consent_version = EXCLUDED.consent_version
                         THEN bb_match_profiles.consent_at ELSE now() END,
       consent_version = EXCLUDED.consent_version, email_key = EXCLUDED.email_key, updated_at = now()`,
    [userId, p.name, imageUrl, p.tagline, p.about, p.building, p.roles, p.skills, p.traits, p.track, p.links, p.listed, vec, CONSENT_VERSION, key],
  );
  // Whoever blocked an earlier account of theirs has blocked this one too, unless they have since changed their mind.
  if (key)
    await q(
      `INSERT INTO bb_match_pairs (a, b, blocked_by)
       SELECT LEAST($1, o.id), GREATEST($1, o.id), ARRAY[o.id]
       FROM bb_match_left l JOIN bb_match_pairs x ON l.user_id IN (x.a, x.b)
         CROSS JOIN LATERAL (SELECT CASE WHEN x.a = l.user_id THEN x.b ELSE x.a END AS id) o
       WHERE l.email_key = $2 AND l.user_id <> $1 AND o.id <> $1 AND o.id = ANY(x.blocked_by)
       ON CONFLICT DO NOTHING`,
      [userId, key],
    );
}

export async function setPhoto(userId: string, imageUrl: string | null) {
  const q = await db();
  await q("UPDATE bb_match_profiles SET image_url = $2, updated_at = now() WHERE user_id = $1", [userId, imageUrl]);
}

/** Everything held about one person, for their own download. The vectors are left out: they only restate the text. */
export async function exportProfile(userId: string) {
  const q = await db();
  const rows = await q(
    `SELECT ${COLS}, listed, consent_version AS "consentVersion", consent_at AS "consentAt",
       created_at AS "createdAt", updated_at AS "updatedAt"
     FROM bb_match_profiles WHERE user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

/** Removes their Stream account and everything they sent, if they ever opened messages. */
async function deleteChatUser(userId: string) {
  if (!isChatOn()) return;
  await streamServer()
    .deleteUser(userId, { hard_delete: true, mark_messages_deleted: true, delete_conversation_channels: true })
    .catch((e: { status?: number }) => {
      if (e?.status !== 404) throw e; // never opened messages, so there is nothing to delete
    });
}

/**
 * Someone leaves. Their profile, photo and match data go at once and nobody can find or write to them again.
 * Conversations stay, for the other person and for the organisers, under "Deleted account" and with no way to
 * carry on. Everything left behind goes with the rest when matching closes. Safe to run twice.
 */
export async function deleteProfile(userId: string) {
  const q = await db();
  if (isChatOn()) {
    const s = streamServer();
    // Cuts any open connection. Someone who never opened messages is unknown to Stream, which is fine.
    const unknown = (e: { status?: number }) => {
      if (e?.status !== 404 && e?.status !== 400) throw e;
    };
    await s.partialUpdateUser({ id: userId, set: { name: "Deleted account" } }).catch(unknown);
    await s.revokeUserToken(userId, new Date()).catch(unknown);
  }
  await q("INSERT INTO bb_match_left (user_id, name, email_key) SELECT user_id, name, email_key FROM bb_match_profiles WHERE user_id = $1 ON CONFLICT DO NOTHING", [userId]);
  // Their own blocks are no longer needed. Blocks against them are, see saveProfile.
  await q("DELETE FROM bb_match_pairs WHERE started_at IS NULL AND ((a = $1 AND NOT b = ANY(blocked_by)) OR (b = $1 AND NOT a = ANY(blocked_by)))", [userId]);
  await q("DELETE FROM bb_match_staff WHERE user_id = $1", [userId]);
  await q("DELETE FROM bb_match_profiles WHERE user_id = $1", [userId]);
}

const EXPIRE_SLICE = 200;

/**
 * The end of the data's life. Works in slices so one slow message deletion cannot block the rest. Pairs need
 * no tidying person by person, since every table is emptied once the last profile is gone.
 */
export async function deleteExpired(): Promise<number> {
  const q = await db();
  await q("DELETE FROM bb_match_sends WHERE day < (now() AT TIME ZONE 'Asia/Singapore')::date");
  if (!isMatchOver()) return 0;
  const ids = (await q(`SELECT user_id FROM bb_match_profiles UNION SELECT user_id FROM bb_match_left LIMIT ${EXPIRE_SLICE}`)).map((r) => r.user_id as string);
  const gone: string[] = [];
  // ponytail: 5 Stream deletions at a time keeps 200 inside the cron's minute; raise it if Stream allows more.
  for (let i = 0; i < ids.length; i += 5) {
    const slice = ids.slice(i, i + 5);
    const done = await Promise.allSettled(slice.map(deleteChatUser));
    done.forEach((d, j) => {
      if (d.status === "fulfilled") gone.push(slice[j]!);
      else console.error("match: could not delete a profile, will retry on the next run", d.reason);
    });
  }
  await q("DELETE FROM bb_match_profiles WHERE user_id = ANY($1::text[])", [gone]);
  await q("DELETE FROM bb_match_left WHERE user_id = ANY($1::text[])", [gone]);
  if (ids.length < EXPIRE_SLICE && gone.length === ids.length) {
    await q("DELETE FROM bb_match_pairs");
    await q("DELETE FROM bb_match_bans");
    await q("DELETE FROM bb_match_staff");
    await q("DELETE FROM bb_match_audit");
    // A report nobody has finished with yet outlives the rest, until an organiser closes it.
    await q("DELETE FROM bb_match_reports WHERE closed_at IS NOT NULL");
  }
  return gone.length;
}

/* --------------------------------- Matching --------------------------------- */

/**
 * score = 0.8 sim(request, their profile) + 0.2 share of the requested skills they list
 *
 * Words come before the score. Someone who fits the role, the skill and the working style that were asked
 * for always comes before someone who fits two of them, and so on down to people who fit none. So asking for
 * an experienced developer never puts an experienced designer on top while such a developer is waiting.
 * A word that is not one of our blocks also counts when someone mentions it in what they wrote, and counts
 * for half when they list a skill close to it.
 */
export type Ranking = { weights: Record<keyof typeof WEIGHTS, number>; exactFirst: boolean; limit: number };
const RANKING: Ranking = { weights: WEIGHTS, exactFirst: true, limit: 3 };

/** The ranked list itself. `how` only changes in scripts/eval-match.ts, which compares ways of ranking. */
export async function rank(meId: string, query: Query, seen: string[] = [], how: Partial<Ranking> = {}): Promise<Scored[]> {
  const { weights: w, exactFirst, limit } = { ...RANKING, ...how };
  const near = [...new Set(query.skills.flatMap(nearBy))];
  const asked = describe(query) + (near.length ? ` (${near.map((s) => labelOf("skill", s)).join(", ")})` : "");
  const [vec, q] = await Promise.all([embed(asked), db()]);
  const lower = (a: string[]) => a.map((w) => w.toLowerCase());
  const lists = (col: string, n: number) => `EXISTS (SELECT 1 FROM unnest(p.${col}) w WHERE lower(w) = ANY($${n}::text[]))`;
  const mentions = (n: number) => `COALESCE(lower(concat_ws(' ', p.tagline, p.about, p.building)) ~ $${n}::text, false)`;
  const rows = await q(
    `WITH scored AS (
       SELECT p.*,
         GREATEST(0, COALESCE(1 - (p.profile_vec <=> $2::vector), 0)) AS request,
         CASE WHEN cardinality($4::text[]) = 0 THEN 0
              ELSE (SELECT count(*) FROM unnest(p.skills) w WHERE lower(w) = ANY($4::text[]))::float8 / cardinality($4::text[])
         END AS tags,
         2 * (${lists("roles", 3)} OR ${mentions(8)})::int + 2 * (${lists("traits", 5)} OR ${mentions(10)})::int
           + CASE WHEN ${lists("skills", 4)} OR ${mentions(9)} THEN 2 WHEN p.skills && $11::text[] THEN 1 ELSE 0 END AS exact
       FROM bb_match_profiles p
       WHERE ${VISIBLE} AND p.user_id <> $1 AND NOT (p.user_id = ANY($6::text[])) AND ${NOT_BLOCKED}
         AND ($7::text IS NULL OR p.track IS NULL OR p.track = $7)
     )
     SELECT ${COLS}, request, tags, count(*) OVER ()::int AS pool
     FROM scored
     ORDER BY ${exactFirst ? "exact DESC," : ""} ${w.request} * request + ${w.tags} * tags DESC, user_id
     LIMIT ${Math.trunc(limit)}`,
    [
      meId, vec, lower(query.roles), lower(query.skills), lower(query.traits), seen, query.track,
      mentionPattern("role", query.roles), mentionPattern("skill", query.skills), mentionPattern("trait", query.traits), near,
    ],
  );
  return rows.map((r) => {
    const { request, tags, pool, ...person } = r as PublicProfile & Omit<Scored, "person">;
    return { person, request, tags, pool };
  });
}

export async function findPeople(meId: string, me: SavedProfile, query: Query, seen: string[]): Promise<FindResult> {
  const scored = await rank(meId, query, seen);
  // `pool` counts who is left after `seen`, so those already shown are added back.
  const pool = (scored[0]?.pool ?? 0) + seen.length;
  const matches = scored.map((s) => toMatch(s, query, me));
  return { matches, ...resultReply(query, matches, pool, seen.length) };
}

/* --------------------------------- Messages --------------------------------- */

let stream: StreamChat | null = null;

/** Server-side Stream client, created on first use (no secrets at build time). */
export function streamServer(): StreamChat {
  const key = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const secret = process.env.STREAM_API_SECRET;
  if (!key || !secret) throw new Error("Stream Chat keys are not set");
  // The library gives up after three seconds, and Stream takes slightly longer than that to save a channel type.
  stream ??= new StreamChat(key, secret, { timeout: 12_000 });
  return stream;
}
