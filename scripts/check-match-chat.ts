// The rules around messages: the daily allowance, blocks, hidden profiles, and what is deleted. Part of
// `yarn test`, with a throwaway Postgres and a stand-in for Stream.
// `yarn check:chat` (--live) checks your real Stream keys instead, and proves that a browser token cannot send.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { StreamChat } from "stream-chat";

import { EMPTY_PROFILE, MESSAGES_PER_DAY, MESSAGE_MAX, messageInput } from "@/lib/beyond-binary/match/schema";
import { browse, deleteExpired, deleteProfile, findPeople, getPerson, getProfile, isBanned, saveProfile, setDatabase, streamServer } from "@/lib/match";
import { CHANNEL_TYPE, channelId, chatPeople, ensureChannelType, messagesLeft, sendMessage, setBlock } from "@/lib/match-chat";
import { banUser, closeReport, fileReport, getReport, listAudit, listMembers, listReports, openReports, record, unbanUser } from "@/lib/match-reports";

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
  assert.deepEqual((await chatPeople("ben")).blocked, [], "the other person is not told");
  assert.deepEqual((await chatPeople("ben")).people, []);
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
  assert.equal(revoked, 1, "open chats are cut");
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

  for (const id of [...all, "hid"]) await deleteProfile(id);
  await deleteProfile("ana");
  await deleteProfile("ben");
  assert.equal((await pg.query("SELECT 1 FROM bb_match_pairs WHERE cardinality(blocked_by) > 0 OR started_at IS NOT NULL")).rows.length, 0);

  // When matching closes, every profile goes in one run, and only a report still open stays behind
  await Promise.all([add("ana"), add("ben"), add("dan")]);
  await sendMessage("ana", "ben", "hi");
  await setBlock("dan", "ana", true);
  await banUser("ben", "boss", "test");
  const opened = await openReports();
  const realNow = Date.now;
  Date.now = () => Date.parse("2027-04-01T00:00:00+08:00");
  assert.equal(await deleteExpired(), 3);
  Date.now = realNow;
  for (const t of ["bb_match_profiles", "bb_match_pairs", "bb_match_bans", "bb_match_audit"])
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

(process.argv.includes("--live") ? live() : rules().then(() => console.log("check-match-chat ok"))).then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
