/**
 * Bank v1 must stay a balanced incomplete block design used twice: every class
 * in 8 of 14 scenarios, every pair together in 4. Fails loudly if an edit
 * unbalances it.
 */
import assert from "node:assert/strict";

import { CLASS_IDS, type ClassId } from "@/lib/elevate/classes";
import { BANK, publicBank } from "@/lib/elevate/quiz/bank";
import { resolve, score, type Answers } from "@/lib/elevate/quiz/score";

const scenarios = BANK.filter((q) => q.kind === "scenario");
assert.equal(scenarios.length, 14, "14 scenario questions");

// Unique ids across questions and options.
const ids = BANK.flatMap((q) => [q.id, ...q.options.map((o) => o.id)]);
assert.equal(new Set(ids).size, ids.length, "question and option ids are unique");

for (const c of CLASS_IDS) {
  const n = scenarios.filter((q) => q.options.some((o) => o.value === c)).length;
  assert.equal(n, 8, `${c} appears in ${n} questions, expected 8`);
}
for (const [i, a] of CLASS_IDS.entries()) {
  for (const b of CLASS_IDS.slice(i + 1)) {
    const n = scenarios.filter((q) => q.options.some((o) => o.value === a) && q.options.some((o) => o.value === b)).length;
    assert.equal(n, 4, `${a} + ${b} appear together ${n} times, expected 4`);
  }
}
for (const q of scenarios) {
  assert.equal(new Set(q.options.map((o) => o.value)).size, 4, `${q.id} offers four different classes`);
}

// Wording: no option can read as the obviously right or wrong answer.
const LOADED = /\b(properly|correctly|exactly|just|simply|obviously|best|right way|always|never|lazy|give up)\b/i;
for (const q of scenarios) {
  for (const o of q.options) assert.ok(!LOADED.test(o.text), `${o.id} uses loaded wording: "${o.text}"`);
  const lens = q.options.map((o) => o.text.length);
  assert.ok(Math.max(...lens) <= 2.2 * Math.min(...lens), `${q.id} options differ too much in length (${lens.join(", ")})`);
}

// The client copy carries no class tags.
assert.ok(!JSON.stringify(publicBank()).match(new RegExp(`"(${CLASS_IDS.join("|")})"`)), "publicBank leaks a class tag");

// Answers by class choice, so a test reads as "pick builder on q1".
const pickAll = (choose: (q: (typeof scenarios)[number]) => ClassId): Answers =>
  Object.fromEntries(scenarios.map((q) => [q.id, q.options.find((o) => o.value === choose(q))!.id]));

// Shuffle-invariance: scoring reads option ids, not positions.
const a = pickAll((q) => q.options[0]!.value);
const shuffled = Object.fromEntries(Object.entries(a).reverse());
assert.deepEqual(score(a).scores, score(shuffled).scores, "order does not change scores");

// Clear result: builder wherever offered (8), else the first option.
const builder = score(pickAll((q) => (q.options.some((o) => o.value === "builder") ? "builder" : q.options[0]!.value)));
assert.equal(builder.scores.builder, 8);
assert.equal(builder.hatstall, false);
assert.deepEqual(builder.contenders, ["builder"]);

// Near tie (5 vs 4) is a hatstall, and the learner's pick wins.
const near: Answers = {};
let b = 0, t = 0;
for (const q of scenarios) {
  const has = (c: ClassId) => q.options.some((o) => o.value === c);
  const other = q.options.find((o) => o.value !== "builder" && o.value !== "tinkerer")!;
  let pick = other;
  if (has("builder") && b < 5) { pick = q.options.find((o) => o.value === "builder")!; b++; }
  else if (has("tinkerer") && t < 4) { pick = q.options.find((o) => o.value === "tinkerer")!; t++; }
  near[q.id] = pick.id;
}
const ns = score(near);
assert.equal(ns.scores.builder, 5);
assert.equal(ns.scores.tinkerer, 4);
assert.ok(Math.max(...CLASS_IDS.filter((c) => c !== "builder" && c !== "tinkerer").map((c) => ns.scores[c])) <= 3, "fixture keeps others below");
assert.equal(ns.hatstall, true);
assert.deepEqual(ns.contenders, ["builder", "tinkerer"]);
assert.equal(resolve(ns, "tinkerer").primary, "tinkerer");
assert.equal(resolve(ns, "tinkerer").second, "builder");
assert.equal(resolve(ns, "scribe").primary, "builder", "a pick outside the contenders is ignored");

// Three-way tie: everyone at the top is shown.
const three = score({});
assert.equal(three.contenders.length, 7, "no answers: all seven tie");

// Random clicking is uniform in expectation: each class is 8 of 56 options.
const options = scenarios.flatMap((q) => q.options.map((o) => o.value));
for (const c of CLASS_IDS) assert.equal(options.filter((v) => v === c).length, 8);

// Modifiers and temperature.
const m = score({ m1: "m1-1", m2: "m2-1", m3: "m3-2", t0: "t0-1" });
assert.deepEqual(m.modifiers, { structure: "map", company: "lantern", pace: "stroll" });
assert.equal(resolve(m).guidance, "more");

console.log("check-elevate-quiz: bank v2 balanced, scoring and hatstall correct");
