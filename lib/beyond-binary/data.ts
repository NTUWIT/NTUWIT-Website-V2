/** All copy for the Beyond Binary 2027 landing page, kept in one place for easy edits. */

/** Start of the event week, 9 Feb 2027 (SGT). The hero countdown runs to this. */
export const EVENT_START = "2027-02-09T00:00:00+08:00";

export const hero = {
  lines: ["Technology works best", "when everyone gets", "a seat at the table."],
  cta: "Play Recap",
  countdown: {
    label: "Beyond Binary 2027 begins in",
    meta: "9 to 13 February 2027, NTU Singapore",
  },
};

export const HOME_PATH = "/beyond-binary";
export const TIMELINE_PATH = "/beyond-binary/timeline";
export const AWARDS_PATH = "/beyond-binary/awards";

export const PRIVACY_PATH = "/beyond-binary/privacy";
export const RULES_PATH = "/beyond-binary/rules";

/** "#..." entries are sections of the event page; the rest are pages of their own. */
export const nav = [
  { label: "Home", href: "#top" },
  { label: "2026 Highlights", href: "#work" },
  { label: "Why join", href: "#services" },
  { label: "Timeline", href: TIMELINE_PATH },
  { label: "Awards", href: AWARDS_PATH },
  { label: "About WIT", href: "#testimonials" },
  { label: "Partners", href: "#partners" },
];

export const TELEGRAM = "https://t.me/ntu_women_in_tech";
/**
 * Registration form. This is the form's public response page; the DesignPageV2 link in
 * Microsoft Forms is the editor and only opens for the form's owners.
 */
export const REGISTER_URL =
  "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=SJPOFSq-K0aPwOF2WpsgSujmEZQvx-1NstWfk-jSZrdUOVZQTk1UWEtVUkNHUlZOMloxWDdFRjhBNC4u";
/** Participant matching. */
export const TEAMMATE_URL = "/beyond-binary/match";

export const socials = [
  { label: "Instagram", href: "https://www.instagram.com/ntu_witech/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/ntu-women-in-tech/" },
  { label: "Telegram", href: TELEGRAM },
];

export const email = "ntuwit@e.ntu.edu.sg";

export const summary = {
  statement:
    "Some of the best ideas in tech come from people who were never sure it was meant for them. Beyond Binary was made with them in mind, and with everyone who wants to work alongside them.",
  label: "[NTU WOMEN IN TECH PRESENTS]",
  tag: "The techathon",
  lead: "Beyond Binary is NTU Women in Tech’s flagship techathon.",
  body: " Over five days in February, teams of three to five take on problem statements set by industry partners, join workshops led by people working in tech, and compete for SGD 18,000 in cash prizes.",
  body2: "It is open to university students of every gender and every degree, and every team includes at least one woman. You do not need to study computing, and you do not need to have done a hackathon before. Students in Singapore join us in person, and participants based anywhere else can take part remotely.",
};

/** Floating window (bottom-left): partner tools every participant gets. */
export const shop = {
  title: "Free Pro tools",
  text: ["Every participant receives Pro access", "to tools from our 2027 partners."],
  tiles: ["Lovable", "ElevenLabs", "Mobbin", "n8n", "Momen"],
};

export type Project = {
  label: string;
  title: string;
  tags: string[];
  wide?: boolean;
  /** gradient used as the light overlay above the media */
  fill: string;
  src: string;
  poster: string;
  /** light media => dark header text */
  tone: "light" | "dark";
};

export const projects: Project[] = [
  {
    label: "Beyond Binary 2026",
    title: "Opening night.",
    tags: ["174 teams", "6 in 10 women", "8 universities"],
    fill: "fill-night-glow",
    src: "/beyond-binary/bb26/opening.mp4",
    poster: "/beyond-binary/bb26/opening.jpg",
    tone: "dark",
  },
  {
    label: "Beyond Binary 2026",
    title: "Industry workshops.",
    tags: ["On campus", "At an industry office", "Both tracks"],
    fill: "fill-pink-glow",
    src: "/beyond-binary/bb26/workshops.mp4",
    poster: "/beyond-binary/bb26/workshops.jpg",
    tone: "dark",
  },
  {
    label: "Beyond Binary 2026",
    title: "Finals and prizes.",
    tags: ["13 industry judges", "12 awards", "Champions in both tracks"],
    wide: true,
    fill: "fill-pink-glow",
    src: "/beyond-binary/bb26/finals.mp4",
    poster: "/beyond-binary/bb26/finals.jpg",
    tone: "dark",
  },
];

