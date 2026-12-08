/**
 * yarn elevate:prompt <slug>                  stage 1: the outline prompt
 * yarn elevate:prompt <slug> --course         course metadata (outcomes, resources, capstone, setup)
 * yarn elevate:prompt <slug> --node <id>      stage 2: one approved node
 * yarn elevate:prompt <slug> --check          second pass: items with keys stripped, for a fresh chat
 *
 * Prints a prompt to paste into your own Claude chat. Makes no network calls.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { readCourse } from "@/lib/elevate/assemble";
import { publicItem } from "@/lib/elevate/mark";
import { LAB_RULES, MASTER, widgetRegistry } from "@/lib/elevate/master-prompt";
import { generationSchema, outline as outlineSchema, pack as packSchema, fromGeneration } from "@/lib/elevate/pack-schema";

const [slug, ...rest] = process.argv.slice(2);
if (!slug) throw new Error("Usage: yarn elevate:prompt <slug> [--course | --node <id> | --check]");
const dir = join("content", "elevate", slug);
const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : null);
const braindump = read("braindump.md");
if (!braindump) throw new Error(`Write ${dir}/braindump.md first (copy content/elevate/COURSE-TEMPLATE.md).`);
const block = (tag: string, body: string) => `<${tag}>\n${body.trim()}\n</${tag}>`;
const schema = (stage: Parameters<typeof generationSchema>[0]) => block("schema", JSON.stringify(generationSchema(stage), null, 2));

let out: string;
if (rest.includes("--check")) {
  const parsed = packSchema.safeParse(fromGeneration(readCourse(dir).pack));
  if (!parsed.success) throw new Error("The pack does not validate yet. Run yarn check:elevate first.");
  const items = parsed.data.nodes.flatMap((n) => n.check.filter((i) => i.type !== "code").map((i) => ({ node: n.id, ...publicItem(i) })));
  out = [
    "Answer every item below on your own. For mcq and spot give the option or line id; for multi a list of ids; for order the lines in order; for match a list of [left, right] pairs; for fill and predict the text.",
    'Reply with JSON only: {"answers": {"<item id>": <answer>}}',
    block("items", JSON.stringify(items, null, 2)),
  ].join("\n\n");
} else if (rest.includes("--node")) {
  const id = rest[rest.indexOf("--node") + 1];
  const approved = read("outline.json");
  if (!id) throw new Error("Give a node id: --node <id>");
  if (!approved) throw new Error(`Approve the outline first: save it as ${dir}/outline.json.`);
  const o = outlineSchema.parse(JSON.parse(approved));
  const entry = o.units.flatMap((u) => u.nodes).find((n) => n.id === id);
  if (!entry) throw new Error(`"${id}" is not in the approved outline.json.`);
  const course = read("course.json");
  out = [
    MASTER,
    LAB_RULES,
    `Stage 2. Write node "${id}" only, as one JSON object matching the schema. Keep its id, title, prerequisites and estMinutes from the outline.`,
    block("node_from_outline", JSON.stringify(entry, null, 2)),
    block("approved_outline", approved),
    course ? block("course", course) : "",
    block("widget_registry", widgetRegistry()),
    schema("node"),
    block("brain_dump", braindump),
  ].filter(Boolean).join("\n\n");
} else if (rest.includes("--course")) {
  out = [
    MASTER,
    `Course metadata only: slug "${slug}", schemaVersion 1, version 1, status "draft", the outcomes, the resource table exactly as the instructor gave it, the capstone, and the "Set up your computer" setup (every tool with macOS, Windows and Linux steps and a check command). Leave review empty.`,
    LAB_RULES,
    schema("course"),
    block("brain_dump", braindump),
  ].join("\n\n");
} else {
  out = [MASTER, `Stage 1. Return only the outline for slug "${slug}".`, schema("outline"), block("brain_dump", braindump)].join("\n\n");
}
console.log(out);
