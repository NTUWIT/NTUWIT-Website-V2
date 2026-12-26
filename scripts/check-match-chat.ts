// The rules around messages: the daily allowance, blocks, hidden profiles, and what is deleted. Part of
// `yarn test`, with a throwaway Postgres and a stand-in for Stream.
// `yarn check:chat` (--live) checks your real Stream keys instead, and proves that a browser token cannot send.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { StreamChat } from "stream-chat";

import { EMPTY_PROFILE, MESSAGES_PER_DAY, MESSAGE_MAX, messageInput } from "@/lib/beyond-binary/match/schema";
import { admit, browse, deleteExpired, deleteProfile, emailKey, findPeople, getPerson, getProfile, isBanned, isShut, saveProfile, setDatabase, setStaff, streamServer } from "@/lib/match";
import { CHANNEL_TYPE, channelId, chatPeople, ensureChannelType, messagesLeft, sendMessage, setBlock } from "@/lib/match-chat";
import { banUser, closeReport, fileReport, getReport, listAudit, listMembers, listReports, notifyOrganisers, openReports, pageNumber, record, unbanUser } from "@/lib/match-reports";
import { withinLimit } from "@/lib/ratelimit";
import { tellOrganisers } from "@/lib/telegram";

/** Databases made by an earlier version still work: saving fails if a column it needed is left behind. */
async function upgrade() {
  const pg = new PGlite({ extensions: { vector } });
  await pg.exec(`CREATE EXTENSION vector;
    CREATE TABLE bb_match_profiles (user_id text PRIMARY KEY, name text NOT NULL, image_url text, tagline text NOT NULL, about text NOT NULL,
      building text NOT NULL, roles text[] NOT NULL, skills text[] NOT NULL, traits text[] NOT NULL, track text,
      want_roles text[] NOT NULL, want_skills text[] NOT NULL, want_note text NOT NULL, links text[] NOT NULL,
      listed boolean NOT NULL DEFAULT false, profile_vec vector(384), offer_vec vector(384), want_vec vector(384), consent_version text NOT NULL,
      consent_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
    INSERT INTO bb_match_profiles (user_id, name, tagline, about, building, roles, skills, traits, want_roles, want_skills, want_note, links, consent_version)
      VALUES ('old', 'Old', 'here before', '', '', '{designer}', '{figma}', '{}', '{}', '{}', '', '{}', '1');
    CREATE TABLE bb_match_reports (id text PRIMARY KEY, reporter_id text NOT NULL, reporter_name text NOT NULL, target_id text NOT NULL,
      target_name text NOT NULL, reason text NOT NULL, note text NOT NULL, profile jsonb NOT NULL, messages jsonb NOT NULL, digest text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz, closed_by text, outcome text);`);
  const p = { ...EMPTY_PROFILE, name: "New", tagline: "just joined", roles: ["designer"], skills: ["figma"] };
  for (let start = 0; start < 2; start++) {
    setDatabase(async (text, params) => (await pg.query<Record<string, unknown>>(text, params)).rows);
    await saveProfile("new", null, p);
    await saveProfile("old", null, { ...p, name: "Old, edited" });
  }
  assert.equal((await getProfile("old"))?.name, "Old, edited", "earlier profiles are kept");
  const filed = await fileReport("new", { id: "old", reason: "other", note: "" });
  assert.ok("id" in filed && (await getReport(filed.id))!.intact, "receipts can be checked");
  await pg.close();
}