export const services = {
  heading: ["Worth every", "late night"] as [string, string],
  items: [
    {
      index: "01",
      title: ["SGD 18,000", "in cash", "prizes"],
      lead: "There are four problem statements this year, and each one has its own winners.",
      text: " The champion team for each problem statement takes home SGD 3,000, and the runner-up receives SGD 1,500. Our partners are also adding special awards, so there is more than one way to stand out.",
      cta: "Register Now",
      bg: "bg-card",
      fill: "fill-ember",
      src: "/beyond-binary/bb26/prizes.mp4",
      poster: "/beyond-binary/bb26/prizes.jpg",
      dark: false,
    },
    {
      index: "02",
      title: ["A boost for", "your", "portfolio"],
      lead: "You leave with much more than a certificate.",
      text: " By the end of the week you will have a prototype or a well-researched pitch, feedback from industry judges, and a project you can talk about with confidence in internship interviews. First-timers and students who have never written code are very welcome.",
      cta: "Register Now",
      bg: "bg-pink",
      fill: "fill-pink-glow",
      src: "/beyond-binary/bb26/build.mp4",
      poster: "/beyond-binary/bb26/build.jpg",
      dark: true,
    },
  ],
};

export const approach = {
  heading: ["Made for", "big-time wins."] as [string, string],
  intro:
    "For many students, Beyond Binary is their first real experience of working on a problem in tech. Last year, students from business, humanities and engineering joined their first ever hackathon through our Ideathon track, and the Ideathon was won by a team led by a final-year student who had taken part in every edition. Whether you code every day or have never opened a terminal, there is a track for you and a genuine chance at the prize table.",
  kpiTitle: ["More than a competition,", "a head start."],
  kpis: [
    { text: "Signing up solo? We will help you find a team", fill: "fill-pink-glow" },
    { text: "660 students joined us in 2026", fill: "fill-peach-glow" },
    { text: "Six in ten of them were women", fill: "fill-ember" },
    { text: "Problem statements set by industry", fill: "fill-dusk-glow" },
  ],
  kpiCta: "See last year",
  workflowTitle: ["No team yet?", "We'll help you find one."],
  workflowRoot: "Your profile",
  workflow: ["Skills & interests", "See who's looking", "Match with each other", "A team of 3 to 5"],
  workflowCta: "Find a teammate",
  expertsTitle: ["Judged by people", "who work in tech."],
  expertsMore: "+13",
  experts: ["fill-peach-glow", "fill-pink-glow", "fill-ember"],
  expertsCta: "About WIT",
};

/** About WIT: the drag carousel, one card per part of what we do. */
export const testimonials = {
  heading: ["Brought to you by", "Women in Tech"] as [string, string],
  items: [
    {
      quote:
        "We are a student-led community at NTU working to grow a stronger, more confident pipeline of women in technology. Last year our programmes reached more than 800 students, and the club received the Campus Life Award for AY24/25.",
      name: "NTU Women in Tech",
      role: "About us",
    },
    {
      quote:
        "Our flagship event began in 2024 as a single-track ideathon with 76 students. Two years later, 660 students from eight universities took part, and many of them return every year.",
      name: "Beyond Binary",
      role: "Flagship techathon, every February",
    },
    {
      quote:
        "Our three-month mentorship programme pairs women students one to one with professionals in the field. In 2026, 45 mentees learnt from 31 mentors across more than 20 organisations.",
      name: "woMENTORS",
      role: "Mentorship, May to August",
    },
    {
      quote:
        "SheLearns brings students into industry workshops on topics from quantitative finance to agentic AI. SheBuilds is a beginner-friendly datathon where mentors help you learn as you go.",
      name: "SheLearns & SheBuilds",
      role: "Workshops and datathon",
    },
    {
      quote:
        "Run with IEEE NTU, Coding Nights combines workshops and competitive coding with one-to-one mock technical interviews alongside engineers from industry. Everyone is welcome, whatever you study.",
      name: "Coding Nights",
      role: "With IEEE NTU",
    },
  ],
};

export const ways = {
  heading: ["TWO WAYS", "TO GO", "BEYOND"],
  cards: [
    {
      kicker: "For coders",
      title: "Hackathon",
      href: "/beyond-binary/hackathon",
      text: "Design and demo a working prototype, across two problem statements.",
      variant: "light" as const,
    },
    {
      kicker: "No code needed",
      title: "Ideathon",
      href: "/beyond-binary/ideathon",
      text: "Research and pitch an idea with no code needed, across two problem statements.",
      variant: "accent" as const,
    },
  ],
};

