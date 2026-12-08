import { z } from "zod";

import { evaluate } from "./boolean";

/**
 * The fixed widget registry. Course JSON may only pick a widget and set its
 * parameters; it never supplies code. Shared by the validator, the chat prompt
 * and the player. A `built: false` widget is a reserved id without a component:
 * the validator rejects it so nothing ships unrenderable.
 */
const px = z.number().min(0).max(400);
const int = z.number().int().min(-999).max(999);
/** Optional code to open in Python Tutor beside a code-stepping widget. */
const trace = z.object({ lang: z.enum(["python", "javascript", "java", "cpp"]), code: z.string().min(1).max(2000) }).strict();
export type Trace = z.infer<typeof trace>;

export const WIDGETS = {
  "box-model": {
    built: true,
    describe: "Drag the padding, border or margin of a box and watch its total size change.",
    params: z.object({
      content: z.tuple([z.number().min(20).max(400), z.number().min(20).max(400)]),
      padding: px,
      border: z.number().min(0).max(20),
      margin: px,
      locked: z.array(z.enum(["content", "padding", "border", "margin"])).default([]),
    }).strict(),
  },
  "flex-playground": {
    built: true,
    describe: "Change justify-content, align-items and flex-direction and watch the items move.",
    params: z.object({
      items: z.number().int().min(1).max(8),
      direction: z.enum(["row", "column"]).default("row"),
      justify: z.enum(["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"]).default("flex-start"),
      align: z.enum(["stretch", "flex-start", "center", "flex-end"]).default("stretch"),
      controls: z.array(z.enum(["direction", "justify", "align"])).min(1),
    }).strict(),
  },
  "truth-table": {
    built: true,
    describe: "Toggle the inputs of a boolean expression and fill in its truth table.",
    params: z.object({
      inputs: z.array(z.string().regex(/^[A-Za-z]$/)).min(1).max(3),
      expression: z.string().regex(/^[A-Za-z ()&|!]+$/, "use letters, spaces, brackets, & | !"),
    }).strict().refine((p) => {
      try { evaluate(p.expression, Object.fromEntries(p.inputs.map((n) => [n, true]))); return true; } catch { return false; }
    }, "the expression must use only the listed inputs and be well formed"),
  },
  "array-stepper": {
    built: true,
    describe: "Step through an array one index at a time while a running total, maximum or minimum updates.",
    params: z.object({ values: z.array(int).min(2).max(12), op: z.enum(["sum", "max", "min"]), trace: trace.optional() }).strict(),
  },
  "pointer-walk": {
    built: true,
    describe: "Move a left and a right pointer along a sorted array to find two values that add up to a target.",
    params: z.object({ values: z.array(int).min(2).max(12), target: int, trace: trace.optional() }).strict()
      .refine((p) => p.values.every((v, i) => i === 0 || p.values[i - 1]! <= v), "values must be sorted ascending"),
  },
  "stack-queue": {
    built: true,
    describe: "Push values onto a stack or queue and pop them off to see which comes out first.",
    params: z.object({ kind: z.enum(["stack", "queue"]), push: z.array(z.string().min(1).max(12)).min(1).max(8), trace: trace.optional() }).strict(),
  },
  "tree-builder": {
    built: true,
    describe: "Insert values one by one into a binary search tree and see where each lands.",
    params: z.object({ values: z.array(int).min(1).max(12), trace: trace.optional() }).strict()
      .refine((p) => new Set(p.values).size === p.values.length, "values must be unique"),
  },
  "graph-traverse": {
    built: true,
    describe: "Step a breadth-first or depth-first search across a small graph and watch the frontier.",
    params: z.object({
      nodes: z.array(z.string().min(1).max(4)).min(2).max(10),
      edges: z.array(z.tuple([z.string(), z.string()])).min(1).max(20),
      start: z.string(),
      mode: z.enum(["bfs", "dfs"]),
    }).strict()
      .refine((p) => new Set(p.nodes).size === p.nodes.length, "node names must be unique")
      .refine((p) => p.nodes.includes(p.start) && p.edges.every(([a, b]) => p.nodes.includes(a) && p.nodes.includes(b)), "start and every edge must name listed nodes"),
  },
  "request-lifecycle": {
    built: true,
    describe: "Follow a web request from the browser to the server and back, one stage at a time.",
    params: z.object({ method: z.enum(["GET", "POST"]), path: z.string().regex(/^\/[\w\-./]*$/), status: z.union([z.literal(200), z.literal(201), z.literal(301), z.literal(404), z.literal(500)]) }).strict(),
  },
  "git-graph": {
    built: true,
    describe: "Commit, branch, switch and merge, and watch the commit graph grow.",
    params: z.object({ branch: z.string().regex(/^[a-z][a-z0-9-]{0,19}$/).default("feature") }).strict(),
  },
  "state-machine": {
    built: true,
    describe: "Fire events at a state machine and see which state it moves to.",
    params: z.object({
      states: z.array(z.string().min(1).max(20)).min(2).max(8),
      start: z.string(),
      transitions: z.array(z.object({ from: z.string(), event: z.string().min(1).max(20), to: z.string() })).min(1).max(20),
    }).strict()
      .refine((p) => p.states.includes(p.start) && p.transitions.every((t) => p.states.includes(t.from) && p.states.includes(t.to)), "start and every transition must name listed states"),
  },
  "slider-plot": {
    built: true,
    describe: "Drag a parameter and watch the plot of a function change.",
    params: z.object({ fn: z.enum(["linear", "power", "exponential"]), label: z.string().min(1).max(12), min: z.number(), max: z.number(), value: z.number(), xMax: z.number().min(1).max(100) }).strict()
      .refine((p) => p.min < p.max && p.value >= p.min && p.value <= p.max, "need min < max and min ≤ value ≤ max"),
  },
} as const;

export type WidgetId = keyof typeof WIDGETS;

/** Plain-language problem with a widget block, or null. */
export function checkWidget(widget: string, params: unknown): string | null {
  const w = WIDGETS[widget as WidgetId];
  if (!w) return `"${widget}" is not in the widget registry. Use a diagram block and add a widgetWish instead.`;
  if (!w.built) return `"${widget}" is not built yet. Use a diagram block and add a widgetWish instead.`;
  const r = w.params.safeParse(params);
  return r.success ? null : `its parameters are wrong: ${r.error.issues.map((i) => `${i.path.join(".") || "params"} ${i.message}`).join("; ")}`;
}