async function rules() {
  const pg = new PGlite({ extensions: { vector } });
  setDatabase(async (text, params) => (await pg.query<Record<string, unknown>>(text, params)).rows);
  process.env.NEXT_PUBLIC_STREAM_API_KEY = "test";
  process.env.STREAM_API_SECRET = "test";

  // Stand in for Stream: count what would have been sent, and fail on request.
  let sent = 0;
  let down = false;
  const kept: { id: string; text: string; user: { id: string }; created_at: string }[] = [];
  let revoked = 0;
  const s = streamServer();
  Object.assign(s, {
    getChannelType: async () => ({}),
    updateChannelType: async () => ({}),
    upsertUsers: async () => ({}),
    deleteUser: async () => ({}),
    partialUpdateUser: async () => ({}),
    revokeUserToken: async () => void revoked++,
    channel: () => ({
      create: async () => ({}),
      sendMessage: async (m: { text: string; user_id: string }) => {
        if (down) throw new Error("Stream is down");
        kept.push({ id: String(sent++), text: m.text, user: { id: m.user_id }, created_at: new Date(1e12 + sent).toISOString() });
      },
      // Pages backwards from the newest, as Stream does.
      query: async ({ messages: { limit, id_lt } }: { messages: { limit: number; id_lt?: string } }) => ({
        messages: kept.filter((m) => !id_lt || Number(m.id) < Number(id_lt)).slice(-limit),
      }),
    }),
  });

  const add = (id: string, listed = true) => saveProfile(id, null, { ...EMPTY_PROFILE, name: id, tagline: id, roles: ["designer"], skills: ["figma"], listed });
  await Promise.all([add("ana"), add("ben"), add("cat"), add("hid", false)]);

  // The allowance
  assert.equal(await messagesLeft("ana"), MESSAGES_PER_DAY);
  assert.deepEqual(await sendMessage("ana", "ben", "hello"), { channelId: channelId("ben", "ana"), left: MESSAGES_PER_DAY - 1 });
  down = true;
  const quiet = console.error;
  console.error = () => {};
  await assert.rejects(sendMessage("ana", "ben", "lost"));
  console.error = quiet;
  down = false;
  assert.equal(await messagesLeft("ana"), MESSAGES_PER_DAY - 1, "a message that failed is given back");
  const burst = await Promise.all(Array.from({ length: MESSAGES_PER_DAY + 10 }, () => sendMessage("ana", "ben", "hi")));
  assert.equal(burst.filter((r) => "left" in r).length, MESSAGES_PER_DAY - 1, "a burst cannot get past the limit");
  assert.equal(sent, MESSAGES_PER_DAY);
  assert.deepEqual(await sendMessage("ana", "cat", "one more"), { error: "no_messages_left" });
  assert.ok("left" in (await sendMessage("ben", "ana", "hi back")), "the limit is per person");
  assert.ok(messageInput.safeParse({ to: "ben", text: "x".repeat(MESSAGE_MAX) }).success);
  assert.ok(!messageInput.safeParse({ to: "ben", text: "x".repeat(MESSAGE_MAX + 1) }).success);
  assert.ok(!messageInput.safeParse({ to: "ben", text: " \u200B " }).success);

  // Hidden profiles
  assert.deepEqual(await sendMessage("ben", "hid", "hi"), { error: "not_found" });
  await add("ana", false);
  assert.ok("left" in (await sendMessage("ben", "ana", "still there?")), "hiding keeps existing conversations");

  // Blocks work both ways, and only the person who blocked can undo it
  await add("ana");
  await setBlock("ana", "ben", true);
  assert.deepEqual(await sendMessage("ben", "ana", "hi"), { error: "not_found" });
  assert.equal(await getPerson("ben", "ana"), null);
  assert.equal(await getPerson("ana", "ben"), null);
  assert.ok(!(await browse("ben")).some((p) => p.userId === "ana"));
  assert.deepEqual((await chatPeople("ana")).blocked.map((p) => p.name), ["ben"]);
  assert.deepEqual((await chatPeople("ben")).blocked, [], "only the person who blocked can lift it");
  const seenBy = async (id: string, other: string) => (await chatPeople(id)).people.find((p) => p.userId === other);
  assert.equal((await seenBy("ben", "ana"))?.closed, "them", "the conversation stays, and says why it stopped");
  assert.equal((await seenBy("ana", "ben"))?.closed, "you");
  await setBlock("ben", "ana", false);
  assert.equal(await getPerson("ben", "ana"), null);
  await deleteProfile("ben");
  await add("ben");
  assert.equal(await getPerson("ben", "ana"), null, "rejoining is not a way around a block");
  await setBlock("ana", "ben", false);
  assert.equal((await getPerson("ben", "ana"))?.name, "ana");

  // Paging reaches everybody once, and stops
  const all = Array.from({ length: 23 }, (_, i) => `p${i}`);
  for (const id of all) await add(id);
  const me = (await getProfile("cat"))!;
  const query = { roles: ["designer"], skills: ["figma"], traits: [], track: null };
  const met: string[] = [];
  for (let more = true, pages = 0; more; pages++) {
    assert.ok(pages < 20, "paging ends");
    const page = await findPeople("cat", me, query, met);
    met.push(...page.matches.map((m) => m.person.userId));
    more = page.more;
  }
  assert.equal(new Set(met).size, met.length, "nobody comes up twice");
  assert.deepEqual([...met].sort(), ["ana", "ben", ...all].sort(), "everybody comes up");

  // A report keeps the whole conversation, however long, and outlives the account
  await sendMessage("cat", "ana", "hello ana");
  while (kept.length < 650) kept.push({ id: String(sent++), text: `line ${sent}`, user: { id: "cat" }, created_at: new Date(1e12 + sent).toISOString() });
  const filed = await fileReport("ana", { id: "cat", reason: "harassment", note: "please look" });
  assert.ok("id" in filed);
  await deleteProfile("cat");
  assert.equal(await getProfile("cat"), null);
  assert.ok(await isShut("cat"), "a session that outlives its account opens nothing");
  assert.equal(await getPerson("ana", "cat"), null, "nobody can find someone who left");
  assert.deepEqual(await sendMessage("ana", "cat", "hi"), { error: "not_found" });
  const left = (await seenBy("ana", "cat"))!;
  assert.deepEqual([left.name, left.imageUrl, left.closed], ["Deleted account", null, "gone"], "their conversation stays, without them");
  await deleteProfile("cat"); // Clerk's webhook runs it a second time
  assert.ok((await listMembers("cat", 0)).members[0]!.gone, "organisers can see that they were here");
  const late = await fileReport("ana", { id: "cat", reason: "threats", note: "" });
  assert.ok("id" in late && (await getReport(late.id))!.intact, "leaving is not a way out of a report");
  await closeReport(late.id, "boss", "Same as the other");
  await pg.query("DELETE FROM bb_match_reports WHERE id = $1", [late.id]);
  const receipt = (await getReport(filed.id))!;
  assert.equal(receipt.messages.length, 650, "nothing is cut off");
  assert.deepEqual(receipt.messages.map((m) => m.text), kept.map((m) => m.text), "in order");
  assert.equal(receipt.profile.name, "cat");
  assert.ok(receipt.intact);
  await pg.query("UPDATE bb_match_reports SET messages = jsonb_set(messages::jsonb, '{0,text}', '\"changed\"')::json");
  assert.ok(!(await getReport(filed.id))!.intact, "a changed receipt shows");
  assert.deepEqual(await fileReport("ana", { id: "nobody", reason: "other", note: "" }), { error: "not_found" });
  const profileOnly = await fileReport("ana", { id: "p1", reason: "other", note: "" });
  assert.ok("id" in profileOnly && (await getReport(profileOnly.id))!.messages.length === 0, "a profile can be reported without a conversation");
  assert.equal((await listReports()).length, 2);
  await closeReport(filed.id, "boss", "Warned");
  assert.equal(await openReports(), 1);

  // A blocked account disappears, and comes back when the block is lifted
  await banUser("ben", "boss", "spam");
  assert.ok(revoked > 1, "open chats are cut");
  assert.ok(await isBanned("ben"));
  assert.equal(await getPerson("ana", "ben"), null);
  assert.ok(!(await browse("ana")).some((p) => p.userId === "ben"));
  assert.ok(!(await findPeople("ana", (await getProfile("ana"))!, query, met.filter((m) => m !== "ben"))).matches.length);
  assert.deepEqual(await sendMessage("ana", "ben", "hi"), { error: "not_found" });
  assert.equal((await listMembers("", 0)).members[0]!.name, "ben", "blocked accounts are listed first");
  assert.equal((await listMembers("%", 0)).total, 0, "a search for % is not a search for everyone");
  await unbanUser("ben");
  assert.equal((await getPerson("ana", "ben"))?.name, "ben");
  await record("boss", "Opened report", filed.id);
  assert.equal((await listAudit())[0]!.subject, filed.id);

  // Organisers are out of sight and out of the messages, on both sides
  await setStaff("ben", true);
  assert.equal(await getPerson("ana", "ben"), null);
  assert.ok(!(await browse("ana")).some((p) => p.userId === "ben"));
  assert.ok(!(await findPeople("ana", (await getProfile("ana"))!, query, met.filter((m) => m !== "ben"))).matches.length);
  assert.deepEqual(await sendMessage("ana", "ben", "hi"), { error: "not_found" });
  assert.deepEqual(await sendMessage("ben", "ana", "hi"), { error: "staff" });
  assert.equal((await seenBy("ana", "ben"))?.closed, "staff");
  await setStaff("ben", false);
  assert.equal((await getPerson("ana", "ben"))?.name, "ben", "and back again if the role is taken away");

  // A new account with the same address does not get around a block, by the organisers or by a participant
  process.env.CLERK_SECRET_KEY = "secret";
  const key = emailKey("Eve.Lee@gmail.com");
  assert.equal(emailKey("evelee+two@googlemail.com "), key, "one inbox is one person");
  assert.notEqual(emailKey("eve.lee@ntu.edu.sg"), emailKey("evelee@ntu.edu.sg"));
  const join = (id: string) => saveProfile(id, null, { ...EMPTY_PROFILE, name: id, tagline: id, roles: ["designer"], skills: ["figma"], listed: true }, key);
  await join("eve1");
  await setBlock("ana", "eve1", true);
  await deleteProfile("eve1");
  assert.ok(await admit("eve2", key));
  await join("eve2");
  assert.equal(await getPerson("eve2", "ana"), null, "the block follows them");
  await setBlock("ana", "eve2", false);
  await join("eve2");
  assert.equal((await getPerson("eve2", "ana"))?.name, "ana", "and can be lifted for good");
  await banUser("eve2", "boss", "spam");
  await deleteProfile("eve2");
  assert.ok(!(await admit("eve3", key)), "nor does it get around the organisers");
  assert.ok(await isBanned("eve3"));
  await unbanUser("eve3");
  assert.ok(await admit("eve4", key), "lifting the block lifts it for every account");

  // Address bars and limits
  assert.deepEqual(["-1", "3", "2.9", "1e99", "abc", "Infinity", "", undefined, ["1"]].map((v) => pageNumber(v, 40)), [0, 3, 2, 40, 0, 0, 0, 0, 0]);
  delete process.env.UPSTASH_REDIS_REST_URL;
  const tries = await Promise.all(Array.from({ length: 12 }, () => withinLimit("report", "ana")));
  assert.equal(tries.filter(Boolean).length, 5, "limits hold when Upstash cannot be reached");
  assert.ok(await withinLimit("report", "ben"), "per person");

  // Telegram
  delete process.env.TELEGRAM_BOT_TOKEN;
  const mute = console.error;
  console.error = () => {};
  assert.match(await notifyOrganisers(filed.id, "other"), /not set up/);
  console.error = mute;
  assert.match((await getReport(filed.id))!.alert!, /not set up/, "a missed alert is kept with the report");
  process.env.TELEGRAM_BOT_TOKEN = "SECRET";
  process.env.TELEGRAM_CHAT_ID = "-1";
  const calls: string[] = [];
  await tellOrganisers("x", async (_, body) => {
    calls.push(body);
    if (calls.length === 1) throw Object.assign(new Error("no"), { code: "ENETUNREACH" });
    if (calls.length === 2) return { ok: false, error_code: 400, description: "upgraded", parameters: { migrate_to_chat_id: -100 } };
    return { ok: true };
  });
  assert.equal(JSON.parse(calls[2]!).chat_id, -100, "retries, and follows a group to its new id");
  await assert.rejects(tellOrganisers("x", async () => ({ ok: false, error_code: 400, description: "Bad Request: chat not found" })), /TELEGRAM_CHAT_ID/);
  await assert.rejects(tellOrganisers("x", async () => { throw Object.assign(new Error("SECRET"), { code: "ETIMEDOUT" }); }), (e: Error) => /ETIMEDOUT/.test(e.message) && !/SECRET/.test(e.message));

  for (const id of [...all, "hid"]) await deleteProfile(id);
  await deleteProfile("ana");
  await deleteProfile("ben");
  assert.equal((await pg.query("SELECT 1 FROM bb_match_pairs WHERE started_at IS NULL AND cardinality(blocked_by) = 0 AND NOT (a LIKE 'eve%' OR b LIKE 'eve%')")).rows.length, 0);

  // When matching closes, every profile goes in one run, and only a report still open stays behind
  await Promise.all([add("ana"), add("ben"), add("dan")]);
  await sendMessage("ana", "ben", "hi");
  await setBlock("dan", "ana", true);
  await banUser("ben", "boss", "test");
  const opened = await openReports();
  const realNow = Date.now;
  Date.now = () => Date.parse("2027-04-01T00:00:00+08:00");
  await deleteExpired();
  Date.now = realNow;
  for (const t of ["bb_match_profiles", "bb_match_pairs", "bb_match_bans", "bb_match_audit", "bb_match_left"])
    assert.equal((await pg.query(`SELECT 1 FROM ${t}`)).rows.length, 0, `${t} is emptied when matching closes`);
  assert.equal((await listReports()).length, opened, "an open report outlives the rest");
  await pg.close();
}

