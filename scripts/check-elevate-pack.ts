/**
 * yarn check:elevate                    self-test against the fixtures below
 * yarn check:elevate content/elevate/x  validate x/pack.json (+ outline.json, second-pass.json if present)
 *   --check   print the check items with keys stripped, for a fresh chat to answer (second pass)
 *   --online  also run the oEmbed check on every video resource
 */
import assert from "node:assert/strict";
import { readCourse } from "@/lib/elevate/assemble";
import { checkPack } from "@/lib/elevate/check-pack";
import { CLASS_IDS } from "@/lib/elevate/classes";
import { publicNode } from "@/lib/elevate/loader";
import { mark, publicItem } from "@/lib/elevate/mark";
import { pack as packSchema, type Item } from "@/lib/elevate/pack-schema";
import { srcdoc } from "@/lib/elevate/sandbox";
import { evaluate } from "@/lib/elevate/widgets/boolean";
import { checkWidget, WIDGETS } from "@/lib/elevate/widgets/registry";
import { traverse } from "@/components/elevate/widgets/Structures";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--"));

if (dir) void cli(dir);
else selfTest();

async function cli(dir: string) {
  const files = readCourse(dir);
  const { pack, errors, flags } = checkPack(files.pack, { outline: files.outline, secondPass: files.secondPass });

  if (args.includes("--check") && pack) {
    const items = pack.nodes.flatMap((n) => n.check.filter((i) => i.type !== "code").map((i) => ({ node: n.id, ...publicItem(i) })));
    console.log(JSON.stringify({ instructions: "Answer every item. Reply as {\"answers\": {\"<item id>\": <answer>}}.", items }, null, 2));
    process.exit(0);
  }
  if (args.includes("--online") && pack) {
    const { oembed } = await import("@/lib/elevate/video/oembed");
    for (const r of pack.resources.filter((x) => x.kind === "video")) {
      const o = await oembed(r.url);
      if (!o) errors.push(`Resources: video "${r.id}" could not be embedded (${r.url}). Link to it instead, or pick another video.`);
    }
  }
  for (const e of errors) console.log(`✗ ${e}`);
  for (const f of flags) console.log(`? ${f}`);
  console.log(errors.length ? `\n${errors.length} problem(s). Fix them, then run again.` : `\n✓ ${pack?.slug} v${pack?.version} passes (${flags.length} flag(s) to review).`);
  process.exit(errors.length ? 1 : 0);
}

/* ---------- Self-test ---------- */

