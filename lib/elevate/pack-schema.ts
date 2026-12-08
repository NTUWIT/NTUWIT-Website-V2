import { z } from "zod";

import { CLASS_IDS } from "@/lib/elevate/classes";

/**
 * The course pack. One schema for the chat prompt (via z.toJSONSchema), the
 * validator, the publisher and the loader, so they cannot disagree.
 * Content lives in content/elevate/<slug>/pack.json and never ships to a client.
 */

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "use lowercase letters, numbers and dashes");
const md = z.string().min(1);

/* ---------- Blocks ---------- */

const labStep = z.object({
  id: id.optional(),
  instruction: md,
  file: z.string().optional(),
  code: z.string().optional(),
  lang: z.string().optional(),
  expect: md,
});
const labSection = z.object({ title: md, prose: z.string().optional(), steps: z.array(labStep).min(1) });

export const block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("prose"), md }),
  z.object({ type: z.literal("callout"), tone: z.enum(["tip", "warning", "misconception"]), md }),
  z.object({ type: z.literal("interactive"), widget: z.string(), params: z.record(z.string(), z.unknown()), prompt: md }),
  z.object({ type: z.literal("diagram"), steps: z.array(z.object({ caption: md, md: z.string().optional() })).min(1) }),
  z.object({
    type: z.literal("video"),
    resource: id,
    start: z.number().int().min(0).default(0),
    end: z.number().int().positive().optional(),
    watchFor: z.array(md).default([]),
  }),
  z.object({ type: z.literal("reading"), resource: id, sections: z.array(md).min(1), questions: z.array(md).default([]) }),
  z.object({
    type: z.literal("lab"),
    title: md,
    intro: z.string().optional(),
    // Either sections, or a flat list of steps (treated as one section).
    sections: z.array(labSection).optional(),
    steps: z.array(labStep).optional(),
  }).refine((b) => (b.sections?.length ?? 0) > 0 || (b.steps?.length ?? 0) > 0, "a lab needs steps"),
  z.object({
    type: z.literal("sandbox"),
    lang: z.enum(["web", "python", "javascript", "cpp", "java"]),
    files: z.array(z.object({ name: z.string().min(1), code: z.string() })).min(1),
    goals: z.array(md).min(1),
    breakIt: z.array(md).default([]),
  }),
  z.object({ type: z.literal("challenge"), problem: z.string().optional(), prompt: z.string().optional() })
    .refine((b) => b.problem || b.prompt, "a challenge needs a problem slug or a prompt"),
  z.object({ type: z.literal("discussion"), question: md, teachBack: md }),
]);
export type Block = z.infer<typeof block>;
export const BLOCK_TYPES = ["prose", "callout", "interactive", "diagram", "video", "reading", "lab", "sandbox", "challenge", "discussion"] as const;

/* ---------- Check items ---------- */

const option = z.object({ id: z.string().min(1), text: md });
const itemBase = {
  id,
  outcomeId: id,
  difficulty: z.number().int().min(1).max(3),
  misconception: z.string().optional(),
  prompt: md,
  hint: z.string().optional(),
  explanation: md,
};

export const item = z.discriminatedUnion("type", [
  z.object({ ...itemBase, type: z.literal("mcq"), options: z.array(option).min(2), answer: z.string() }),
  z.object({ ...itemBase, type: z.literal("multi"), options: z.array(option).min(2), answer: z.array(z.string()).min(1) }),
  z.object({
    ...itemBase,
    type: z.literal("order"),
    items: z.array(md).min(2),
    answer: z.array(md).min(2),
    // Lines in one group may appear in any order among themselves.
    interchangeable: z.array(z.array(md).min(2)).default([]),
  }),
  z.object({ ...itemBase, type: z.literal("match"), left: z.array(md).min(2), right: z.array(md).min(2), answer: z.array(z.tuple([md, md])).min(2) }),
  z.object({ ...itemBase, type: z.literal("fill"), accept: z.array(md).min(1) }),
  z.object({ ...itemBase, type: z.literal("predict"), code: md, lang: z.string(), answer: z.string() }),
  z.object({ ...itemBase, type: z.literal("spot"), lines: z.array(z.object({ id: z.string(), code: z.string() })).min(2), answer: z.string() }),
  z.object({ ...itemBase, type: z.literal("code"), problem: z.string().min(1) }),
]);
export type Item = z.infer<typeof item>;

/* ---------- Pack ---------- */

const renditions = z.object(Object.fromEntries(CLASS_IDS.map((c) => [c, z.array(block).min(1, `the ${c} rendition is empty`)])) as {
  [K in (typeof CLASS_IDS)[number]]: z.ZodArray<typeof block>;
});

export const node = z.object({
  id,
  title: md,
  outcomeIds: z.array(id).min(1),
  prerequisites: z.array(id).default([]),
  estMinutes: z.number().int().min(5).max(15),
  /** "Why this matters": opens every node. */
  why: md,
  core: z.object({
    explanation: md,
    keyTerms: z.array(z.object({ term: md, definition: md })).min(2).max(5),
    misconception: md,
  }),
  renditions,
  /** "Say it back": one self-explanation prompt, answered in the notepad. */
  sayItBack: md,
  check: z.array(item).min(4).max(8),
  /** "Use it": one line tying the idea to the capstone. */
  useIt: md,
  promptHooks: z.array(z.object({ pill: z.string(), extra: md })).default([]),
  resourceWishes: z.array(z.string()).default([]),
  widgetWishes: z.array(z.string()).default([]),
  /** Where the instructor's notes were thin for this node. */
  gaps: z.array(z.string()).default([]),
});
export type PackNode = z.infer<typeof node>;

