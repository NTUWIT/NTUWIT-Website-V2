import { awards, contact, email, faq, partners, projects, services, socials, summary, testimonials, timeline, ways, REGISTER_URL, TEAMMATE_URL } from "@/lib/beyond-binary/data";
import { DESCRIPTION, PAGE_URL, SITE_URL, SUBPAGES } from "@/lib/beyond-binary/seo";

const clean = (s: string) => s.replace(/’/g, "'").trim();

/** The Beyond Binary page as plain Markdown, for AI answer engines and LLM crawlers. */
export function beyondBinaryMarkdown() {
  const tiers = partners.tiers.map((t) => `- ${t.tier}: ${t.logos.map((l) => l.name).join(", ")}`);
  return `# Beyond Binary 2027

> ${DESCRIPTION}

- Dates: Tuesday 9 to Saturday 13 February 2027
- Location: Nanyang Technological University (NTU), 50 Nanyang Avenue, Singapore 639798, with some rounds online
- Attendance: students based in Singapore need to be physically present; international participants and anyone not based in Singapore can take part remotely
- Organiser: NTU Women in Tech (${SITE_URL})
- Tracks: Hackathon (design and demo a working prototype) and Ideathon (research and pitch an idea, no code needed), two problem statements each
- Prizes: SGD 18,000 in cash. Each of the four problem statements has a champion (SGD 3,000) and a runner-up (SGD 1,500), plus special awards from partners
- Who can join: university students of every gender and degree; teams of three to five with at least one woman
- Registration: open now, closes late January 2027 (${REGISTER_URL})
- Teammate matching for solo sign-ups: ${TEAMMATE_URL}
- Official page: ${PAGE_URL}

## About the event

${clean(summary.lead)}${clean(summary.body)}

${clean(summary.body2)}

## The two tracks

${ways.cards.map((c) => `- ${c.title} (${c.kicker.toLowerCase()}): ${c.text}`).join("\n")}

## Why take part

${services.items.map((s) => `### ${s.title.join(" ")}\n\n${clean(s.lead)}${clean(s.text)}`).join("\n\n")}

## The week

${timeline.days
  .map(
    (d) =>
      `### ${d.weekday} ${d.date} February 2027\n\n${d.sessions
        .map((s) => `- ${s.title} (${s.track}; ${[s.when, s.where].filter(Boolean).join(", ")}): ${s.text}`)
        .join("\n")}`,
  )
  .join("\n\n")}

${timeline.note}

Full timeline: ${SITE_URL}${SUBPAGES.timeline.path}

## Awards

- Champion of each problem statement: SGD ${awards.champion.amount}
- Runner-up of each problem statement: SGD ${awards.runnerUp.amount}
${awards.tracks.map((t) => `- ${t.title} total: SGD ${t.amount} across two problem statements`).join("\n")}
${Object.values(awards.special).map((s) => `- ${s.title}: ${s.reward} ${s.text}`).join("\n")}

All awards: ${SITE_URL}${SUBPAGES.awards.path}

## Beyond Binary 2026 in brief

- 660 students in 174 teams, from eight universities
- 60.82% female participation overall, 73.33% in the Ideathon
- 13 industry judges and an SGD 10,000 prize pool
- ${projects.map((p) => p.title).join(" ")}

## 2027 partners

${tiers.join("\n")}

## About NTU Women in Tech

${testimonials.items.map((t) => `- ${t.name}: ${clean(t.quote)}`).join("\n")}

## Frequently asked questions

${faq.items.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## Contact

- ${contact.mail.title}: ${email}
${socials.map((s) => `- ${s.label}: ${s.href}`).join("\n")}
`;
}

/** /llms.txt: a short map of the site for language models (https://llmstxt.org). */
export function llmsTxt() {
  return `# NTU Women in Tech

> NTU Women in Tech is a student-led community at Nanyang Technological University, Singapore, growing a stronger, more confident pipeline of women in technology through workshops, hackathons, mentorship and industry engagement. It received the Campus Life Award for AY24/25.

## Beyond Binary 2027

- [Beyond Binary 2027](${PAGE_URL}): ${DESCRIPTION}
- [Timeline](${SITE_URL}${SUBPAGES.timeline.path}): ${SUBPAGES.timeline.description}
- [Awards](${SITE_URL}${SUBPAGES.awards.path}): ${SUBPAGES.awards.description}
- [Beyond Binary 2027 in Markdown](${SITE_URL}/beyond-binary.md): the full event page as plain text, including dates, tracks, prizes, partners and FAQs

## Club

- [Home](${SITE_URL}/): about the club and its programmes
- [Events](${SITE_URL}/events): Beyond Binary, Coding Nights, SheLearns, SheBuilds and woMENTORS
- [About](${SITE_URL}/about): mission, committee and history
- [Membership](${SITE_URL}/membership): how to join
- [Coding Nights](${SITE_URL}/coding-nights): coding workshops and mock interviews with IEEE NTU

## Contact

- Email: ${email}
${socials.map((s) => `- ${s.label}: ${s.href}`).join("\n")}
`;
}
