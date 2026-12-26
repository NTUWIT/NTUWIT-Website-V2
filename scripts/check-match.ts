// Beyond Binary matching: the block list, the trust boundary, and what the matcher says. No database or model needed.
import assert from "node:assert/strict";

import { BLOCKS, describe, optionsFor, searchBlocks, toWord, type Query } from "@/lib/beyond-binary/match/catalog";
import { mentionPattern, resultReply, toMatch, WEIGHTS } from "@/lib/beyond-binary/match/explain";
import { CONSENT_VERSION, EMPTY_PROFILE, findInput, personalDetail, profileInput, saveInput } from "@/lib/beyond-binary/match/schema";

const base = { ...EMPTY_PROFILE, name: "Ada", tagline: "Likes maths", roles: ["developer"], skills: ["python"] };
const q = (o: Partial<Query>): Query => ({ roles: [], skills: [], traits: [], track: null, ...o });

// Blocks
for (const list of Object.values(BLOCKS)) assert.equal(new Set(list.map((b) => b.id)).size, list.length, "ids are unique");
assert.equal(searchBlocks("fig")[0]?.id, "figma");
assert.equal(searchBlocks("js")[0]?.id, "javascript");
assert.equal(searchBlocks("c++")[0]?.id, "cpp");
assert.deepEqual(searchBlocks("zzz"), []);
assert.equal(
  describe(q({ roles: ["designer"], skills: ["figma", "ux-research"], traits: ["keen-to-learn"], track: "ideathon" })),
  "a designer who knows Figma and UX research and is keen to learn, for the Ideathon",
);
assert.equal(describe(q({ traits: ["night-owl"] })), "someone who is a night owl");

// Any word is allowed
assert.equal(toWord("skill", " Machine  Learning "), "machine-learning");
assert.equal(toWord("skill", "Redis"), "Redis");
assert.equal(toWord("role", "Designer"), "designer");
assert.deepEqual(optionsFor("Redis", "skill")[0], { kind: "skill", id: "Redis" });
assert.equal(optionsFor("pyth", "skill")[0]?.id, "python", "Enter finishes a block someone has started typing");
assert.deepEqual(optionsFor("go", "skill")[0], { kind: "skill", id: "go" }, "but never swaps a short word for another");
assert.equal(optionsFor("aws", "skill")[0]?.id, "aws");
assert.equal(optionsFor("aws", "skill")[1]?.id, "cloud");
assert.equal(describe(q({ roles: ["lawyer"], skills: ["Redis"] })), "a lawyer who knows Redis");
assert.ok(new RegExp(mentionPattern("skill", ["C++20"])!).test("i write c++20 daily"));
assert.ok(!new RegExp(mentionPattern("skill", ["go"])!).test("i go. well, google it".replace("go.", "gone")));
assert.equal(mentionPattern("skill", ["python"]), null);

// Profiles
assert.ok(profileInput.safeParse({ ...base, links: ["https://github.com/ada"] }).success);
for (const bad of ["javascript:alert(1)", "http://example.com", "mailto:a@b.co"])
  assert.ok(!profileInput.safeParse({ ...base, links: [bad] }).success, bad);
assert.ok(!profileInput.safeParse({ ...base, name: "   " }).success);
for (const missing of [{ tagline: " " }, { roles: [] }, { skills: [] }, { skills: ["  "] }])
  assert.ok(!profileInput.safeParse({ ...base, ...missing }).success, JSON.stringify(missing));
assert.deepEqual(profileInput.parse({ ...base, skills: ["Redis", "redis", "FIGMA", "figma"] }).skills, ["Redis", "figma"], "any word is welcome, once");
assert.ok(!profileInput.safeParse({ ...base, skills: ["ada@ntu.edu.sg"] }).success);
assert.equal(profileInput.parse({ ...base, name: "Ada\u202Eevil\u200B" }).name, "Adaevil");
assert.equal(profileInput.parse({ ...base, about: "line\nbreak\u0007" }).about, "line\nbreak");
assert.equal(profileInput.parse({ ...base, tagline: "x".repeat(120) }).tagline.length, 80);
assert.equal(EMPTY_PROFILE.listed, false, "nobody is visible until they choose to be");
assert.ok(saveInput.safeParse({ profile: base, consent: CONSENT_VERSION }).success);
assert.ok(!saveInput.safeParse({ profile: base }).success, "no saving without consent");
assert.ok(!saveInput.safeParse({ profile: base, consent: "2020-01-01" }).success);

// Personal details
for (const s of ["ada@e.ntu.edu.sg", "call 9123 4567", "+44 20 7946 0958", "s1234567d", "U2412345A", "Blk 12", "#05-123"])
  assert.ok(personalDetail(s), s);
for (const s of ["Year 3 at NTU", "won 3 hackathons in 2025 and 2026", "Beyond Binary 2027, 9 to 13 February", "I know C++ and 3D", "SGD 18,000"])
  assert.equal(personalDetail(s), null, s);

// Requests
assert.ok(!findInput.safeParse({ query: q({}), seen: [] }).success, "an empty request is refused");
assert.ok(findInput.safeParse({ query: q({ skills: ["figma"] }), seen: [] }).success);
assert.ok(!findInput.safeParse({ query: q({ track: "nope" }), seen: [] }).success);

// Explanations
assert.ok(Math.abs(Object.values(WEIGHTS).reduce<number>((a, b) => a + b, 0) - 1) < 1e-9);
const person = { ...base, name: "Mei", about: "Lately I design for Redis fans.", roles: ["designer"], skills: ["figma", "python"], userId: "u2", imageUrl: null };
const request = q({ roles: ["designer"], skills: ["figma", "branding", "redis"] });
const m = toMatch({ person, request: 0.6, tags: 0.5, pool: 1 }, request, base);
assert.deepEqual(m.hits, { roles: ["designer"], skills: ["figma", "redis"], traits: [] });
assert.deepEqual(m.reasons, ["Is a designer", "Knows Figma and redis", "You both know Python"]);
const near = toMatch({ person, request: 0.4, tags: 0, pool: 1 }, q({ skills: ["Django"] }), { ...base, skills: ["sql"] });
assert.deepEqual(near.reasons, ["Knows Python, which is close to Django"]);
assert.equal(resultReply(request, [m], 40, 0).reply, "Here is someone who fits.");
assert.equal(resultReply(request, [m], 1, 0).more, false);
assert.match(resultReply(request, [], 0, 0).reply, /Nobody is here yet/);

console.log("check-match ok");