const os = z.object({ macos: md, windows: md, linux: md });
export const setup = z.object({
  title: md,
  tools: z.array(z.object({
    name: md,
    why: md,
    install: os,
    check: z.object({ command: md, expect: md }),
  })).min(1),
  envFile: z.object({ name: z.string().default(".env.local"), vars: z.array(z.object({ name: md, where: md })) }).optional(),
});
export type Setup = z.infer<typeof setup>;

export const resource = z.object({
  id,
  kind: z.enum(["video", "article", "docs", "course", "repo"]),
  url: z.string().url(),
  title: md,
  provider: z.string(),
  durationSec: z.number().int().min(0).optional(),
  licenceNote: z.string(),
  verifiedAt: z.string().nullable().default(null),
  /** Set by the oEmbed check at publish. */
  embeddable: z.boolean().optional(),
  thumbnail: z.string().optional(),
});

export const pack = z.object({
  schemaVersion: z.literal(1),
  slug: id,
  title: md,
  summary: md,
  audience: md,
  version: z.number().int().positive(),
  status: z.enum(["draft", "review", "published"]),
  review: z.object({ reviewer: z.string().nullable(), reviewedAt: z.string().nullable() }).default({ reviewer: null, reviewedAt: null }),
  outcomes: z.array(z.object({ id, text: md })).min(1),
  resources: z.array(resource).default([]),
  units: z.array(z.object({ id, title: md, nodeIds: z.array(id).min(1) })).min(1),
  nodes: z.array(node).min(1),
  setup: setup.optional(),
  capstone: z.object({ title: md, brief: md, milestones: z.array(z.object({ id, title: md })).min(1) }),
  gaps: z.array(z.string()).default([]),
});
export type Pack = z.infer<typeof pack>;

/* ---------- Generation shape (for the chat prompt) ---------- */

/**
 * Chat-friendly node shape: every block is one flat object with a `type` enum
 * and nullable fields, so the pasted schema stays small. The real rules are
 * enforced afterwards by `node` above.
 */
const flatBlock = z.object({
  type: z.enum(BLOCK_TYPES),
  md: z.string().nullable(),
  tone: z.enum(["tip", "warning", "misconception"]).nullable(),
  widget: z.string().nullable(),
  params: z.record(z.string(), z.unknown()).nullable(),
  prompt: z.string().nullable(),
  steps: z.array(z.object({ caption: z.string().nullable(), md: z.string().nullable(), instruction: z.string().nullable(), file: z.string().nullable(), code: z.string().nullable(), expect: z.string().nullable() }).strict()).nullable(),
  resource: z.string().nullable(),
  start: z.number().nullable(),
  end: z.number().nullable(),
  watchFor: z.array(z.string()).nullable(),
  sections: z.array(z.string()).nullable(),
  questions: z.array(z.string()).nullable(),
  title: z.string().nullable(),
  lang: z.string().nullable(),
  files: z.array(z.object({ name: z.string(), code: z.string() }).strict()).nullable(),
  goals: z.array(z.string()).nullable(),
  breakIt: z.array(z.string()).nullable(),
  problem: z.string().nullable(),
  question: z.string().nullable(),
  teachBack: z.string().nullable(),
}).strict();

const generationNode = node.extend({
  renditions: z.object(Object.fromEntries(CLASS_IDS.map((c) => [c, z.array(flatBlock)])) as Record<(typeof CLASS_IDS)[number], z.ZodArray<typeof flatBlock>>).strict(),
});

/** Everything in a pack except units and nodes, which come from the outline and node stages. */
export const courseMeta = pack.omit({ units: true, nodes: true }).strict();

export const outline = z.object({
  slug: id,
  units: z.array(z.object({
    id,
    title: md,
    nodes: z.array(z.object({ id, title: md, prerequisites: z.array(id), estMinutes: z.number().int().min(5).max(15) }).strict()),
  }).strict()),
}).strict();
export type Outline = z.infer<typeof outline>;

/** JSON schema pasted into a chat, per stage. */
export function generationSchema(stage: "outline" | "course" | "node") {
  const schema = z.toJSONSchema(stage === "outline" ? outline : stage === "course" ? courseMeta : generationNode, { target: "draft-2020-12", unrepresentable: "any", io: "input" });
  // Every object closed, as structured-output style schemas require.
  const close = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(close);
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    if (o.type === "object" && o.properties && o.additionalProperties === undefined) o.additionalProperties = false;
    Object.values(o).forEach(close);
  };
  close(schema);
  return schema;
}

/** Drop the nulls a chat fills in for the flat block shape, then parse strictly. */
export function fromGeneration(raw: unknown): unknown {
  const strip = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(strip)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, strip(x)]))
    : v;
  return strip(raw);
}

/** Lab steps as sections, with stable ids ("1.2" = section 1, step 2) unless authored. */
export function labSections(b: Extract<Block, { type: "lab" }>) {
  const sections = b.sections?.length ? b.sections : [{ title: b.title, prose: b.intro, steps: b.steps ?? [] }];
  return sections.map((s, si) => ({ ...s, steps: s.steps.map((st, i) => ({ ...st, id: st.id ?? `${si + 1}.${i + 1}` })) }));
}

/** Step ids of the "Set up your computer" lab, saved under node id "setup". */
export const setupStepIds = (s: Setup) => [...s.tools.map((_, i) => `tool-${i + 1}`), ...(s.envFile ? ["env"] : [])];
