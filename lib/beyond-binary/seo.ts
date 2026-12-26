import type { Metadata } from "next";
import { AWARDS_PATH, EVENT_START, PRIVACY_PATH, RULES_PATH, TIMELINE_PATH, email, faq, partners, socials, summary } from "@/lib/beyond-binary/data";

/**
 * Everything search engines and AI answer engines read about Beyond Binary 2027:
 * page metadata copy, and schema.org JSON-LD (Event, FAQPage, VideoObject,
 * BreadcrumbList, Organization, WebPage) linked into one @graph by @id.
 *
 * The facts here come from the same data the page renders, so the structured
 * data never says anything the visible page does not.
 */
export const SITE_URL = "https://www.ntuwit.com";
export const PAGE_PATH = "/beyond-binary";
export const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;

export const TITLE = "Beyond Binary 2027: Hackathon and Ideathon at NTU Singapore";
export const DESCRIPTION =
  "NTU Women in Tech's hackathon and ideathon, 9–13 Feb 2027 in Singapore. Two tracks, SGD 18,000 in prizes, open to all university students.";

export const KEYWORDS = [
  "Beyond Binary 2027",
  "Beyond Binary hackathon",
  "NTU hackathon",
  "hackathon Singapore 2027",
  "ideathon Singapore",
  "student hackathon Singapore",
  "women in tech hackathon",
  "women in tech Singapore",
  "NTU Women in Tech",
  "university hackathon February 2027",
  "beginner friendly hackathon",
  "no code ideathon",
  "techathon",
  "Nanyang Technological University",
];

export const OG_IMAGE = `${SITE_URL}/beyond-binary/og.jpg`;
export const OG_ALT =
  "Beyond Binary 2027: NTU Women in Tech's hackathon and ideathon, 9 to 13 February 2027 in Singapore, with SGD 18,000 in cash prizes.";
const RECAP = {
  url: `${SITE_URL}/beyond-binary/bb26/recap.mp4`,
  thumb: `${SITE_URL}/beyond-binary/bb26/recap.jpg`,
};

const ORG_ID = `${SITE_URL}/#organization`;
const EVENT_ID = `${PAGE_URL}#event`;

const SPONSOR_URLS: Record<string, string> = {
  "Jane Street": "https://www.janestreet.com",
  Marvell: "https://www.marvell.com",
  "Virtu Financial": "https://www.virtu.com",
  Google: "https://about.google",
  Microsoft: "https://www.microsoft.com",
  Squarepoint: "https://www.squarepoint-capital.com",
  Lovable: "https://lovable.dev",
  Notion: "https://www.notion.com",
  ElevenLabs: "https://elevenlabs.io",
  n8n: "https://n8n.io",
  Mobbin: "https://mobbin.com",
  Momen: "https://momen.app",
  Agora: "https://www.agora.io",
};

const day = (d: number) => `2027-02-${String(d).padStart(2, "0")}`;

