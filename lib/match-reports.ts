import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { REPORT_REASONS, type Fail, type PublicProfile, type ReportReason } from "@/lib/beyond-binary/match/schema";
import { db, getProfile, isChatOn, streamServer } from "@/lib/match";
import { isTelegramSet, tellOrganisers } from "@/lib/telegram";
import { CHANNEL_TYPE, channelId, hasTalked, transcript, type Line } from "@/lib/match-chat";

/** Reports, account blocks and the organisers' view of conversations. Callers check who is asking. */

export type Report = {
  id: string;
  reporterId: string;
  reporterName: string;
  targetId: string;
  targetName: string;
  reason: ReportReason;
  note: string;
  createdAt: string;
  closedAt: string | null;
  closedBy: string | null;
  outcome: string | null;
  /** "sent", or why the Telegram alert did not go out. */
  alert: string | null;
  count: number;
};
export type Receipt = Report & { profile: Partial<PublicProfile>; messages: Line[]; digest: string; intact: boolean };

/** The columns are json, which keeps keys in the order they were written, so the text hashes as it is. */
const digestOf = (profile: unknown, messages: Line[]) => createHash("sha256").update(JSON.stringify([profile, messages])).digest("hex");

export async function fileReport(reporterId: string, r: { id: string; reason: ReportReason; note: string }): Promise<{ id: string } | Fail> {
  const q = await db();
  const [reporter, target, [left], talked] = await Promise.all([
    getProfile(reporterId),
    getProfile(r.id),
    q("SELECT name FROM bb_match_left WHERE user_id = $1", [r.id]),
    hasTalked(reporterId, r.id),
  ]);
  if (!reporter) return { error: "no_profile" };
  // Deleting an account is not a way out of a report: people they wrote to can still send one.
  if (!target && !(left && talked)) return { error: "not_found" };
  const messages = isChatOn() && talked ? await transcript(channelId(reporterId, r.id)) : [];
  const { name, tagline, about, building, roles, skills, traits, links, imageUrl } = target ?? ({ name: left!.name as string } as Partial<PublicProfile> & { name: string });
  const profile = { name, tagline, about, building, roles, skills, traits, links, imageUrl };
  const id = `R${randomBytes(4).toString("hex").toUpperCase()}`;
  await q(
    `INSERT INTO bb_match_reports (id, reporter_id, reporter_name, target_id, target_name, reason, note, profile, messages, digest)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::json, $9::json, $10)`,
    [id, reporterId, reporter.name, r.id, name, r.reason, r.note, JSON.stringify(profile), JSON.stringify(messages), digestOf(JSON.parse(JSON.stringify(profile)), messages)],
  );
  return { id };
}

/**
 * Tells the organisers' Telegram group that a report is waiting. It holds no names and no messages, only a
 * link that needs an admin account to open. The outcome is kept with the report, so a missed alert shows.
 */
export async function notifyOrganisers(id: string, reason: ReportReason): Promise<string> {
  // The link has to open the site whose database holds the report. A report made on somebody's own machine or on a
  // preview is not on the live site, so it says so and links to where it is.
  const { VERCEL_ENV: env, VERCEL_PROJECT_PRODUCTION_URL: live, VERCEL_URL: preview } = process.env;
  const site = env === "production" ? `https://${live ?? "www.ntuwit.com"}` : preview ? `https://${preview}` : "http://localhost:3000";
  const alert = await tellOrganisers(`${env === "production" ? "" : "[Test, not on the live site] "}New Beyond Binary report (${REPORT_REASONS[reason]}). Please look at it within 24 hours.\n${site}/admin/matching/${id}`).then(
    () => "sent",
    (e: Error) => e.message,
  );
  if (alert !== "sent") console.error("match: report alert not sent.", alert);
  const q = await db();
  await q("UPDATE bb_match_reports SET alert = $2 WHERE id = $1", [id, alert]);
  return alert;
}

