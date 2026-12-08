import { daysBetween, type Day, type StreakState } from "@/lib/elevate/streak";

/**
 * The phoenix's mood. One machine for the dashboard card, the lesson-complete
 * moment and the emails. Moods are about the phoenix, never anger at the learner.
 */
export const MOODS = ["blazing", "glowing", "waiting", "sulking", "sad", "dramatic", "ashes", "reborn", "proud"] as const;
export type Mood = (typeof MOODS)[number];

/** Word and shape for every mood, so it never relies on tint alone. */
export const MOOD_WORD: Record<Mood, string> = {
  blazing: "Blazing",
  glowing: "Glowing",
  waiting: "Waiting",
  sulking: "Sulking",
  sad: "Missing you",
  dramatic: "Very dramatic",
  ashes: "Ashes",
  reborn: "Reborn",
  proud: "Proud",
};

export type MoodInput = {
  streak: Pick<StreakState, "current" | "lastActive" | "rebornOn">;
  today: Day;
  tone: "gentle" | "cheeky" | "off";
  /** A freeze was spent for yesterday (from settle). */
  freezeSpent?: boolean;
  /** A unit or capstone milestone was finished today. */
  milestoneToday?: boolean;
};

export function mood({ streak, today, tone, freezeSpent, milestoneToday }: MoodInput): Mood {
  const away = streak.lastActive ? daysBetween(streak.lastActive, today) : Infinity;
  if (away === 0) {
    if (milestoneToday) return "proud";
    if (streak.rebornOn === today) return "reborn";
    return streak.current >= 7 ? "blazing" : "glowing";
  }
  if (away === Infinity || away >= 7) return "ashes";
  if (away >= 4) return tone === "cheeky" ? "dramatic" : "sad";
  if (away >= 2 && !freezeSpent) return "sad";
  if (freezeSpent) return "sulking";
  return "waiting";
}
