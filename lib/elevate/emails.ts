import type { Mood } from "@/lib/elevate/mood";
import { daysBetween, weekday, type Day, type Settled } from "@/lib/elevate/streak";

/**
 * Which email (if any) a learner gets today. Pure, so the sending rules are
 * testable: exact-day triggers mean each fires once, and the log's unique
 * (user, day) key caps it at one a day.
 */
export type Trigger = "waiting" | "sulking" | "sad" | "dramatic" | "ashes" | "long" | "reborn" | "weekly";
export type Tone = "gentle" | "cheeky" | "off";

export function trigger(s: Settled, today: Day, tone: Tone, activeThisWeek: number): Trigger | null {
  if (tone === "off" || !s.lastActive) return null;
  const away = daysBetween(s.lastActive, today);
  if (away === 0) {
    if (s.rebornOn === today) return "reborn";
    return weekday(today) === 7 && activeThisWeek > 0 ? "weekly" : null;
  }
  if (away === 21) return "long";
  if (away === 7) return "ashes";
  if (away === 5) return tone === "cheeky" ? "dramatic" : null;
  if (away === 3) return "sad";
  if (weekday(today) === 7 && activeThisWeek > 0) return "weekly";
  if (away === 2 && s.freezesSpent > 0) return "sulking";
  if (away === 1 && s.current > 0) return "waiting";
  return null;
}

export const TRIGGER_MOOD: Record<Trigger, Mood> = {
  waiting: "waiting", sulking: "sulking", sad: "sad", dramatic: "dramatic", ashes: "ashes", long: "ashes", reborn: "reborn", weekly: "glowing",
};

type Copy = { subject: string; line: string; alt: string };
/**
 * Cheeky teases the phoenix's own melodrama. Neither tone threatens, punishes,
 * judges the learner, or compares them with anyone.
 */
export function copy(t: Trigger, tone: Exclude<Tone, "off">, v: { streak: number; days: number; ideas: number }): Copy {
  const day = v.streak + 1;
  const table: Record<Trigger, { gentle: Copy; cheeky?: Copy }> = {
    waiting: {
      gentle: { subject: `Five minutes keeps day ${day} alive`, line: "One short step today keeps your streak going.", alt: "The phoenix, waiting by the door" },
      cheeky: { subject: "I have been watching the door since lunch", line: "No pressure. I have simply rearranged my feathers four times.", alt: "The phoenix, pretending not to watch the door" },
    },
    sulking: {
      gentle: { subject: "A freeze covered yesterday", line: "Your streak is safe. A freeze stepped in for yesterday.", alt: "The phoenix, holding a small ice cube" },
      cheeky: { subject: "I used a freeze for you. You are welcome.", line: "Your streak is safe. I will mention this heroic act only twice more.", alt: "The phoenix, looking very pleased with itself, holding an ice cube" },
    },
    sad: {
      gentle: { subject: "Your next step is a short one", line: "Pick up where you left off. It is a small step.", alt: "The phoenix, looking at an open book" },
      cheeky: { subject: "The nest is very quiet", line: "I have dusted the nest twice. It is extremely clean now.", alt: "The phoenix, holding a tiny feather duster" },
    },
    dramatic: {
      gentle: { subject: "", line: "", alt: "" },
      cheeky: { subject: "I have started talking to your dashboard. It does not talk back.", line: "We are getting on fine. Mostly I talk, and it displays cards.", alt: "The phoenix, mid-monologue to a dashboard" },
    },
    ashes: {
      gentle: { subject: "Your streak is in ashes. That is how phoenixes start.", line: "Come back within a week and one review session brings it back.", alt: "A small pile of ashes with one bright ember" },
    },
    long: {
      gentle: { subject: "Still here when you are ready", line: "Your path is where you left it. This is the last reminder until you come back.", alt: "The phoenix, asleep on a warm stone" },
    },
    reborn: {
      gentle: { subject: "You came back", line: "Good to see you. Here is your next step.", alt: "The phoenix, rising from the ashes" },
      cheeky: { subject: "I knew it. I told everyone.", line: "I told the dashboard you would be back. It said nothing, which I took as agreement.", alt: "The phoenix, saying I told you so to a dashboard" },
    },
    weekly: {
      gentle: { subject: `Your week: ${v.days} ${v.days === 1 ? "day" : "days"}, ${v.ideas} new ${v.ideas === 1 ? "idea" : "ideas"}`, line: "Here is what comes next.", alt: "The phoenix, glowing" },
    },
  };
  const row = table[t];
  return (tone === "cheeky" && row.cheeky) || row.gentle;
}