/** 2027 partners only. */
export const partners = {
  heading: ["Made possible by", "our partners"] as [string, string],
  /**
   * logo = file in /public/beyond-binary/partners, ratio = its width / height.
   * Each file is the partner's own approved artwork in its own colours, so swap the file
   * rather than recolouring it.
   */
  tiers: [
    {
      tier: "Platinum partners",
      logos: [
        { name: "Jane Street", logo: "jane-street", ratio: 3.844 },
        { name: "Marvell", logo: "marvell", ratio: 3.487 },
        { name: "Virtu Financial", logo: "virtu", ratio: 3.175 },
      ],
    },
    {
      tier: "Gold partners",
      logos: [
        { name: "Google", logo: "google", ratio: 3.181 },
        { name: "Microsoft", logo: "microsoft", ratio: 4.696 },
        { name: "Squarepoint", logo: "squarepoint", ratio: 4.206 },
        { name: "Lovable", logo: "lovable", ratio: 5.5 },
      ],
    },
    {
      tier: "Silver partners",
      logos: [
        { name: "Notion", logo: "notion", ratio: 0.956 },
        { name: "POWERS", logo: "powers", ratio: 4.471 },
      ],
    },
    {
      tier: "Tool partners",
      logos: [
        { name: "n8n", logo: "n8n", ratio: 5 },
        { name: "Momen", logo: "momen", ratio: 5.281 },
        { name: "Mobbin", logo: "mobbin", ratio: 4.681 },
        { name: "ElevenLabs", logo: "elevenlabs", ratio: 7.713 },
        { name: "Agora", logo: "agora", ratio: 2.913 },
      ],
    },
  ],
};

export const contact = {
  heading: ["Ready to", "claim your spot?"] as [string, string],
  mail: {
    title: "Ask us anything",
    text: "Not sure which track suits you, or whether you can join? Send us a message and someone from the team will get back to you.",
  },
  call: {
    title: "Find a teammate",
    text: "Signing up on your own? Create a short profile, see who else is looking, and match with people whose strengths complement yours.",
  },
};

export const footer = {
  goods: "2027",
  shop: "Register Now",
  based: "Nanyang Technological University, Singapore",
  legal: "Write to us",
  dates: "9–13.02.27",
  thumbs: [
    ["6079895235833040921", "6111882494396272171", "6079895235833040967"],
    ["6079895235833041052", "6079895235833040927", "6111882494396272183"],
    ["6111882494396272153", "6079895235833040940", "6111882494396271883"],
  ],
};

/** Shown on the page and mirrored in the FAQPage structured data, word for word. */
export const faq = {
  heading: ["Questions,", "answered"] as [string, string],
  items: [
    {
      q: "What is Beyond Binary 2027?",
      a: "Beyond Binary is the flagship techathon run by NTU Women in Tech. It brings together a Hackathon track and an Ideathon track over five days, with problem statements set by industry partners, workshops led by people working in tech, and SGD 18,000 in cash prizes.",
    },
    {
      q: "When and where does it take place?",
      a: "Beyond Binary 2027 runs from Tuesday 9 to Saturday 13 February 2027 at Nanyang Technological University (NTU) in Singapore, with some rounds held online. It opens with a ceremony on 9 February and closes with the finals and prize presentation on 13 February.",
    },
    {
      q: "Who can take part?",
      a: "University students of every gender and every degree can take part, from NTU and from other universities. Teams have three to five members, and every team includes at least one woman.",
    },
    {
      q: "Can I take part if I am not in Singapore?",
      a: "Yes. International participants, and anyone who is not based in Singapore, can take part remotely. Students who are based in Singapore need to be physically present.",
    },
    {
      q: "Do I need to know how to code?",
      a: "No. The Ideathon track is designed for students who want to compete on research, design and the strength of an idea, with no code required. The Hackathon track is for students who want to design and demo a working prototype.",
    },
    {
      q: "What can I win?",
      a: "There is SGD 18,000 in cash prizes across four problem statements, two in each track. The champion team for each problem statement receives SGD 3,000 and the runner-up receives SGD 1,500, and partners are adding special awards. Every participant also receives Pro access to tools from our 2027 partners.",
    },
    {
      q: "I don't have a team yet. Can I still join?",
      a: "Yes. You can sign up on your own, create a short profile, see who else is looking for teammates and match with people whose strengths complement yours.",
    },
    {
      q: "How do I register?",
      a: "Fill in the registration form, which is linked from every Register Now button on this website. Registration closes in late January 2027, and we share reminders and updates on the NTU Women in Tech Telegram channel.",
    },
  ],
};

/* ------------------------------- Timeline page ------------------------------- */

export type Session = { title: string; track: string; when?: string; where: string; text: string };
export type Day = { date: number; weekday: string; title: string; sessions: Session[] };

