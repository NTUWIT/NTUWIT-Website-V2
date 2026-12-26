import { EMPTY_QUERY, type Query } from "@/lib/beyond-binary/match/catalog";

/**
 * Requests, who is making them, and who a thoughtful organiser would introduce.
 *
 * `right` was decided by reading all hundred profiles, before running the matcher, and not from its output.
 * Someone counts when they fit the role asked for and either list the main skill or plainly describe having it.
 * If you disagree with a call, change it here and run `yarn eval:match` again.
 */
export type Case = { as: string; query: Query; right: string[] };

const c = (as: string, query: Partial<Query>, right: string): Case => ({ as, query: { ...EMPTY_QUERY, ...query }, right: right.split(", ") });
const h = "hackathon";
const i = "ideathon";

export const CASES: Case[] = [
  c("Wen Qi", { roles: ["designer"], skills: ["figma", "ui-design"], track: h }, "Aisyah, Yi Xuan, Yu Ting, Min Seo, Ava, Siti Khadijah, Rachelle, Fiona"),
  c("Rohan", { roles: ["presenter"], skills: ["pitching"], track: h }, "Olivia, Sean, Peter, Beatrice"),
  c("Mei Ling", { skills: ["ux-research"], track: i }, "Hui Min, Grace, Harini, Sabrina, Valerie Ong, Isabelle"),
  c("Aisyah", { roles: ["developer"], skills: ["react"], track: h }, "Darren, Haziq, Cheng Kai, Tasneem, Keerthana, Hyun Woo, Lucas"),
  c("Kai", { roles: ["designer"], skills: ["illustration"], track: h }, "Lin Yue, Shu Fen, Yu Ting"),
  c("Daniel", { roles: ["researcher"], skills: ["healthcare"] }, "Priyanka, Hannah, Qi En, Alicia, Valerie Ong, Emily, Chloe, Jia Hui"),
  c("Jun Hao", { roles: ["developer"], skills: ["mobile"], track: h }, "Farhan, Haziq, Izzat, Hyun Woo"),
  c("Sofia", { roles: ["data"], skills: ["data-analysis", "data-viz"], track: i }, "Jia Yi, Dinesh, Nadia, Li Ting"),
  c("Li Ting", { roles: ["presenter"], skills: ["pitching"], track: i }, "Sofia, Bryan, Mei Ling, Clara, Joanne"),
  c("Tharshini", { skills: ["ai-agents", "llms"] }, "Tze Yang, Zihan, Kavya"),
  c("Samuel", { roles: ["hardware"], skills: ["arduino"], track: h }, "Jun Hao, Zhi Wei, Adam, Suresh"),
  c("Shu Fen", { roles: ["developer"], skills: ["3d"] }, "Jayden, Kai"),
  c("Vikram", { skills: ["cybersecurity"] }, "Imran, Raj"),
  c("Muthu", { skills: ["sustainability"] }, "Noah, Elena, Gabriel, Natalie, Suresh, Jonas"),
  c("Grace", { roles: ["researcher"], skills: ["education"], track: i }, "Sabrina, Alicia, Lakshmi, Nabilah"),
  c("Keerthana", { skills: ["voice-ai"] }, "Kavya"),
  c("Benjamin", { roles: ["designer"], skills: ["figma"], track: i }, "Hui Min, Zara, Pooja"),
  c("Ivan", { skills: ["automation", "no-code"] }, "Benjamin, Zihan, Audrey"),
  c("Kenji", { roles: ["hardware"], skills: ["3d-printing"], track: h }, "Zhi Wei, Adam, Desmond"),
  c("Desmond", { roles: ["developer"], skills: ["robotics"], track: h }, "Samuel, Kenji, Jun Hao"),
  c("Rui En", { roles: ["designer"], skills: ["branding"], track: i }, "Charlotte, Zara, Pooja, Tiffany"),
  c("Chen Yu", { roles: ["data"], skills: ["machine-learning"], track: h }, "Daniel, Rohan, Aravind, Muthu"),
  c("Gabriel", { traits: ["first-timer"], track: i }, "Charlotte, Grace, Bryan, Emily, Harini, Xiu Wen, Priyanka"),
  c("Izzat", { roles: ["developer"], traits: ["experienced"], track: h }, "Darren, Ryan, Raj, Rohan, Tze Yang, Vikram, Jonas, Hyun Woo"),
  c("Elena", { skills: ["data-viz"], track: i }, "Nadia, Jia Yi, Dinesh"),
  c("Hannah", { roles: ["product"], skills: ["project-management"] }, "Nurul, Ananya, Beatrice, Marcus, Lakshmi, Leonard, Chloe, Audrey"),
  c("Bryan", { roles: ["business"], skills: ["finance"], track: i }, "Li Ting, Rui En, Noah, Natalie"),
  c("Lin Yue", { roles: ["developer"], skills: ["game-dev"] }, "Kai, Jayden"),
  c("Malik", { roles: ["researcher"], skills: ["storytelling"], track: i }, "Gabriel, Nabilah, Emily"),
  c("Omar", { roles: ["designer"], skills: ["ux-research"] }, "Fiona, Rachelle, Ananya, Hui Min, Harini"),
  c("Audrey", { roles: ["developer"], skills: ["nodejs", "sql"], track: h }, "Wen Qi, Tasneem, Arjun, Ryan, Hao Ran, Omar"),
  c("Tom", { roles: ["presenter"], skills: ["writing"] }, "Clara, Olivia, Gabriel"),
];

/** Words nobody made a block for. Some people write them, and the rest can only be found by what they mean. */
export const OWN_WORDS: Case[] = [
  c("Aisyah", { skills: ["postgres"], track: h }, "Wen Qi, Ethan, Arjun, Daniel, Ryan, Tasneem, Muthu, Hao Ran, Omar, Aravind"),
  c("Aisyah", { skills: ["redis"], track: h }, "Wen Qi, Arjun, Ryan, Tasneem, Hao Ran, Zihan, Tze Yang, Jonas, Omar, Raj"),
  c("Nurul", { skills: ["kubernetes"], track: h }, "Ryan, Raj, Arjun, Vikram, Jonas, Tze Yang, Hao Ran, Chen Yu"),
  c("Yi Xuan", { skills: ["kotlin"], track: h }, "Farhan, Haziq, Izzat, Hyun Woo, Hao Ran, Arjun"),
  c("Lin Yue", { skills: ["unity"] }, "Kai, Jayden"),
  c("Jayden", { skills: ["blender"] }, "Shu Fen, Lin Yue"),
  c("Kenji", { skills: ["solidworks"], track: h }, "Zhi Wei, Desmond, Adam"),
  c("Dinesh", { skills: ["video editing"] }, "Malik, Shu Fen, Min Seo, Charlotte, Ava"),
  c("Tasneem", { skills: ["mental health"] }, "Rachelle, Hui Min, Jia Yi, Lin Yue"),
  c("Daniel", { roles: ["nurse"] }, "Hannah, Priyanka, Emily, Chloe, Valerie Ong, Qi En"),
  c("Kavya", { skills: ["speech therapy"] }, "Alicia"),
  c("Imran", { skills: ["scam prevention"] }, "Vikram, Nabilah"),
  c("Jonas", { skills: ["climate change"] }, "Noah, Elena, Gabriel, Natalie, Pei Shan, Suresh"),
  c("Elena", { skills: ["farming"] }, "Muthu, Suresh"),
  c("Bryan", { roles: ["filmmaker"] }, "Malik, Shu Fen"),
  c("Olivia", { skills: ["dashboards"] }, "Dinesh, Ethan, Nadia, Jia Yi, Aravind"),
];
