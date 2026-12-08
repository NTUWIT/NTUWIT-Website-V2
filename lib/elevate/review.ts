import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";

/**
 * Ratings come from the result, never from asking the learner:
 * wrong → Again, right after a hint → Hard, right fast → Easy, right → Good.
 */
export const FAST_MS = 8_000;
export const SESSION_CAP = 10;
export const SESSION_XP_AT = 5;

export function rating(correct: boolean, hinted: boolean, ms?: number): Grade {
  if (!correct) return Rating.Again;
  if (hinted) return Rating.Hard;
  if (ms !== undefined && ms < FAST_MS) return Rating.Easy;
  return Rating.Good;
}

const scheduler = fsrs();

/** The next card state. `stored` is the jsonb from el_reviews, or null for a new card. */
export function schedule(stored: unknown, grade: Grade, now = new Date()): Card {
  const card = stored ? reviveCard(stored) : createEmptyCard(now);
  return scheduler.next(card, now, grade).card;
}

function reviveCard(v: unknown): Card {
  const c = v as Card & { due: string | Date; last_review?: string | Date };
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}
