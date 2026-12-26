/**
 * The blocks people build with, on both sides of a match: what you ask for and what your profile offers.
 * These are the common ones, ready to tap. Any other word works too: it is kept as it was typed, matched
 * against other people's words, and compared by meaning like everything else.
 *
 * Ids are stored in the database. Rename labels freely, but never reuse or change an id.
 */

export type Kind = "role" | "skill" | "trait" | "track";
export type Block = { id: string; kind: Kind; label: string; group?: string; alias?: string };

const roles: Block[] = [
  { id: "developer", kind: "role", label: "a developer", alias: "coder programmer engineer software dev" },
  { id: "designer", kind: "role", label: "a designer", alias: "ui ux creative" },
  { id: "data", kind: "role", label: "a data person", alias: "analyst scientist statistics" },
  { id: "product", kind: "role", label: "a product person", alias: "pm manager" },
  { id: "business", kind: "role", label: "a business mind", alias: "strategy finance commercial" },
  { id: "presenter", kind: "role", label: "a presenter", alias: "pitch speaker storyteller" },
  { id: "hardware", kind: "role", label: "a hardware maker", alias: "electronics maker" },
  { id: "researcher", kind: "role", label: "a researcher", alias: "science domain expert" },
];

const skillGroups: Record<string, [id: string, label: string, alias?: string][]> = {
  Code: [
    ["python", "Python", "py django flask fastapi jupyter"],
    ["javascript", "JavaScript", "js vue angular svelte jquery web frontend"],
    ["typescript", "TypeScript", "ts"],
    ["react", "React", "reactjs frontend redux remix"],
    ["nextjs", "Next.js", "next frontend"],
    ["html-css", "HTML and CSS", "tailwind frontend"],
    ["nodejs", "Node.js", "node backend express nestjs api apis rest graphql microservices bun deno"],
    ["java", "Java", "spring backend spring boot"],
    ["cpp", "C and C++", "c++ cpp"],
    ["sql", "SQL", "database postgres mysql databases postgresql redis mongodb mongo nosql sqlite supabase firebase dynamodb cassandra snowflake bigquery prisma backend"],
    ["mobile", "Mobile apps", "swift kotlin flutter ios android react native swiftui xcode dart expo app apps"],
    ["cloud", "Cloud", "aws gcp azure devops docker kubernetes k8s terraform linux ci cd vercel cloudflare serverless kafka nginx backend sre"],
    ["git", "Git", "github version control gitlab"],
    ["cybersecurity", "Cybersecurity", "security ctf hacking pentesting cryptography privacy scam scams phishing"],
    ["game-dev", "Game development", "unity unreal godot games roblox"],
  ],
  "AI and data": [
    ["machine-learning", "Machine learning", "ml ai pytorch tensorflow deep learning neural networks keras scikit sklearn hugging face kaggle"],
    ["llms", "LLMs", "ai prompt gpt claude gemini openai chatgpt langchain rag llama nlp"],
    ["ai-agents", "AI agents", "agentic ai mcp agents chatbot"],
    ["computer-vision", "Computer vision", "cv opencv images image recognition yolo"],
    ["data-analysis", "Data analysis", "pandas excel statistics r spss stata matlab spreadsheets numpy"],
    ["data-viz", "Data visualisation", "tableau power bi charts dashboards dashboard d3 looker"],
    ["voice-ai", "Voice and audio AI", "elevenlabs speech text to speech whisper"],
  ],
  Design: [
    ["figma", "Figma", "ui sketch framer adobe xd"],
    ["ui-design", "UI design", "interface visual"],
    ["ux-research", "UX research", "interviews usability user surveys psychology user testing"],
    ["prototyping", "Prototyping", "wireframes mockups"],
    ["branding", "Branding", "logo identity packaging graphic design"],
    ["illustration", "Illustration", "drawing art procreate photoshop illustrator painting comics"],
    ["motion", "Motion and video", "animation after effects editing video editing videography filmmaking premiere capcut davinci photography"],
    ["3d", "3D", "blender three.js maya cinema4d webgl threejs modelling"],
  ],
  "Ideas and pitching": [
    ["pitching", "Pitching", "presenting public speaking debate hosting emcee"],
    ["storytelling", "Storytelling", "narrative copy"],
    ["slides", "Slide decks", "powerpoint canva deck"],
    ["writing", "Writing", "copywriting content journalism blogging editing"],
    ["market-research", "Market research", "competitor industry"],
    ["business-models", "Business models", "strategy startup"],
    ["finance", "Finance", "costing accounting investing economics excel"],
    ["marketing", "Marketing", "social media growth seo tiktok instagram growth"],
    ["project-management", "Project management", "planning organising scrum agile jira"],
    ["sustainability", "Sustainability", "climate environment esg climate change energy recycling"],
    ["healthcare", "Healthcare", "medicine biology health nursing mental health public health pharmacy"],
    ["education", "Education", "teaching learning tutoring teacher"],
  ],
  Hardware: [
    ["arduino", "Arduino", "microcontroller"],
    ["raspberry-pi", "Raspberry Pi", "rpi"],
    ["robotics", "Robotics", "ros robot drones"],
    ["iot", "IoT", "sensors internet of things"],
    ["3d-printing", "3D printing", "cad fusion solidworks autocad rhino mechanical"],
  ],
  "No-code": [
    ["no-code", "No-code apps", "lovable momen bubble webflow airtable retool"],
    ["automation", "Automation", "n8n zapier workflow"],
    ["notion", "Notion", "notes docs"],
  ],
};

