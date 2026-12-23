import type { MetadataRoute } from "next";
import { PAGE_URL, SITE_URL as BB_SITE, SUBPAGES } from "@/lib/beyond-binary/seo";

/**
 * Generated rather than hand-maintained: the old static public/sitemap.xml had
 * to be edited by hand whenever a route changed, and silently went stale.
 *
 * Only the public marketing routes belong here. /ide and /leaderboard are
 * signed-in surfaces and are marked noindex on the pages themselves.
 */
const SITE_URL = "https://www.ntuwit.com";

const ROUTES: { path: string; priority: number }[] = [
  { path: "/", priority: 1.0 },
  { path: "/events", priority: 0.9 },
  { path: "/about", priority: 0.8 },
  { path: "/membership", priority: 0.8 },
  { path: "/coding-nights", priority: 0.9 },
  { path: "/projects", priority: 0.7 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const pages: MetadataRoute.Sitemap = ROUTES.map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: "monthly",
    priority,
  }));

  // Beyond Binary 2027 is the flagship event page: highest priority, refreshed
  // weekly while registration is open, with its photos and recap video listed
  // so they can surface in image and video search.
  const media = (f: string) => `${BB_SITE}/beyond-binary/bb26/${f}`;
  pages.splice(1, 0, {
    url: PAGE_URL,
    lastModified,
    changeFrequency: "weekly",
    priority: 1.0,
    images: [`${BB_SITE}/beyond-binary/og.jpg`, ...["opening", "workshops", "finals", "prizes", "build"].map((n) => media(`${n}.jpg`))],
    videos: [
      {
        title: "Beyond Binary 2026 recap",
        description:
          "Highlights from Beyond Binary 2026, NTU Women in Tech's hackathon and ideathon: the opening ceremony, industry workshops, the finals and the prize presentation.",
        thumbnail_loc: media("recap.jpg"),
        content_loc: media("recap.mp4"),
        duration: 45,
        publication_date: "2026-12-09T00:00:00+08:00",
        family_friendly: "yes",
        requires_subscription: "no",
        live: "no",
      },
    ],
  });
  pages.splice(
    2,
    0,
    ...Object.values(SUBPAGES).map((p) => ({
      url: `${BB_SITE}${p.path}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  );
  return pages;
}
