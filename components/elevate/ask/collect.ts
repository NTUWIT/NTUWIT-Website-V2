/**
 * Reads the lesson the learner is looking at, from its data-llm marks, as
 * Markdown. Only visible, rendered text: no keys exist in the page to find.
 */
const SKIP = "button, nav, svg, select, input, textarea, script, style, [aria-hidden='true'], .sr-only, [data-llm-skip], [data-llm='code'][data-llm-value]";

const visible = (el: Element) => (el as HTMLElement).checkVisibility?.() ?? !!(el as HTMLElement).offsetParent;

function md(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\s+/g, " ");
  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return Array.from(node.childNodes, md).join(""); // a selection
  if (!(node instanceof Element) || node.matches(SKIP)) return "";
  if (node.isConnected && !visible(node)) return ""; // a cloned selection is disconnected; it was visible
  const inner = () => Array.from(node.childNodes, md).join("");
  const tag = node.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) return `\n\n${"#".repeat(Math.min(6, Number(tag[1]) + 1))} ${inner().trim()}\n\n`;
  if (tag === "pre") return `\n\n\`\`\`\n${node.textContent?.replace(/\n$/, "")}\n\`\`\`\n\n`;
  if (tag === "code") return `\`${node.textContent}\``;
  if (tag === "li") return `\n- ${inner().trim()}`;
  if (tag === "br") return "\n";
  if (tag === "strong" || tag === "b") return `**${inner()}**`;
  if (tag === "em" || tag === "i") return `*${inner()}*`;
  if (tag === "a") return inner();
  if (tag === "dt") return `\n**${inner().trim()}**`;
  if (/^(p|div|section|article|aside|figure|figcaption|blockquote|ul|ol|dl|dd|table|tr)$/.test(tag)) return `\n\n${inner()}\n\n`;
  return inner();
}

const tidy = (s: string) => s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
export const toMarkdown = (el: Node) => tidy(md(el));

/** The learner's answer in an item, read from the form controls. */
export function readAttempt(item: Element): string {
  const box = item.querySelector("[data-llm='attempt']");
  if (!box) return "";
  const out: string[] = [];
  box.querySelectorAll("label").forEach((l) => {
    const i = l.querySelector("input[type=radio], input[type=checkbox]") as HTMLInputElement | null;
    if (i?.checked) out.push(`- ${toMarkdown(l)}`);
    const s = l.querySelector("select") as HTMLSelectElement | null;
    if (s?.value) out.push(`- ${toMarkdown(l).trim()} → ${s.value}`);
  });
  box.querySelectorAll("input[type=text], input:not([type]), textarea").forEach((i) => { const v = (i as HTMLInputElement).value.trim(); if (v) out.push(v); });
  box.querySelectorAll("[role=radio][aria-checked=true]").forEach((r) => out.push(`- ${r.textContent?.trim()}`));
  const order = box.querySelectorAll("ol > li code");
  if (order.length) out.push(...Array.from(order, (c, i) => `${i + 1}. ${c.textContent}`));
  return out.join("\n");
}

export type Collected = { objective: string; material: string; item?: string; attempt?: string; code?: string };

/**
 * Walks `root` (the lesson, or one item) in document order. Text the learner
 * has selected inside root narrows the material to just that.
 */
export function collect(root: Element, opts: { item?: Element } = {}): Collected {
  const objective = toMarkdown(root.ownerDocument.querySelector("[data-llm='objective']") ?? document.createElement("p"));
  const sel = window.getSelection();
  const range = sel && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0) : null;
  const inRoot = range && root.contains(range.commonAncestorContainer);

  let material: string;
  if (inRoot) material = toMarkdown(range.cloneContents());
  else {
    // Top-level content marks only; check items are not material.
    const marks = Array.from(root.querySelectorAll("[data-llm='content']")).filter((el) => !el.parentElement?.closest("[data-llm='content'], [data-llm='item']"));
    material = marks.filter(visible).map(toMarkdown).filter(Boolean).join("\n\n");
  }

  const code = Array.from(root.querySelectorAll("[data-llm='code'][data-llm-value]"), (el) => `// ${el.getAttribute("data-llm-label") ?? ""}\n${el.getAttribute("data-llm-value")}`).join("\n\n") || undefined;
  if (!opts.item) return { objective, material, code };

  const prompt = opts.item.querySelector("[data-llm='prompt']");
  const result = opts.item.querySelector("[role=status]");
  const attempt = [readAttempt(opts.item), result && toMarkdown(result)].filter(Boolean).join("\n\n");
  return { objective, material, item: prompt ? toMarkdown(prompt) : undefined, attempt: attempt || undefined, code };
}
