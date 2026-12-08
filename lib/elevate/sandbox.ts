/**
 * Builds the srcdoc for a web sandbox: the learner's HTML with their CSS and
 * JS inlined where index.html links them. It runs in an iframe with
 * sandbox="allow-scripts" and no allow-same-origin, so it has an opaque origin
 * and cannot read the site's cookies or storage.
 */
export type SandboxFile = { name: string; code: string };

/** Pinned Tailwind browser build, added when the page mentions tailwind. */
export const TAILWIND_CDN = "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.11";

// Forwards console output and errors to the parent, tagged so the parent can ignore other messages.
const BRIDGE = `<script>(()=>{const s=(k,a)=>parent.postMessage({__el:1,k,t:a.map(x=>{try{return typeof x==="string"?x:JSON.stringify(x)}catch{return String(x)}}).join(" ")},"*");for(const k of["log","info","warn","error"]){const o=console[k];console[k]=(...a)=>{s(k,a);o.apply(console,a)}}addEventListener("error",e=>s("error",[e.message+" (line "+e.lineno+")"]));addEventListener("unhandledrejection",e=>s("error",[String(e.reason)]))})()</script>`;

const safeScript = (code: string) => code.replace(/<\/script/gi, "<\\/script");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function srcdoc(files: SandboxFile[]): string {
  let html = files.find((f) => f.name === "index.html")?.code ?? files.find((f) => f.name.endsWith(".html"))?.code ?? "<!doctype html><html><head></head><body></body></html>";
  const used = new Set<string>();

  for (const f of files) {
    const name = esc(f.name);
    if (f.name.endsWith(".css")) {
      const re = new RegExp(`<link[^>]*href=["'](?:\\./)?${name}["'][^>]*>`, "gi");
      if (re.test(html)) { used.add(f.name); html = html.replace(re, () => `<style>${f.code}</style>`); }
    }
    if (f.name.endsWith(".js")) {
      const re = new RegExp(`<script([^>]*)src=["'](?:\\./)?${name}["']([^>]*)>\\s*</script>`, "gi");
      if (re.test(html)) { used.add(f.name); html = html.replace(re, (_m, a: string, b: string) => `<script${a}${b}>${safeScript(f.code)}</script>`); }
    }
  }
  const extraCss = files.filter((f) => f.name.endsWith(".css") && !used.has(f.name)).map((f) => `<style>${f.code}</style>`).join("");
  const extraJs = files.filter((f) => f.name.endsWith(".js") && !used.has(f.name)).map((f) => `<script>${safeScript(f.code)}</script>`).join("");
  const tailwind = /tailwind/i.test(html) && !html.includes(TAILWIND_CDN) ? `<script src="${TAILWIND_CDN}"></script>` : "";

  const head = BRIDGE + tailwind + extraCss;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : head + html;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${extraJs}</body>`) : html + extraJs;
  return html;
}

export const extLanguage = (name: string) =>
  ({ html: "html", css: "css", js: "javascript", ts: "typescript", py: "python", cpp: "cpp", h: "cpp", java: "java", json: "json", md: "markdown" })[name.split(".").pop() ?? ""] ?? "plaintext";
