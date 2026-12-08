import { CLASS_IDS } from "@/lib/elevate/classes";
import { mark } from "@/lib/elevate/mark";
import { fromGeneration, labSections, outline as outlineSchema, pack as packSchema, type Block, type Item, type Pack } from "@/lib/elevate/pack-schema";
import { checkWidget } from "@/lib/elevate/widgets/registry";

/**
 * Every check a pack must pass before it can be published. Each message names
 * the node and field and reads without opening the code.
 *
 * errors: block publishing. flags: need a human look on the review screen.
 */
export type CheckResult = { pack: Pack | null; errors: string[]; flags: string[] };

const BANNED: [RegExp, string][] = [
  [/\b(easy|easily)\b/i, "calls something easy"],
  [/\b(?<!Amazon )simple\b(?! storage service)/i, "calls something simple"],
  [/\bsimply\b/i, "says 'simply'"],
  [/\bobvious(ly)?\b/i, "calls something obvious"],
  [/\btrivial(ly)?\b/i, "calls something trivial"],
  [/\bof course\b/i, "says 'of course'"],
  [/\b(congratulations|great job|well done|amazing work)\b/i, "congratulates by default"],
];
const URL_RE = /https?:\/\//i;
const WORDS_PER_MIN = 180;

/** Every string inside a value, with its path. */
function texts(v: unknown, path: string, out: [string, string][] = []): [string, string][] {
  if (typeof v === "string") out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => texts(x, `${path}[${i}]`, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) texts(x, path ? `${path}.${k}` : k, out);
  return out;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function minutes(blocks: Block[]): number {
  let m = 0;
  for (const b of blocks) {
    m += words(texts(b, "").map(([, t]) => t).join(" ")) / WORDS_PER_MIN;
    if (b.type === "video") m += ((b.end ?? b.start + 300) - b.start) / 60;
    if (b.type === "lab") m += labSections(b).reduce((n, s) => n + s.steps.length, 0) * 1.5;
    if (b.type === "sandbox" || b.type === "challenge") m += 5;
  }
  return m;
}

export function checkPack(
  raw: unknown,
  extra: { outline?: unknown; secondPass?: unknown } = {},
): CheckResult {
  const errors: string[] = [];
  const flags: string[] = [];

  // 1. Schema
  const parsed = packSchema.safeParse(fromGeneration(raw));
  if (!parsed.success) {
    for (const i of parsed.error.issues) errors.push(`Schema: ${describePath(raw, i.path)}: ${i.message}.`);
    return { pack: null, errors, flags };
  }
  const p = parsed.data;
  const nodeIds = new Set(p.nodes.map((n) => n.id));
  const outcomeIds = new Set(p.outcomes.map((o) => o.id));
  const resourceIds = new Set(p.resources.map((r) => r.id));

  const dup = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const x of ids) {
      if (seen.has(x)) errors.push(`Schema: two ${label} share the id "${x}".`);
      seen.add(x);
    }
  };
  dup("nodes", p.nodes.map((n) => n.id));
  if (nodeIds.has("setup")) errors.push('Schema: "setup" is reserved for the "Set up your computer" lab. Rename that node.');
  dup("check items", p.nodes.flatMap((n) => n.check.map((i) => i.id)));
  dup("resources", p.resources.map((r) => r.id));

  // 2. Graph
  const inUnits = new Set(p.units.flatMap((u) => u.nodeIds));
  for (const u of p.units) {
    for (const id of u.nodeIds) if (!nodeIds.has(id)) errors.push(`Graph: unit "${u.id}" lists node "${id}", which does not exist.`);
    const members = new Set(u.nodeIds);
    const entry = u.nodeIds.some((id) => (p.nodes.find((n) => n.id === id)?.prerequisites ?? []).every((q) => !members.has(q)));
    if (!entry) errors.push(`Graph: unit "${u.id}" has no entry point. Every node in it waits for another node in the same unit.`);
  }
  for (const n of p.nodes) {
    if (!inUnits.has(n.id)) errors.push(`Graph: node "${n.id}" is not in any unit, so learners can never reach it.`);
    for (const q of n.prerequisites) if (!nodeIds.has(q)) errors.push(`Graph: node "${n.id}" needs "${q}" first, which does not exist.`);
  }
  const cycle = findCycle(p);
  if (cycle) errors.push(`Graph: prerequisites go round in a circle: ${cycle.join(" → ")}.`);

  for (const n of p.nodes) {
    const at = `node "${n.id}"`;

    // 3. Coverage
    for (const o of n.outcomeIds) if (!outcomeIds.has(o)) errors.push(`Coverage: ${at} names outcome "${o}", which is not in the outcomes list.`);
    if (!n.check.some((i) => i.misconception)) errors.push(`Coverage: ${at} has no check item aimed at its misconception. Tag at least one item with "misconception".`);
    for (const i of n.check) if (!outcomeIds.has(i.outcomeId)) errors.push(`Coverage: ${at}, item "${i.id}" tests outcome "${i.outcomeId}", which does not exist.`);

    // 4. Parity: every rendition uses every key term.
    for (const c of CLASS_IDS) {
      const body = texts(n.renditions[c], "").map(([, t]) => t).join(" ").toLowerCase();
      for (const { term } of n.core.keyTerms) {
        if (!body.includes(term.toLowerCase())) errors.push(`Parity: ${at}, the ${c} rendition never mentions the key term "${term}".`);
      }
    }

    // 5. Items
    for (const i of n.check) errors.push(...itemProblems(i).map((m) => `Items: ${at}, item "${i.id}" (${i.type}): ${m}.`));

    // 6. Resources and 7. Widgets
    for (const c of CLASS_IDS) {
      n.renditions[c].forEach((b, bi) => {
        const where = `${at}, ${c} rendition, block ${bi + 1} (${b.type})`;
        if ((b.type === "video" || b.type === "reading") && !resourceIds.has(b.resource)) errors.push(`Resources: ${where} uses resource "${b.resource}", which is not in the resource table.`);
        if (b.type === "video") {
          const r = p.resources.find((x) => x.id === b.resource);
          if (r && r.kind !== "video") errors.push(`Resources: ${where} plays "${b.resource}", which is a ${r.kind}, not a video.`);
          if (r?.durationSec && (b.end ?? 0) > r.durationSec) errors.push(`Resources: ${where} ends at ${b.end}s, but the video is only ${r.durationSec}s long.`);
          if (b.end !== undefined && b.end <= b.start) errors.push(`Resources: ${where} ends before it starts.`);
        }
        if (b.type === "interactive") {
          const problem = checkWidget(b.widget, b.params);
          if (problem) errors.push(`Widgets: ${where}: ${problem}`);
        }
      });
    }

    // Lab ticks are saved by step id, so ids must be unique within a node.
    for (const c of CLASS_IDS) {
      const ids = n.renditions[c].flatMap((b) => (b.type === "lab" ? labSections(b).flatMap((s) => s.steps.map((st) => st.id)) : []));
      if (new Set(ids).size !== ids.length) errors.push(`Items: ${at}, the ${c} rendition has two lab steps with the same id. Give the steps of a second lab their own ids.`);
      for (const b of n.renditions[c]) {
        if (b.type === "sandbox" && b.lang !== "web" && b.files.length !== 1) errors.push(`Items: ${at}, the ${c} rendition has a ${b.lang} sandbox with ${b.files.length} files. Judge-backed sandboxes take exactly one file.`);
      }
    }

    // 8. Length
    const coreWords = words(n.core.explanation);
    if (coreWords > 180) errors.push(`Length: ${at}, the core explanation is ${coreWords} words. Keep it to 180.`);
    for (const c of CLASS_IDS) {
      const m = minutes(n.renditions[c]);
      if (m > 15) errors.push(`Length: ${at}, the ${c} rendition takes about ${Math.round(m)} minutes. Split the node so each takes 15 or fewer.`);
    }

    // 9. Voice, and no raw URLs anywhere in the node.
    for (const [path, t] of texts(n, "")) {
      if (URL_RE.test(t)) errors.push(`Resources: ${at}, ${path} contains a web address. Link to resources by id from the table instead.`);
      for (const [re, why] of BANNED) if (re.test(t)) errors.push(`Voice: ${at}, ${path} ${why}: "${excerpt(t, re)}".`);
    }
  }

  for (const o of p.outcomes) {
    if (!p.nodes.some((n) => n.check.some((i) => i.outcomeId === o.id))) errors.push(`Coverage: outcome "${o.id}" is never tested by any check item.`);
  }

  // Approved outline: nothing may appear that was not approved.
  if (extra.outline !== undefined) {
    const o = outlineSchema.safeParse(extra.outline);
    if (!o.success) errors.push(`Outline: outline.json does not match the outline shape: ${o.error.issues[0]?.message}.`);
    else {
      const approved = new Set(o.data.units.flatMap((u) => u.nodes.map((x) => x.id)));
      for (const n of p.nodes) if (!approved.has(n.id)) errors.push(`Outline: node "${n.id}" is not in the approved outline.json.`);
    }
  }

  // Second pass: answers from a fresh chat that never saw the keys.
  if (extra.secondPass !== undefined) {
    const answers = (extra.secondPass as { answers?: Record<string, unknown> })?.answers ?? {};
    for (const n of p.nodes) {
      for (const i of n.check) {
        if (i.type === "code") continue;
        if (!(i.id in answers)) flags.push(`Second pass: item "${i.id}" in node "${n.id}" was not answered.`);
        else if (!mark(i, answers[i.id])) flags.push(`Second pass: item "${i.id}" in node "${n.id}": the fresh chat answered ${JSON.stringify(answers[i.id])}, which the key marks wrong. Check the key.`);
      }
    }
  }

  return { pack: p, errors, flags };
}

