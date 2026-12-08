import { beyondBinaryMarkdown } from "@/lib/beyond-binary/llms";

export const dynamic = "force-static";

/** The Beyond Binary 2027 page as Markdown, linked from the page with rel="alternate". */
export function GET() {
  return new Response(beyondBinaryMarkdown(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