function selfTest() {

const terms = ["request", "response"];
const rendition = (c: string) => [{ type: "prose", md: `The ${c} view: a request goes out and a response comes back.` }];
const items = [
  { id: "i-mcq", type: "mcq", outcomeId: "o-http", difficulty: 1, misconception: "server-pushes", prompt: "Who starts an HTTP exchange?", options: [{ id: "a", text: "The browser" }, { id: "b", text: "The server" }], answer: "a", explanation: "The browser sends the request first." },
  { id: "i-fill", type: "fill", outcomeId: "o-http", difficulty: 1, prompt: "The server replies with a ____.", accept: ["response"], explanation: "It sends a response." },
  { id: "i-order", type: "order", outcomeId: "o-http", difficulty: 2, prompt: "Put the steps in order.", items: ["send request", "server works", "send response"], answer: ["send request", "server works", "send response"], explanation: "Request, work, response." },
  { id: "i-spot", type: "spot", outcomeId: "o-http", difficulty: 2, prompt: "Which line has the bug?", lines: [{ id: "l1", code: "fetch(url)" }, { id: "l2", code: "res.jsonn()" }], answer: "l2", explanation: "jsonn is a typo." },
];
const node = (id: string, prerequisites: string[] = []) => ({
  id, title: "Requests", outcomeIds: ["o-http"], prerequisites, estMinutes: 10,
  why: "Every page you load starts here.",
  core: { explanation: "A browser sends a request. A server sends a response.", keyTerms: terms.map((term) => ({ term, definition: `A ${term}.` })), misconception: "Servers do not push pages unasked." },
  renditions: Object.fromEntries(CLASS_IDS.map((c) => [c, rendition(c)])),
  sayItBack: "Explain a request to a friend.",
  check: items.map((i) => ({ ...i, id: `${id}-${i.id}` })),
  useIt: "Your shop's product page is a response.",
});
const good = () => ({
  schemaVersion: 1, slug: "fixture", title: "Fixture", summary: "A tiny pack.", audience: "Beginners", version: 1, status: "review",
  outcomes: [{ id: "o-http", text: "Explain a request and response." }],
  resources: [{ id: "r-vid", kind: "video", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "HTTP", provider: "YouTube", durationSec: 600, licenceNote: "Embed only" }],
  units: [{ id: "u-1", title: "Basics", nodeIds: ["n-a", "n-b"] }],
  nodes: [node("n-a"), node("n-b", ["n-a"])],
  capstone: { title: "Shop", brief: "Build a shop.", milestones: [{ id: "m-1", title: "Home page" }] },
});
type Fixture = ReturnType<typeof good> & Record<string, unknown>;
const broken = (expect: RegExp, edit: (p: Fixture) => void, extra?: Parameters<typeof checkPack>[1]) => {
  const p = good() as Fixture;
  edit(p);
  const r = checkPack(p, extra);
  const all = [...r.errors, ...r.flags];
  assert.ok(all.some((e) => expect.test(e)), `expected ${expect}, got:\n${all.join("\n") || "(nothing)"}`);
};
const n0 = (p: Fixture) => p.nodes[0]!;
const it = (p: Fixture, k: number) => n0(p).check[k] as Record<string, unknown>;

const ok = checkPack(good());
assert.deepEqual(ok.errors, [], ok.errors.join("\n"));

broken(/Schema: .*estMinutes/, (p) => { (n0(p) as { estMinutes: number }).estMinutes = 40; });
broken(/Graph: .*circle/, (p) => { n0(p).prerequisites = ["n-b"]; });
broken(/Graph: node "n-c" is not in any unit/, (p) => { p.nodes.push(node("n-c")); });
broken(/Graph: .*"ghost", which does not exist/, (p) => { p.units[0]!.nodeIds.push("ghost"); });
broken(/Coverage: outcome "o-css" is never tested/, (p) => { p.outcomes.push({ id: "o-css", text: "CSS" }); });
broken(/Coverage: .*no check item aimed at its misconception/, (p) => { delete it(p, 0).misconception; });
broken(/Parity: .*watcher rendition never mentions .*"response"/, (p) => { (n0(p).renditions as Record<string, unknown>).watcher = [{ type: "prose", md: "Only a request." }]; });
broken(/Items: .*answer "z" is not one of the options/, (p) => { it(p, 0).answer = "z"; });
broken(/Items: .*does not use exactly the given lines/, (p) => { it(p, 2).answer = ["send request", "send request", "send response"]; });
broken(/Items: .*"l9" is not one of the line ids/, (p) => { it(p, 3).answer = "l9"; });
broken(/Items: .*accepted answer "reply" appears in the question/, (p) => { it(p, 1).accept = ["reply"]; it(p, 1).prompt = "The server sends a reply."; });
broken(/Resources: .*"r-gone", which is not in the resource table/, (p) => { (n0(p).renditions as Record<string, unknown[]>).visualiser!.push({ type: "video", resource: "r-gone" }); });
broken(/Resources: .*contains a web address/, (p) => { n0(p).why = "See https://example.com"; });
broken(/Widgets: .*not in the widget registry/, (p) => { (n0(p).renditions as Record<string, unknown[]>).tinkerer!.push({ type: "interactive", widget: "nope", params: {}, prompt: "Try it." }); });
broken(/Widgets: .*parameters are wrong/, (p) => { (n0(p).renditions as Record<string, unknown[]>).tinkerer!.push({ type: "interactive", widget: "box-model", params: { content: [5] }, prompt: "Try it." }); });
broken(/Length: .*core explanation is \d+ words/, (p) => { n0(p).core.explanation = "word ".repeat(200); });
broken(/Length: .*about \d+ minutes/, (p) => { (n0(p).renditions as Record<string, unknown[]>).scribe!.push({ type: "prose", md: "request response ".repeat(1500) }); });
broken(/Voice: .*calls something easy/, (p) => { n0(p).useIt = "This is easy."; });
broken(/Voice: .*congratulates/, (p) => { n0(p).sayItBack = "Great job! Now explain it."; });
broken(/Outline: node "n-b" is not in the approved outline/, () => {}, { outline: { slug: "fixture", units: [{ id: "u-1", title: "Basics", nodes: [{ id: "n-a", title: "A", prerequisites: [], estMinutes: 10 }] }] } });
broken(/Second pass: item "n-a-i-mcq".*marks wrong/, () => {}, { secondPass: { answers: { "n-a-i-mcq": "b" } } });

// "Simple Storage Service" is a product name, not a judgement.
const s3 = good();
s3.nodes[0]!.useIt = "Images go to Amazon S3 (Simple Storage Service).";
assert.deepEqual(checkPack(s3).errors, []);

// Keys never leave the server: the public node has no answer, accept list or explanation.
const leaked = JSON.stringify(packSchema.parse(good()).nodes.map((n) => publicNode(n).check));
assert.ok(!/"answer"|"accept"|"explanation"|"interchangeable"|"misconception"/.test(leaked), "public node leaks a key");

// Marking.
const base = { outcomeId: "x", difficulty: 1, prompt: "p", explanation: "e" };
const order = { ...base, id: "o", type: "order", items: ["a", "b", "c"], answer: ["a", "b", "c"], interchangeable: [["b", "c"]] } as Item;
assert.ok(mark(order, ["a", "c", "b"]), "interchangeable swap is correct");
assert.ok(!mark(order, ["b", "a", "c"]) && !mark(order, ["a", "a", "b"]));
assert.notDeepEqual((publicItem(order) as { items: string[] }).items, ["a", "b", "c"], "order items are shown scrambled");
const fill = { ...base, id: "f", type: "fill", accept: ["Response"] } as Item;
assert.ok(mark(fill, "  response. ") && !mark(fill, "request") && !mark(fill, 42));
const multi = { ...base, id: "m", type: "multi", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], answer: ["a", "b"] } as Item;
assert.ok(mark(multi, ["b", "a"]) && !mark(multi, ["a"]));
const spot = { ...base, id: "s", type: "spot", lines: [{ id: "l1", code: "a" }, { id: "l2", code: "b" }], answer: "l2" } as Item;
assert.ok(mark(spot, "l2") && !mark(spot, "l1") && !mark(spot, ["l2"]));
assert.equal(mark({ ...base, id: "c", type: "code", problem: "two-sum" } as Item, "anything"), false, "code items are marked only by the judge");