/** Tries again for open reports nobody was told about. Runs with the daily job. */
export async function retryAlerts() {
  if (!isTelegramSet()) return;
  const q = await db();
  for (const r of await q("SELECT id, reason FROM bb_match_reports WHERE closed_at IS NULL AND alert IS DISTINCT FROM 'sent' ORDER BY created_at LIMIT 10"))
    if ((await notifyOrganisers(r.id as string, r.reason as ReportReason)) !== "sent") return;
}

const REPORT = `id, reporter_id AS "reporterId", reporter_name AS "reporterName", target_id AS "targetId", target_name AS "targetName",
  reason, note, created_at AS "createdAt", closed_at AS "closedAt", closed_by AS "closedBy", outcome, alert, json_array_length(messages) AS count`;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const clean = <T extends Record<string, unknown>>(r: T) => ({ ...r, createdAt: iso(r.createdAt), closedAt: iso(r.closedAt) });

export async function listReports(): Promise<Report[]> {
  const q = await db();
  return (await q(`SELECT ${REPORT} FROM bb_match_reports ORDER BY closed_at IS NOT NULL, created_at DESC LIMIT 300`)).map(clean) as unknown as Report[];
}

export async function openReports(): Promise<number> {
  const q = await db();
  return (await q("SELECT count(*)::int AS n FROM bb_match_reports WHERE closed_at IS NULL"))[0]!.n as number;
}

export async function getReport(id: string): Promise<Receipt | null> {
  const q = await db();
  const [row] = await q(`SELECT ${REPORT}, profile, messages, digest FROM bb_match_reports WHERE id = $1`, [id]);
  if (!row) return null;
  return { ...clean(row), intact: digestOf(row.profile, row.messages as Line[]) === row.digest } as unknown as Receipt;
}

export async function closeReport(id: string, by: string, outcome: string) {
  const q = await db();
  await q("UPDATE bb_match_reports SET closed_at = now(), closed_by = $2, outcome = $3 WHERE id = $1 AND closed_at IS NULL", [id, by, outcome]);
}

/** Stops an account from using matching at once: hidden everywhere, and any open chat connection is cut. */
export async function banUser(userId: string, by: string, reason: string) {
  const q = await db();
  await q(
    `INSERT INTO bb_match_bans (user_id, reason, by_id, email_key)
     VALUES ($1, $2, $3, COALESCE((SELECT email_key FROM bb_match_profiles WHERE user_id = $1), (SELECT email_key FROM bb_match_left WHERE user_id = $1)))
     ON CONFLICT (user_id) DO UPDATE SET reason = EXCLUDED.reason`,
    [userId, reason, by],
  );
  if (isChatOn())
    await streamServer()
      .revokeUserToken(userId, new Date())
      .catch((e: { status?: number }) => {
        if (e?.status !== 404 && e?.status !== 400) throw e; // never opened messages, so there is nothing to cut
      });
}

/** For each account: why the organisers blocked it, if they did, and whether it still has a profile. */
export async function standing(ids: string[]): Promise<Map<string, { banned: string | null; profile: boolean }>> {
  const q = await db();
  const rows = await q(
    `SELECT u.id, b.reason AS banned, EXISTS (SELECT 1 FROM bb_match_profiles p WHERE p.user_id = u.id) AS profile
     FROM unnest($1::text[]) u(id) LEFT JOIN bb_match_bans b ON b.user_id = u.id`,
    [ids],
  );
  return new Map(rows.map((r) => [r.id as string, { banned: r.banned as string | null, profile: r.profile as boolean }]));
}

export async function unbanUser(userId: string) {
  const q = await db();
  await q("DELETE FROM bb_match_bans WHERE user_id = $1 OR email_key = (SELECT email_key FROM bb_match_bans WHERE user_id = $1)", [userId]);
}

/** A page number from an address bar, where anything can be typed: -1, 1e99, "abc". */
export function pageNumber(raw: unknown, max: number): number {
  const n = typeof raw === "string" ? Math.trunc(Number(raw)) : 0;
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
}

export type Member = { userId: string; name: string; tagline: string; imageUrl: string | null; listed: boolean; banned: string | null; gone: boolean; staff: boolean; reports: number; joinedAt: string };