const skills: Block[] = Object.entries(skillGroups).flatMap(([group, list]) =>
  list.map(([id, label, alias]) => ({ id, kind: "skill" as const, label, group, alias })),
);

const traits: Block[] = [
  { id: "first-timer", kind: "trait", label: "new to hackathons", alias: "beginner first time" },
  { id: "experienced", kind: "trait", label: "an experienced hacker", alias: "veteran senior" },
  { id: "keen-to-learn", kind: "trait", label: "keen to learn", alias: "curious" },
  { id: "likes-to-lead", kind: "trait", label: "happy to lead", alias: "leader organiser" },
  { id: "team-player", kind: "trait", label: "happy to support", alias: "team player" },
  { id: "detail-minded", kind: "trait", label: "good with details", alias: "careful" },
  { id: "big-picture", kind: "trait", label: "full of ideas", alias: "creative big picture" },
  { id: "night-owl", kind: "trait", label: "a night owl", alias: "late" },
  { id: "early-bird", kind: "trait", label: "an early bird", alias: "morning" },
  { id: "relaxed", kind: "trait", label: "calm under pressure", alias: "chill" },
];

const tracks: Block[] = [
  { id: "hackathon", kind: "track", label: "the Hackathon", alias: "code prototype" },
  { id: "ideathon", kind: "track", label: "the Ideathon", alias: "ideas pitch case" },
];

export const BLOCKS: Record<Kind, Block[]> = { role: roles, skill: skills, trait: traits, track: tracks };
export const SKILL_GROUPS = Object.keys(skillGroups);

const byKey = new Map(Object.values(BLOCKS).flat().map((b) => [`${b.kind}:${b.id}`, b]));
export const blockOf = (kind: Kind, id: string) => byKey.get(`${kind}:${id}`);
export const isBlock = (kind: Kind, id: string) => byKey.has(`${kind}:${id}`);
/** Someone's own word reads like a block does: "lawyer" becomes "a lawyer". */
export const labelOf = (kind: Kind, id: string) =>
  blockOf(kind, id)?.label ?? (kind === "role" && !/^(an?|the) /i.test(id) ? `${/^[aeiou]/i.test(id) ? "an" : "a"} ${id}` : id);
/** "a designer" -> "Designer", for tags that stand alone. */
export const tagOf = (kind: Kind, id: string) => {
  if (!isBlock(kind, id)) return id;
  const l = labelOf(kind, id).replace(/^(an?|the) /, "");
  return l.charAt(0).toUpperCase() + l.slice(1);
};