// Widgets and sandbox.
assert.equal(evaluate("A & !B | C", { A: true, B: false, C: false }), true);
assert.equal(evaluate("!(A | B)", { A: false, B: true }), false);
assert.throws(() => evaluate("A & D", { A: true }));
const doc = srcdoc([
  { name: "index.html", code: '<html><head><link rel="stylesheet" href="styles.css"></head><body><script src="app.js"></script></body></html>' },
  { name: "styles.css", code: "h1{color:red}" },
  { name: "app.js", code: 'console.log("</script>")' },
]);
assert.ok(doc.includes("<style>h1{color:red}</style>") && !doc.includes('href="styles.css"') && doc.includes("<\\/script"));

// Every widget is built, and each accepts a sensible example and rejects a broken one.
assert.ok(Object.values(WIDGETS).every((w) => w.built), "an unbuilt widget remains");
const examples: [string, object, object][] = [
  ["array-stepper", { values: [3, 1, 4], op: "max", trace: { lang: "python", code: "print(max([3,1,4]))" } }, { values: [3], op: "max" }],
  ["pointer-walk", { values: [1, 2, 4, 7], target: 9 }, { values: [4, 1], target: 5 }],
  ["stack-queue", { kind: "queue", push: ["a", "b"] }, { kind: "heap", push: ["a"] }],
  ["tree-builder", { values: [5, 3, 8] }, { values: [5, 5] }],
  ["graph-traverse", { nodes: ["A", "B", "C"], edges: [["A", "B"], ["B", "C"]], start: "A", mode: "bfs" }, { nodes: ["A", "B"], edges: [["A", "Z"]], start: "A", mode: "bfs" }],
  ["request-lifecycle", { method: "GET", path: "/products", status: 404 }, { method: "GET", path: "products", status: 418 }],
  ["git-graph", { branch: "feature" }, { branch: "Bad Name" }],
  ["state-machine", { states: ["off", "on"], start: "off", transitions: [{ from: "off", event: "press", to: "on" }] }, { states: ["off", "on"], start: "dim", transitions: [{ from: "off", event: "press", to: "on" }] }],
  ["slider-plot", { fn: "power", label: "a", min: 0, max: 3, value: 1, xMax: 10 }, { fn: "power", label: "a", min: 3, max: 0, value: 1, xMax: 10 }],
];
for (const [w, good, bad] of examples) {
  assert.equal(checkWidget(w, good), null, `${w} rejects a good example`);
  assert.ok(checkWidget(w, bad), `${w} accepts a broken example`);
}
const g = { nodes: ["A", "B", "C", "D"], edges: [["A", "B"], ["A", "C"], ["B", "D"]] as [string, string][], start: "A" };
assert.deepEqual(traverse({ ...g, mode: "bfs" }).map((s) => s.visit), ["A", "B", "C", "D"]);
assert.deepEqual(traverse({ ...g, mode: "dfs" }).map((s) => s.visit), ["A", "B", "D", "C"]);

console.log("check-elevate-pack: ok");
}