function itemProblems(i: Item): string[] {
  const out: string[] = [];
  const inPrompt = (s: string) => s.trim().length > 3 && i.prompt.toLowerCase().includes(s.trim().toLowerCase());
  switch (i.type) {
    case "mcq": {
      const ids = i.options.map((o) => o.id);
      if (new Set(ids).size !== ids.length) out.push("two options share an id");
      const correct = ids.filter((x) => x === i.answer).length;
      if (correct === 0) out.push(`the answer "${i.answer}" is not one of the options`);
      const text = i.options.find((o) => o.id === i.answer)?.text;
      if (text && inPrompt(text)) out.push("the correct option appears word for word in the question");
      if (new Set(i.options.map((o) => o.text.trim().toLowerCase())).size !== i.options.length) out.push("two options have the same text, so there may be two correct answers");
      break;
    }
    case "multi": {
      const ids = new Set(i.options.map((o) => o.id));
      for (const a of i.answer) if (!ids.has(a)) out.push(`the answer "${a}" is not one of the options`);
      if (new Set(i.answer).size !== i.answer.length) out.push("the answer lists the same option twice");
      break;
    }
    case "order": {
      if (new Set(i.items).size !== i.items.length) out.push("two lines are identical, so the order cannot be checked");
      if ([...i.items].sort().join("\n") !== [...i.answer].sort().join("\n")) out.push("the answer does not use exactly the given lines");
      for (const g of i.interchangeable) for (const l of g) if (!i.items.includes(l)) out.push(`interchangeable line "${l}" is not one of the lines`);
      break;
    }
    case "match": {
      for (const [l, r] of i.answer) {
        if (!i.left.includes(l)) out.push(`"${l}" is not on the left`);
        if (!i.right.includes(r)) out.push(`"${r}" is not on the right`);
      }
      if (new Set(i.answer.map(([l]) => l)).size !== i.answer.length) out.push("a left-hand term is matched twice");
      break;
    }
    case "fill": {
      for (const a of i.accept) if (inPrompt(a)) out.push(`the accepted answer "${a}" appears in the question`);
      const ex = i.explanation.toLowerCase();
      if (!i.accept.some((a) => ex.includes(a.trim().toLowerCase()))) out.push("the explanation never mentions any accepted answer, so it may contradict them");
      break;
    }
    case "predict":
      if (inPrompt(i.answer)) out.push("the expected output appears in the question");
      break;
    case "spot":
      if (!i.lines.some((l) => l.id === i.answer)) out.push(`the answer "${i.answer}" is not one of the line ids`);
      break;
    case "code":
      break;
  }
  return out;
}