export const timeline = {
  heading: ["Five days", "in February."] as [string, string],
  intro:
    "Beyond Binary 2027 runs from Tuesday 9 to Saturday 13 February. You will meet our partners, learn from people working in tech, and finish the week with an idea you are proud to present.",
  note: "Exact times and rooms will be shared with registered teams closer to the event.",
  joining: {
    heading: ["Joining us from", "near or far"] as [string, string],
    items: [
      { title: "Studying in Singapore", text: "We would love to have you with us in person. If you are studying in Singapore, you need to be physically present to take part." },
      { title: "Studying anywhere else", text: "You can take part remotely from wherever you are. International participants, and anyone who is not based in Singapore, can submit their work and join the week online." },
    ],
  },
  days: [
    {
      date: 9,
      weekday: "Tuesday",
      title: "Opening night.",
      sessions: [
        {
          title: "Opening Ceremony",
          track: "Both tracks",
          when: "Evening",
          where: "NTU",
          text: "Meet our partners, find out how the week works, and be there when the problem statements are revealed.",
        },
      ],
    },
    {
      date: 10,
      weekday: "Wednesday",
      title: "Inside industry.",
      sessions: [
        {
          title: "Marvell workshop",
          track: "Hackathon",
          where: "Marvell office",
          text: "Hackathon teams visit Marvell for an in-person workshop.",
        },
        {
          title: "Time with your team",
          track: "Both tracks",
          where: "Wherever suits you",
          text: "Choose your direction and start on your Round 1 submission. We are on Telegram whenever you have a question.",
        },
      ],
    },
    {
      date: 11,
      weekday: "Thursday",
      title: "Learn, then submit.",
      sessions: [
        {
          title: "Momen workshop",
          track: "Both tracks",
          where: "Online",
          text: "See how an AI-powered app comes together without writing code, in a session led by Momen.",
        },
        {
          title: "Google workshop",
          track: "Hackathon",
          where: "Google office",
          text: "An in-person technical session on knowledge you can put straight into your prototype.",
        },
        {
          title: "Microsoft workshop",
          track: "Ideathon",
          when: "Afternoon",
          where: "NTU",
          text: "Learn how to frame a problem clearly and shape a solution around it.",
        },
        {
          title: "Round 1 closes",
          track: "Both tracks",
          where: "Online",
          text: "Send in your work for the first round of judging.",
        },
      ],
    },
    {
      date: 12,
      weekday: "Friday",
      title: "The shortlist.",
      sessions: [
        {
          title: "Finalists announced",
          track: "Both tracks",
          when: "Afternoon",
          where: "Telegram and email",
          text: "We share the finalist teams in both tracks, along with everything they need for the final round.",
        },
      ],
    },
    {
      date: 13,
      weekday: "Saturday",
      title: "The finals.",
      sessions: [
        {
          title: "Round 2",
          track: "Finalists",
          where: "NTU",
          text: "Finalist teams in both tracks present their solutions to a panel of judges.",
        },
        {
          title: "Closing Ceremony",
          track: "Both tracks",
          where: "NTU",
          text: "We announce the winners, present the prizes and celebrate the week together.",
        },
      ],
    },
  ] as Day[],
  before: {
    heading: ["Before the", "week begins"] as [string, string],
    steps: [
      { when: "Open now", title: "Register your team", text: "Fill in the form with your team and choose the track that suits you." },
      { when: "Late January", title: "Registration closes", text: "Make sure your team is signed up before the form closes." },
      { when: "Early February", title: "Confirm your place", text: "We will ask every team to confirm that they are coming." },
    ],
  },
};

/* -------------------------------- Awards page -------------------------------- */

export const awards = {
  total: 18000,
  heading: ["in cash prizes,", "and then some."] as [string, string],
  intro:
    "There are four problem statements, two in each track, and every one of them has its own champion and its own runner-up. That makes eight cash prizes in all, shared equally between the Hackathon and the Ideathon.",
  cashHeading: ["Eight chances", "to win"] as [string, string],
  champion: { label: "Champion", amount: "3,000", text: "for the winning team in each problem statement" },
  runnerUp: { label: "Runner-up", amount: "1,500", text: "for the second-placed team in each problem statement" },
  tracks: [
    { title: "Hackathon", amount: "9,000", text: "Design and demo a working prototype.", statements: ["Problem statement 1", "Problem statement 2"] },
    { title: "Ideathon", amount: "9,000", text: "Research and pitch an idea, with no code needed.", statements: ["Problem statement 1", "Problem statement 2"] },
  ],
  specialHeading: ["Special awards", "from our partners"] as [string, string],
  special: {
    elevenlabs: {
      title: "Best use of ElevenLabs",
      reward: "Three months of the Scale tier",
      text: "for every member of the team that does the most with voice and audio.",
    },
    mobbin: {
      title: "Best use of Mobbin",
      reward: "One year of Mobbin Pro",
      text: "for every member of the team with the most thoughtful design.",
    },
    momen: {
      title: "Best use of Momen",
      reward: "Extra Momen credit",
      text: "for the team that takes no-code the furthest.",
    },
  },
  everyone: {
    title: "And something for everyone.",
    text: "Every participant receives Pro access to tools from our 2027 partners, whatever the result.",
    logos: ["Lovable", "ElevenLabs", "Mobbin", "n8n", "Momen"],
  },
};