export function jsonLd() {
  const organization = {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "NTU Women in Tech",
    alternateName: ["WIT@NTU", "Women in Tech NTU"],
    url: SITE_URL,
    logo: `${SITE_URL}/ntuwit-icon.png`,
    email,
    description:
      "A student-led community at Nanyang Technological University growing a stronger, more confident pipeline of women in technology through learning, mentorship and industry engagement.",
    parentOrganization: { "@type": "CollegeOrUniversity", name: "Nanyang Technological University", url: "https://www.ntu.edu.sg" },
    sameAs: socials.map((s) => s.href),
  };

  const place = {
    "@type": "Place",
    name: "Nanyang Technological University",
    address: {
      "@type": "PostalAddress",
      streetAddress: "50 Nanyang Avenue",
      addressLocality: "Singapore",
      postalCode: "639798",
      addressCountry: "SG",
    },
    geo: { "@type": "GeoCoordinates", latitude: 1.3483, longitude: 103.6831 },
  };

  const sponsors = partners.tiers.flatMap((t) =>
    t.logos.map((l) => ({ "@type": "Organization", name: l.name, ...(SPONSOR_URLS[l.name] ? { url: SPONSOR_URLS[l.name] } : {}) })),
  );

  const event = {
    "@type": "Event",
    "@id": EVENT_ID,
    name: "Beyond Binary 2027",
    alternateName: "Beyond Binary Techathon 2027",
    description: `${summary.lead.replace("’", "'")}${summary.body} ${summary.body2}`,
    startDate: EVENT_START.slice(0, 10),
    endDate: day(13),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    location: [place, { "@type": "VirtualLocation", url: PAGE_URL }],
    image: [OG_IMAGE, `${SITE_URL}/beyond-binary/bb26/opening.jpg`, `${SITE_URL}/beyond-binary/bb26/prizes.jpg`],
    url: PAGE_URL,
    inLanguage: "en-SG",
    organizer: { "@id": ORG_ID },
    sponsor: sponsors,
    audience: {
      "@type": "EducationalAudience",
      educationalRole: "student",
      audienceType: "University students of every gender and degree",
    },
    about: ["Hackathon", "Ideathon", "Women in technology", "Student innovation"],
    keywords: KEYWORDS.join(", "),
    previousStartDate: "2026-02-09",
    subEvent: [
      { name: "Opening Ceremony", startDate: day(9), endDate: day(9) },
      { name: "Industry workshops", startDate: day(10), endDate: day(11) },
      { name: "Finalists announced", startDate: day(12), endDate: day(12) },
      { name: "Finals and prize presentation", startDate: day(13), endDate: day(13) },
    ].map((s) => ({
      "@type": "Event",
      ...s,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
      location: place,
      organizer: { "@id": ORG_ID },
      superEvent: { "@id": EVENT_ID },
    })),
  };

  const faqPage = {
    "@type": "FAQPage",
    "@id": `${PAGE_URL}#faq`,
    mainEntity: faq.items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const video = {
    "@type": "VideoObject",
    "@id": `${PAGE_URL}#recap`,
    name: "Beyond Binary 2026 recap",
    description:
      "Highlights from Beyond Binary 2026, NTU Women in Tech's hackathon and ideathon: registration, the opening ceremony, industry workshops, the finals and the prize presentation.",
    thumbnailUrl: RECAP.thumb,
    contentUrl: RECAP.url,
    uploadDate: "2026-12-09T00:00:00+08:00",
    duration: "PT45S",
    publisher: { "@id": ORG_ID },
  };

  const breadcrumbs = {
    "@type": "BreadcrumbList",
    "@id": `${PAGE_URL}#breadcrumbs`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "NTU Women in Tech", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Events", item: `${SITE_URL}/events` },
      { "@type": "ListItem", position: 3, name: "Beyond Binary 2027", item: PAGE_URL },
    ],
  };

  const webPage = {
    "@type": "WebPage",
    "@id": `${PAGE_URL}#webpage`,
    url: PAGE_URL,
    name: TITLE,
    description: DESCRIPTION,
    inLanguage: "en-SG",
    isPartOf: { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "NTU Women in Tech", publisher: { "@id": ORG_ID } },
    about: { "@id": EVENT_ID },
    mainEntity: { "@id": EVENT_ID },
    breadcrumb: { "@id": `${PAGE_URL}#breadcrumbs` },
    primaryImageOfPage: { "@type": "ImageObject", url: OG_IMAGE, width: 1200, height: 630 },
    video: { "@id": `${PAGE_URL}#recap` },
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["#home-summary", "#faq"] },
  };

  return {
    "@context": "https://schema.org",
    "@graph": [organization, webPage, event, faqPage, video, breadcrumbs],
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so it can't close the tag. */
export const jsonLdString = () => JSON.stringify(jsonLd()).replace(/</g, "\\u003c");

/* ------------------------------ Timeline and awards ------------------------------ */

export const SUBPAGES = {
  timeline: {
    path: TIMELINE_PATH,
    name: "Timeline",
    title: "Timeline: Beyond Binary 2027, 9 to 13 February",
    description:
      "The Beyond Binary 2027 timeline, day by day: the Opening Ceremony, workshops with Marvell, Momen, Google and Microsoft, the Round 1 deadline, the finals and the prize presentation at NTU Singapore.",
  },
  privacy: {
    path: PRIVACY_PATH,
    name: "Privacy",
    title: "Privacy and Cookies: Beyond Binary 2027",
    description:
      "How NTU Women in Tech looks after your personal data on Beyond Binary participant matching: what we collect, why, who can see it, how long we keep it, and the cookies we use.",
  },
  rules: {
    path: RULES_PATH,
    name: "Rules",
    title: "Community Rules and Safety: Beyond Binary 2027",
    description:
      "The rules for Beyond Binary participant matching, how to report somebody, what the organisers do about it, and where to get help in Singapore.",
  },
  awards: {
    path: AWARDS_PATH,
    name: "Awards",
    title: "Awards: SGD 18,000 in Prizes at Beyond Binary 2027",
    description:
      "SGD 18,000 in cash at Beyond Binary 2027. Each of the four problem statements awards SGD 3,000 to the champion and SGD 1,500 to the runner-up, with special awards from ElevenLabs, Mobbin and Momen.",
  },
} as const;

export type Subpage = keyof typeof SUBPAGES;

export function subpageMetadata(key: Subpage): Metadata {
  const p = SUBPAGES[key];
  return {
    title: { absolute: p.title },
    description: p.description,
    alternates: { canonical: p.path },
    openGraph: {
      type: "website",
      url: p.path,
      siteName: "NTU Women in Tech",
      locale: "en_SG",
      title: p.title,
      description: p.description,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: OG_ALT, type: "image/jpeg" }],
    },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, images: [{ url: OG_IMAGE, alt: OG_ALT }] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  };
}

/** WebPage + breadcrumbs for a subpage, pointing back at the main page's Event by @id. */
export function subpageJsonLd(key: Subpage) {
  const p = SUBPAGES[key];
  const url = `${SITE_URL}${p.path}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: p.title,
        description: p.description,
        inLanguage: "en-SG",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": EVENT_ID },
        breadcrumb: { "@id": `${url}#breadcrumbs` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "NTU Women in Tech", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Beyond Binary 2027", item: PAGE_URL },
          { "@type": "ListItem", position: 3, name: p.name, item: url },
        ],
      },
    ],
  }).replace(/</g, "\\u003c");
}
