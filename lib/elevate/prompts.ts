/**
 * The prompt pills. Pure and shared by client and tests: the collector feeds
 * it only what the learner can see, and it adds nothing private.
 */
export const PILLS = [
  { id: "solve", label: "Ask how to solve this", ask: "Help me work out how to solve this. Give hints first, in three steps that each help a little more. Only give the full solution if I ask for it." },
  { id: "differently", label: "Explain it differently", ask: "Explain this again in a new way, in the style that suits me, with one everyday analogy." },
  { id: "wrong", label: "Why was my answer wrong?", ask: "Look at my actual answer. Tell me the misconception that most likely led me there, without giving me the right answer." },
  { id: "quiz", label: "Quiz me", ask: "Quiz me with five questions on this, one at a time. Wait for my answer before the next question." },
  { id: "hint", label: "Give me a hint, not the answer", ask: "Give me one nudge in the right direction, then ask me a question back." },
  { id: "connect", label: "Connect this to my project", ask: "Show me how this idea applies to my capstone project, and give me one concrete next step." },
  { id: "cheat", label: "Make me a cheat sheet", ask: "Make me a one-page cheat sheet of this, in my own words, built from my notes." },
] as const;
export type PillId = (typeof PILLS)[number]["id"];
export type Hook = { pill: string; extra: string };
export type Pill = { id: string; label: string; ask: string };

/** Global pills, with a node's promptHooks appended to a pill or added as new ones. */
export function pillsFor(hooks: Hook[] = [], opts: { attempted?: boolean } = {}): Pill[] {
  const base: Pill[] = PILLS.filter((p) => p.id !== "wrong" || opts.attempted).map((p) => ({ ...p }));
  for (const h of hooks) {
    const p = base.find((x) => x.id === h.pill);
    if (p) p.ask = `${p.ask}\n\n${h.extra}`;
    else base.push({ id: h.pill, label: h.pill, ask: h.extra });
  }
  return base;
}

export type PromptInput = {
  pill: Pill;
  learner: { className: string; when: string };
  course: string;
  node: string;
  objective: string;
  material: string;
  item?: string;
  attempt?: string;
  code?: string;
  notes?: string;
};

/** Who → what → material → item and attempt → the ask → how to respond. */
export function assemble(p: PromptInput): string {
  const parts = [
    `## Who is asking\nI am a beginner on the course "${p.course}". I learn best when ${p.learner.when} (my learning style is ${p.learner.className}), so please explain in that style.`,
    `## What I am studying\nCourse: ${p.course}\nLesson: ${p.node}\nObjective: ${p.objective}`,
    p.material.trim() && `## The material\n${p.material.trim()}`,
    p.notes?.trim() && `## My notes\n${p.notes.trim()}`,
    (p.item || p.attempt || p.code) && [
      "## The question and my attempt",
      p.item && p.item.trim(),
      p.attempt && `My answer:\n${p.attempt.trim()}`,
      p.code && `My code:\n\`\`\`\n${p.code.trim()}\n\`\`\``,
    ].filter(Boolean).join("\n\n"),
    `## What I want\n${p.pill.ask}`,
    "## How to respond\nBe Socratic: ask me questions that lead me to the answer. Keep it short. Do not give me the solution or the answer unless I ask for it.",
  ];
  return parts.filter(Boolean).join("\n\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A plain HTML flavour for the clipboard: headings, code blocks and paragraphs. */
export function toHtml(md: string): string {
  return md.split(/\n{2,}/).map((b) => {
    if (b.startsWith("## ")) { const [h, ...rest] = b.split("\n"); return `<h2>${esc(h!.slice(3))}</h2>${rest.length ? `<p>${esc(rest.join("\n")).replace(/\n/g, "<br>")}</p>` : ""}`; }
    const code = b.match(/^```\w*\n([\s\S]*?)\n?```$/);
    if (code) return `<pre><code>${esc(code[1]!)}</code></pre>`;
    return `<p>${esc(b).replace(/\n/g, "<br>")}</p>`;
  }).join("");
}

export const URL_LIMIT = 14_000;
/** Deep links, or null when the prompt is too long for a URL. */
export function deepLinks(prompt: string) {
  const q = encodeURIComponent(prompt);
  if (q.length > URL_LIMIT) return null;
  return { chatgpt: `https://chatgpt.com/?q=${q}`, claude: `claude://claude.ai/new?q=${q}` };
}
