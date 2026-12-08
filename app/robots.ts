import type { MetadataRoute } from "next";

const SITE_URL = "https://www.ntuwit.com";

// The event surfaces are for signed-in participants and carry no public
// content worth indexing; the API is not a page at all.
const PRIVATE = ["/ide", "/leaderboard", "/admin", "/api/"];

// AI search and answer engines, named so the policy towards them is explicit
// rather than inherited. They get the same public pages as everyone else.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_CRAWLERS, allow: ["/", "/llms.txt", "/beyond-binary.md"], disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
