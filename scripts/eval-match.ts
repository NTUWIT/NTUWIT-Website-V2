// yarn eval:match
// Runs the real matching code (same SQL, same model) over a hundred invented participants in a throwaway
// Postgres inside this process, and measures how often it finds the right people. Touches nothing outside.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

import { WEIGHTS } from "@/lib/beyond-binary/match/explain";
import { rank, saveProfile, setDatabase, type Ranking } from "@/lib/match";
import { CASES, OWN_WORDS, type Case } from "./match-eval/queries";
import { PEOPLE, type Person } from "./match-eval/people";

const pg = new PGlite({ extensions: { vector } });
setDatabase(async (text, params) => (await pg.query<Record<string, unknown>>(text, params)).rows);

const byName = new Map(PEOPLE.map((p) => [p.name, p]));
const id = (name: string) => {
  const p = byName.get(name);
  assert.ok(p, `no participant called ${name}`);
  return p.userId;
};
for (const c of [...CASES, ...OWN_WORDS]) assert.ok(!c.right.includes(c.as), `${c.as} cannot be their own match`);

const load = async (people: Person[]) => {
  for (const { userId, ...p } of people) await saveProfile(userId, null, p);
};

const only = (k: keyof typeof WEIGHTS): Ranking["weights"] => ({ request: 0, tags: 0, [k]: 1 });
const WAYS: Record<string, Partial<Ranking>> = {
  "The matcher": {},
  "Blocks only": { weights: only("tags") },
  "Meaning only": { weights: only("request"), exactFirst: false },
  "Without blocks first": { exactFirst: false },
};

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

async function measure(how: Partial<Ranking>, cases: Case[] = CASES) {
  const rows = [];
  for (const c of cases) {
    const top = await rank(id(c.as), c.query, [], { ...how, limit: 9 });
    const got = top.map((s) => s.person.userId);
    const right = new Set(c.right.map(id));
    const hits = (k: number) => got.slice(0, k).filter((x) => right.has(x)).length;
    const firstHit = got.findIndex((x) => right.has(x));
    rows.push({
      c,
      names: top.map((s) => s.person.name),
      recall: (k: number) => hits(k) / right.size,
      // Three cards cannot hold eight people, so this is the share of what three cards could have shown.
      best3: hits(3) / Math.min(3, right.size),
      first: firstHit === 0 ? 1 : 0,
      mrr: firstHit < 0 ? 0 : 1 / (firstHit + 1),
    });
  }
  return rows;
}

type Row = Awaited<ReturnType<typeof measure>>[number];
const pct = (n: number) => `${Math.round(n * 100)}%`;
const summary = (rows: Row[]) => ({
  "Right person first": pct(mean(rows.map((r) => r.first))),
  "Top 3 filled": pct(mean(rows.map((r) => r.best3))),
  "Recall@3": pct(mean(rows.map((r) => r.recall(3)))),
  "Recall@6": pct(mean(rows.map((r) => r.recall(6)))),
  "Recall@9": pct(mean(rows.map((r) => r.recall(9)))),
  MRR: mean(rows.map((r) => r.mrr)).toFixed(2),
});
/** What picking at random from the people in the right track would score, worked out exactly. */
function chance() {
  const at = (k: number) =>
    mean(CASES.map((c) => k / PEOPLE.filter((p) => p.name !== c.as && (!c.query.track || !p.track || p.track === c.query.track)).length));
  return { "Recall@3": pct(at(3)), "Recall@6": pct(at(6)), "Recall@9": pct(at(9)) };
}

async function main() {
  const t0 = performance.now();
  await load(PEOPLE);
  const saved = (performance.now() - t0) / PEOPLE.length;

  const complete: Record<string, object> = {};
  let ours: Row[] = [];
  for (const [name, how] of Object.entries(WAYS)) {
    const rows = await measure(how);
    if (name === "The matcher") ours = rows;
    complete[name] = summary(rows);
  }
  complete["Picking at random"] = chance();

  const own: Record<string, object> = {};
  let ownRows: Row[] = [];
  for (const [name, how] of Object.entries(WAYS)) {
    const rows = await measure(how, OWN_WORDS);
    if (name === "The matcher") ownRows = rows;
    own[name] = summary(rows);
  }

  const times: number[] = [];
  for (let n = 0; n < 5; n++)
    for (const c of CASES) {
      const t = performance.now();
      await rank(id(c.as), c.query);
      times.push(performance.now() - t);
    }
  times.sort((a, b) => a - b);

  // People forget things. Every fourth skill disappears from the profiles, while what they wrote stays.
  let n = 0;
  await load(PEOPLE.map((p) => ({ ...p, skills: p.skills.filter(() => n++ % 4 !== 3) })));
  const patchy: Record<string, object> = {};
  for (const [name, how] of Object.entries(WAYS)) patchy[name] = summary(await measure(how));

  console.log(`\n${PEOPLE.length} participants, ${CASES.length} requests\n`);
  console.log("Profiles filled in fully");
  console.table(complete);
  console.log("Words that are not blocks, such as Redis or Blender");
  console.table(own);
  for (const r of ownRows) console.log(`  ${[...r.c.query.roles, ...r.c.query.skills].join(", ")}: ${r.names.slice(0, 3).map((x) => (r.c.right.includes(x) ? x : `[${x}]`)).join(", ")}`);
  console.log("Profiles with a quarter of their skills left out");
  console.table(patchy);
  console.log(`Search: ${times[Math.floor(times.length / 2)]!.toFixed(0)} ms typical, ${times[Math.floor(times.length * 0.95)]!.toFixed(0)} ms at the slow end. Saving a profile: ${saved.toFixed(0)} ms.\n`);
  console.log("Requests where the three cards missed someone they had room for");
  for (const r of ours.filter((x) => x.best3 < 1)) {
    const right = new Set(r.c.right);
    console.log(`  ${r.c.as} asked for ${[...r.c.query.roles, ...r.c.query.skills, ...r.c.query.traits].join(", ")}: ${r.names.slice(0, 3).map((x) => (right.has(x) ? x : `[${x}]`)).join(", ")}. Right: ${r.c.right.join(", ")}`);
  }
  if (process.argv[2])
    writeFileSync(process.argv[2], JSON.stringify({ complete, patchy, cases: ours.map((r) => ({ as: r.c.as, query: r.c.query, right: r.c.right, shown: r.names, best3: r.best3, recall9: r.recall(9) })) }, null, 1));

  // A floor, so a later change that makes matching worse fails here.
  assert.ok(mean(ours.map((r) => r.first)) >= 0.85, "the right person should usually come first");
  assert.ok(mean(ours.map((r) => r.best3)) >= 0.8, "the three cards should mostly be the right people");
  await pg.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