async function live() {
  const key = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const secret = process.env.STREAM_API_SECRET;
  if (!key || !secret) throw new Error("Add NEXT_PUBLIC_STREAM_API_KEY and STREAM_API_SECRET to .env first.");
  const [x, y] = [`check_${Date.now()}_x`, `check_${Date.now()}_y`];
  const server = new StreamChat(key, secret);
  const browser = new StreamChat(key);
  try {
    await ensureChannelType();
    await server.upsertUsers([{ id: x }, { id: y }]);
    const id = channelId(x, y);
    const channel = server.channel(CHANNEL_TYPE, id, { members: [x, y], created_by_id: x });
    await channel.create();
    await channel.sendMessage({ text: "hello", user_id: x });
    await browser.connectUser({ id: x }, server.createToken(x));
    const [mine] = await browser.queryChannels({ type: CHANNEL_TYPE, members: { $in: [x] } });
    assert.equal(mine?.state.messages.at(-1)?.text, "hello", "members can read");
    await mine!.markRead();
    await assert.rejects(mine!.sendMessage({ text: "around the limit" }), "a browser token must not be able to send");
    console.log("Stream keys work, members can read, and only our server can send.");
  } finally {
    await browser.disconnectUser();
    await server.deleteUsers([x, y], { user: "hard", messages: "hard", conversations: "hard" });
  }
}

(process.argv.includes("--live") ? live() : upgrade().then(rules).then(() => console.log("check-match-chat ok"))).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
