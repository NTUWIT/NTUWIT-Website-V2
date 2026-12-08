// Trust-boundary checks for Beyond Binary matching: model output parsing and profile validation.
import assert from "node:assert/strict";

import { matchReply, parseJsonObject, profileInput } from "@/lib/match";

const base = { name: "ada", headline: "", bio: "", building: "", lookingFor: "", skills: [], location: "", links: [], listed: true };

assert.deepEqual(parseJsonObject('<think>{"x":1}</think>```json\n{"reply":"hi","picks":[2]}\n```'), { reply: "hi", picks: [2] });
assert.equal(parseJsonObject("no json here"), null);
assert.deepEqual(matchReply.parse({ reply: "hi", picks: "garbage" }).picks, []);
assert.deepEqual(matchReply.parse({ reply: "hi", picks: ["1", 3] }).picks, [1, 3]);

assert.ok(profileInput.safeParse({ ...base, links: ["https://github.com/ada"] }).success);
assert.ok(!profileInput.safeParse({ ...base, links: ["javascript:alert(1)"] }).success);
assert.ok(!profileInput.safeParse({ ...base, links: ["http://example.com"] }).success);
assert.ok(!profileInput.safeParse({ ...base, name: "   " }).success);
assert.equal(profileInput.parse({ ...base, name: "ada‮evil​" }).name, "adaevil");
assert.equal(profileInput.parse({ ...base, bio: "line\nbreak\u0007" }).bio, "line\nbreak");
assert.equal(profileInput.parse({ ...base, headline: "x".repeat(200) }).headline.length, 120);

console.log("check-match ok");
