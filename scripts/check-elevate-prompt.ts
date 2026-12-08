/**
 * Prompt pills: assembly order, node overrides, URL limits, and that no
 * prompt carries an answer key, hidden test, name, email or other learners' data.
 */
import assert from "node:assert/strict";

import { CLASSES } from "@/lib/elevate/classes";
import { publicItem } from "@/lib/elevate/mark";
import type { Item } from "@/lib/elevate/pack-schema";
import { assemble, deepLinks, PILLS, pillsFor, toHtml, URL_LIMIT } from "@/lib/elevate/prompts";

// Distinctive key material that must never reach a prompt.
const KEYS = ["ZEBRA-ANSWER", "ZEBRA-ACCEPT", "ZEBRA-EXPLAIN", "ZEBRA-HIDDEN-TEST"];
const PRIVATE = ["Ada Lovelace", "ada@example.com", "Grace Hopper", "grace@example.com"];
const base = { outcomeId: "o", difficulty: 1, explanation: "ZEBRA-EXPLAIN because." } as const;
const items = [
  { ...base, id: "mcq", type: "mcq", prompt: "Who starts it?", options: [{ id: "a", text: "Browser" }, { id: "ZEBRA-ANSWER", text: "Server" }], answer: "ZEBRA-ANSWER" },
  { ...base, id: "fill", type: "fill", prompt: "The reply is a ____.", accept: ["ZEBRA-ACCEPT"] },
  { ...base, id: "code", type: "code", prompt: "Sum two numbers.", problem: "sum-two" },
] as Item[];

// What the page renders: the public item (keys stripped) as visible text.
const visible = (i: Item) => {
  const p = publicItem(i) as Record<string, unknown>;
  const opts = (p.options as { text: string }[] | undefined)?.map((o) => `- ${o.text}`).join("\n") ?? "";
  return `${p.prompt}\n${opts}`;
};
const learner = { className: CLASSES.scribe.name, when: CLASSES.scribe.when };
const ctx = { learner, course: "E-commerce", node: "Requests", objective: "Every page starts with a request.", material: "A browser sends a request." };

for (const pill of pillsFor([], { attempted: true })) {
  for (const i of items) {
    const text = assemble({ pill, ...ctx, item: visible(i), attempt: i.type === "fill" ? "reply" : undefined });
    for (const k of [...KEYS, ...PRIVATE]) assert.ok(!text.includes(k), `${pill.id}/${i.id} leaks ${k}`);
  }
}
// The option ids are not shown, but the option text is: an MCQ key is an id, never text.
assert.ok(!JSON.stringify(items.map(publicItem)).match(/ZEBRA-(ACCEPT|EXPLAIN)|"answer"/), "public items carry keys");

// Order: who → what → material → item/attempt → ask → how to respond.
const full = assemble({ pill: PILLS[2], ...ctx, item: "Who starts it?", attempt: "- Server" });
const heads = ["## Who is asking", "## What I am studying", "## The material", "## The question and my attempt", "## What I want", "## How to respond"];
const at = heads.map((h) => full.indexOf(h));
assert.ok(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]!)), `sections out of order: ${at}`);
assert.match(full, /Scribe/);
assert.match(full, /Do not give me the solution/);

// "Why was my answer wrong?" needs an attempt.
assert.ok(!pillsFor().some((p) => p.id === "wrong"));
assert.ok(pillsFor([], { attempted: true }).some((p) => p.id === "wrong"));

// Node override: promptHooks adds to connect, or adds a new pill.
const hooked = pillsFor([{ pill: "connect", extra: "Your shop needs a product page." }, { pill: "Compare frameworks", extra: "Compare React and Vue." }]);
const connect = hooked.find((p) => p.id === "connect")!;
assert.match(assemble({ pill: connect, ...ctx }), /Your shop needs a product page\./);
assert.ok(hooked.some((p) => p.label === "Compare frameworks"));
assert.equal(PILLS.find((p) => p.id === "connect")!.ask.includes("shop"), false, "hooks do not mutate the globals");

// Deep links only for prompts that fit a URL.
assert.ok(deepLinks("short")?.chatgpt.startsWith("https://chatgpt.com/?q="));
assert.ok(deepLinks("short")?.claude.startsWith("claude://claude.ai/new?q="));
assert.equal(deepLinks("x".repeat(URL_LIMIT + 1)), null);

// HTML flavour escapes the learner's code.
assert.ok(toHtml("## A\n<script>x</script>").includes("&lt;script&gt;") && !toHtml("<b>").includes("<b>"));

console.log("check-elevate-prompt: no keys, hidden tests or private data; order, overrides and links passed");