/** Blocks for what someone typed: label starts first, then words inside the label, then other names for it. */
export function searchBlocks(q: string, kinds: Kind[] = ["role", "skill", "trait", "track"]): Block[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const rank = (b: Block) => {
    const label = b.label.toLowerCase().replace(/^(an?|the) /, "");
    if (label === s) return 0;
    if (label.startsWith(s)) return 1;
    if (label.split(/[^a-z0-9+#.]+/).some((w) => w.startsWith(s))) return 2;
    if (b.alias?.split(" ").some((w) => w.startsWith(s))) return 3;
    return 9;
  };
  return kinds
    .flatMap((k) => BLOCKS[k])
    .map((b) => [rank(b), b] as const)
    .filter(([r]) => r < 9)
    .sort((a, b) => a[0] - b[0])
    .map(([, b]) => b);
}

export const WORD_MAX = 40;
const bare = (s: string) => s.toLowerCase().replace(/^(an?|the) /, "");

/** The block a word names, or the word itself, tidied. "FIGMA" is the Figma block, and "Redis" is just Redis. */
export function toWord(kind: Kind, typed: string): string {
  const s = typed.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, WORD_MAX);
  if (isBlock(kind, s)) return s;
  return BLOCKS[kind].find((b) => bare(b.label) === bare(s))?.id ?? s;
}

/** Blocks that sit close to a word of someone's own: "Redis" is near SQL, and "Kubernetes" is near Cloud. */
export const nearBy = (word: string): string[] =>
  isBlock("skill", word) ? [] : skills.filter((b) => ` ${b.alias ?? ""} `.includes(` ${word.toLowerCase()} `)).map((b) => b.id);

export const sameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const hasWord = (words: string[], w: string) => words.some((x) => sameWord(x, w));

export type Option = { kind: Kind; id: string };
/**
 * What to offer for what someone typed. The first one is what Enter adds: their own word, unless they have
 * clearly started typing the name of a block.
 */
export function optionsFor(typed: string, own: Kind, kinds?: Kind[]): Option[] {
  const word = toWord(own, typed);
  if (!word) return [];
  const found: Option[] = searchBlocks(typed, kinds).map(({ kind, id }) => ({ kind, id }));
  const first = found[0] && bare(labelOf(found[0].kind, found[0].id));
  if (first === bare(word) || isBlock(own, word)) return found;
  const mine = { kind: own, id: word };
  return first && word.length > 2 && first.startsWith(bare(word)) ? [found[0]!, mine, ...found.slice(1)] : [mine, ...found];
}

/** Which skills to offer first, by role. The rest are a word away. */
const BY_ROLE: Record<string, string[]> = {
  developer: ["python", "javascript", "react", "nodejs", "sql", "mobile"],
  designer: ["figma", "ui-design", "ux-research", "branding", "illustration", "motion"],
  data: ["python", "sql", "machine-learning", "data-analysis", "data-viz"],
  product: ["project-management", "market-research", "ux-research", "prototyping", "notion"],
  business: ["business-models", "finance", "marketing", "market-research", "pitching"],
  presenter: ["pitching", "storytelling", "slides", "writing"],
  hardware: ["arduino", "raspberry-pi", "robotics", "iot", "3d-printing"],
  researcher: ["ux-research", "writing", "data-analysis", "healthcare", "education", "sustainability"],
};
const POPULAR = ["python", "figma", "pitching", "machine-learning", "react", "storytelling", "project-management", "writing"];
export const suggestedSkills = (roles: string[]) => [...new Set([...roles.flatMap((r) => BY_ROLE[r] ?? []), ...POPULAR])].slice(0, 8);

export type Query = { roles: string[]; skills: string[]; traits: string[]; track: string | null };
export const EMPTY_QUERY: Query = { roles: [], skills: [], traits: [], track: null };
export const LIMITS = { roles: 2, skills: 5, traits: 2 } as const;

export const isEmptyQuery = (q: Query) => !q.roles.length && !q.skills.length && !q.traits.length && !q.track;

/** A label as it reads mid-sentence: "machine learning", but still "Python" and "UX research". */
const COMMON = new Set(
  "mobile cloud cybersecurity game-dev machine-learning computer-vision data-analysis data-viz voice-ai prototyping branding illustration motion pitching storytelling slides writing market-research business-models finance marketing project-management sustainability healthcare education robotics no-code automation".split(" "),
);
export const wordOf = (kind: Kind, id: string) => {
  const l = labelOf(kind, id);
  return kind === "skill" && COMMON.has(id) ? l.charAt(0).toLowerCase() + l.slice(1) : l;
};

/** "a, b and c" */
export const list = (items: string[], word = "and") =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;

/** The query as a sentence fragment. It is both what the page says back and what gets embedded. */
export function describe(q: Query): string {
  const who = q.roles.length ? list(q.roles.map((r) => labelOf("role", r)), "or") : "someone";
  const knows = q.skills.length ? ` who knows ${list(q.skills.map((s) => wordOf("skill", s)))}` : "";
  const is = q.traits.length
    ? `${knows ? " and" : " who"} is ${list(q.traits.map((t) => labelOf("trait", t)))}`
    : "";
  const track = q.track ? `, for ${labelOf("track", q.track)}` : "";
  return `${who}${knows}${is}${track}`;
}
