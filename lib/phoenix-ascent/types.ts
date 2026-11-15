/** What crosses the API boundary. Never an answer list during a live run. */
import type { TierId } from "./scoring";

export type Outcome = "accepted" | "skipped" | "timeout";

export type RoundView = {
  idx: number;
  promptId: string;
  text: string;
  /** ISO, or null for untimed practice. */
  deadline: string | null;
  outcome: Outcome | null;
  raw: string | null;
  answer: { label: string; tier: TierId; explanation: string } | null;
  score: number;
};

export type RunView = {
  id: string;
  mode: "daily" | "practice";
  status: "active" | "completed" | "expired";
  date: string | null;
  puzzleId: string;
  total: number;
  endsAt: string | null;
  rounds: RoundView[];
  /** Only once the run has finished. */
  learnMore: string | null;
};

export type Stats = { played: number; streak: number; best: number; average: number };

export type Feedback =
  | { kind: "accepted" }
  | { kind: "none" }
  | { kind: "suggest"; label: string; token: string }
  | { kind: "closed" };

export type AnswerEntry = { label: string; tier: TierId; explanation: string };

/** Each player's first completed total on a puzzle version, as [total, players] pairs. */
export type Distribution = { players: number; totals: [number, number][]; beaten: number; asOf: string };
