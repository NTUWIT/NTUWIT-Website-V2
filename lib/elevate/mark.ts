import type { Item } from "@/lib/elevate/pack-schema";

/**
 * Deterministic marking. No model runs while a learner answers. `response` is
 * untrusted: anything of the wrong shape is simply wrong.
 */

const norm = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?;:,]+$/, "");
const normOutput = (s: string) => s.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

export function mark(item: Item, response: unknown): boolean {
  switch (item.type) {
    case "mcq":
    case "spot":
      return response === item.answer;
    case "multi":
      return strings(response) && new Set(response).size === response.length && response.length === item.answer.length && item.answer.every((a) => response.includes(a));
    case "order": {
      if (!strings(response) || response.length !== item.answer.length) return false;
      // Interchangeable lines compare as their group.
      const key = (line: string) => {
        const g = item.interchangeable.findIndex((group) => group.includes(line));
        return g === -1 ? `line:${line}` : `group:${g}`;
      };
      return response.every((line, i) => key(line) === key(item.answer[i]!)) && [...response].sort().join("\n") === [...item.answer].sort().join("\n");
    }
    case "match": {
      if (!Array.isArray(response) || response.length !== item.answer.length) return false;
      const want = new Set(item.answer.map(([l, r]) => `${l}\u0000${r}`));
      return response.every((p) => Array.isArray(p) && p.length === 2 && want.has(`${p[0]}\u0000${p[1]}`)) && new Set(response.map((p) => `${p[0]}\u0000${p[1]}`)).size === want.size;
    }
    case "fill":
      return typeof response === "string" && item.accept.some((a) => norm(a) === norm(response));
    case "predict":
      return typeof response === "string" && normOutput(response) === normOutput(item.answer);
    case "code":
      // Marked by the judge through its problem slug (task 8.6), never here.
      return false;
  }
}

/** A stable shuffle (same for everyone, every load) that is never the answer order. */
function scramble(lines: string[], answer: string[], seed: string): string[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = [...lines];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  if (out.join("\n") === answer.join("\n")) out.push(out.shift()!);
  return out;
}

/** The item as the browser sees it before submitting: no key, no explanation. */
export function publicItem(item: Item) {
  // The misconception tag names the trap a wrong option sets, so it is a key too.
  const { explanation: _e, misconception: _m, ...rest } = item;
  void _e; void _m;
  switch (rest.type) {
    case "mcq":
    case "multi":
    case "spot": {
      const { answer: _a, ...noKey } = rest;
      void _a;
      return noKey;
    }
    case "order": {
      const { answer, interchangeable: _i, ...noKey } = rest;
      void _i;
      return { ...noKey, items: scramble(noKey.items, answer, rest.id) };
    }
    case "match": {
      const { answer: _a, ...noKey } = rest;
      void _a;
      // Right-hand side in a fixed but unhelpful order: sorted.
      return { ...noKey, right: [...noKey.right].sort() };
    }
    case "fill": {
      const { accept: _a, ...noKey } = rest;
      void _a;
      return noKey;
    }
    case "predict": {
      const { answer: _a, ...noKey } = rest;
      void _a;
      return noKey;
    }
    case "code":
      return rest;
  }
}
export type PublicItem = ReturnType<typeof publicItem>;