export async function listMembers(search: string, page: number, size = 40): Promise<{ members: Member[]; total: number }> {
  const q = await db();
  const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  // People who have left stay on this list, so the organisers can still see that they were here.
  const from = `(SELECT user_id, name, tagline, image_url, listed, created_at, false AS gone FROM bb_match_profiles
    UNION ALL SELECT user_id, name, '', NULL, false, at, true FROM bb_match_left l
      WHERE NOT EXISTS (SELECT 1 FROM bb_match_profiles x WHERE x.user_id = l.user_id)) p`;
  const where = "WHERE $1 = '%%' OR p.name ILIKE $1 OR p.tagline ILIKE $1 OR p.user_id = $2";
  const [rows, [n]] = await Promise.all([
    q(
      `SELECT p.user_id AS "userId", p.name, p.tagline, p.image_url AS "imageUrl", p.listed, p.gone, EXISTS (SELECT 1 FROM bb_match_staff s WHERE s.user_id = p.user_id) AS staff, b.reason AS banned, p.created_at AS "joinedAt",
         (SELECT count(*)::int FROM bb_match_reports r WHERE r.target_id = p.user_id) AS reports
       FROM ${from} LEFT JOIN bb_match_bans b ON b.user_id = p.user_id ${where}
       ORDER BY b.user_id IS NULL, reports DESC, p.name, p.user_id LIMIT ${size} OFFSET ${Math.max(0, Math.trunc(page)) * size}`,
      [like, search],
    ),
    q(`SELECT count(*)::int AS n FROM ${from} ${where}`, [like, search]),
  ]);
  return { members: rows.map((r) => ({ ...r, joinedAt: iso(r.joinedAt) })) as unknown as Member[], total: n!.n as number };
}

export async function namesOf(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const q = await db();
  return new Map((await q("SELECT user_id, name || ' (deleted)' AS name FROM bb_match_left WHERE user_id = ANY($1::text[]) UNION ALL SELECT user_id, name FROM bb_match_profiles WHERE user_id = ANY($1::text[])", [ids])).map((r) => [r.user_id as string, r.name as string]));
}

export type Chat = { id: string; people: { id: string; name: string }[]; lastAt: string | null; last: string };

/** Every conversation, straight from Stream, newest first. */
export async function listChats(page: number, member?: string, size = 25): Promise<Chat[]> {
  const channels = await streamServer().queryChannels(
    { type: CHANNEL_TYPE, ...(member ? { members: { $in: [member] } } : {}) },
    { last_message_at: -1 },
    { limit: size, offset: Math.max(0, Math.trunc(page)) * size, message_limit: 1, state: true, watch: false },
  );
  const members = channels.map((c) => Object.keys(c.state.members));
  const names = await namesOf([...new Set(members.flat())]);
  return channels.map((c, i) => ({
    id: c.id!,
    people: members[i]!.map((id) => ({ id, name: names.get(id) ?? "Deleted account" })),
    lastAt: iso(c.data?.last_message_at),
    last: c.state.messages.at(-1)?.text ?? "",
  }));
}

export async function getChat(id: string): Promise<{ people: { id: string; name: string }[]; messages: Line[] } | null> {
  const [chat] = await streamServer().queryChannels({ type: CHANNEL_TYPE, id }, {}, { limit: 1, message_limit: 1, state: true, watch: false });
  if (!chat) return null;
  const ids = Object.keys(chat.state.members);
  const [names, messages] = await Promise.all([namesOf(ids), transcript(id)]);
  return { people: ids.map((x) => ({ id: x, name: names.get(x) ?? "Deleted account" })), messages };
}

export type Audit = { by: string; action: string; subject: string; at: string };

export async function record(by: string, action: string, subject: string) {
  const q = await db();
  await q("INSERT INTO bb_match_audit (by_id, action, subject) VALUES ($1, $2, $3)", [by, action, subject]);
}

export async function listAudit(): Promise<Audit[]> {
  const q = await db();
  return (await q("SELECT by_id AS by, action, subject, at FROM bb_match_audit ORDER BY id DESC LIMIT 200")).map((r) => ({ ...r, at: iso(r.at) })) as unknown as Audit[];
}
