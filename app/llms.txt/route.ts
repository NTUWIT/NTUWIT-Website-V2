import { llmsTxt } from "@/lib/beyond-binary/llms";

export const dynamic = "force-static";

/** https://llmstxt.org: a plain-text map of the site for language models. */
export function GET() {
  return new Response(llmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