function findCycle(p: Pack): string[] | null {
  const req = new Map(p.nodes.map((n) => [n.id, n.prerequisites]));
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 2) return null;
    if (state.get(id) === 1) return [...stack.slice(stack.indexOf(id)), id];
    state.set(id, 1);
    stack.push(id);
    for (const q of req.get(id) ?? []) {
      const c = visit(q);
      if (c) return c;
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const n of p.nodes) {
    const c = visit(n.id);
    if (c) return c;
  }
  return null;
}

/** "node "n-box" > check > item 2 > answer" instead of nodes.0.check.1.answer. */
function describePath(raw: unknown, path: PropertyKey[]): string {
  const parts: string[] = [];
  let cur: unknown = raw;
  for (const k of path) {
    const next = cur && typeof cur === "object" ? (cur as Record<PropertyKey, unknown>)[k as never] : undefined;
    if (typeof k === "number") {
      const named = next && typeof next === "object" && "id" in next ? `"${String((next as { id: unknown }).id)}"` : `${k + 1}`;
      parts[parts.length - 1] = `${parts[parts.length - 1] ?? "item"} ${named}`;
    } else parts.push(String(k));
    cur = next;
  }
  return parts.join(" > ") || "the pack";
}

function excerpt(t: string, re: RegExp): string {
  const m = t.match(re);
  if (!m || m.index === undefined) return t.slice(0, 60);
  return t.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25).trim();
}
