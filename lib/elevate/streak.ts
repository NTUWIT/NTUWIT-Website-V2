/**
 * Streaks on Singapore calendar days. Pure: `settle` and `record` take the
 * stored state and a day and return the next state, so the edge cases are
 * testable without a database (scripts/check-elevate-streak.ts).
 *
 * Only activity is persisted. Reading the streak on a visit settles missed
 * days in memory without saving, so a visit can never grant or spend twice.
 */
export type Day = string; // YYYY-MM-DD, Singapore
export type StreakState = {
  current: number;
  longest: number;
  lastActive: Day | null;
  freezes: number;
  ashesValue: number;
  ashesAt: Day | null;
  pastLives: number[];
  rebornOn: Day | null;
  goal: number | null;
};
export type Activity = "rendition" | "check" | "review";

export const EMPTY: StreakState = { current: 0, longest: 0, lastActive: null, freezes: 0, ashesValue: 0, ashesAt: null, pastLives: [], rebornOn: null, goal: null };
export const MAX_FREEZES = 2;
export const REKINDLE_DAYS = 7;

/** Today in Singapore (UTC+8, no daylight saving). */
export const sgToday = (now = new Date()): Day => new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
export const addDays = (d: Day, n: number): Day => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
export const daysBetween = (a: Day, b: Day) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);
/** ISO weekday, as stored in el_profiles.rest_days: 1 = Monday … 7 = Sunday. */
export const weekday = (d: Day) => new Date(`${d}T00:00:00Z`).getUTCDay() || 7;

export type Settled = StreakState & { freezesSpent: number; broke: boolean };

/**
 * Walks the days after lastActive up to (not including) `today`: grants a
 * freeze each Monday (cap 2), skips rest days, spends a freeze per missed day,
 * and moves the streak to ashes when none are left. Ashes older than 7 days
 * become a past life.
 */
export function settle(s: StreakState, today: Day, restDays: number[] = []): Settled {
  const out: Settled = { ...s, pastLives: [...s.pastLives], freezesSpent: 0, broke: false };
  if (s.lastActive) {
    for (let d = addDays(s.lastActive, 1); d <= today; d = addDays(d, 1)) {
      if (weekday(d) === 1) out.freezes = Math.min(MAX_FREEZES, out.freezes + 1);
      if (d === today || out.current === 0 || restDays.includes(weekday(d))) continue;
      if (out.freezes > 0) { out.freezes -= 1; out.freezesSpent += 1; continue; }
      out.ashesValue = out.current;
      out.ashesAt = d;
      out.current = 0;
      out.broke = true;
    }
  }
  if (out.ashesAt && daysBetween(out.ashesAt, today) > REKINDLE_DAYS) {
    out.pastLives.push(out.ashesValue);
    out.ashesValue = 0;
    out.ashesAt = null;
  }
  return out;
}

/** A qualifying action on `today`. Idempotent within a day. */
export function record(s: StreakState, today: Day, kind: Activity, restDays: number[] = []): { state: StreakState; newStreak: boolean } {
  if (s.lastActive === today) return { state: s, newStreak: false };
  const { freezesSpent: _f, broke: _b, ...st } = settle(s, today, restDays);
  void _f; void _b;
  const awayLong = s.lastActive !== null && daysBetween(s.lastActive, today) > REKINDLE_DAYS;
  let newStreak = false;

  if (st.current === 0 && st.ashesAt && kind === "review") {
    // Rekindle: one review session within 7 days restores the old value.
    st.current = st.ashesValue;
    st.ashesValue = 0;
    st.ashesAt = null;
  } else if (restDays.includes(weekday(today)) && st.current > 0) {
    // Rest days neither break nor extend.
  } else {
    if (st.current === 0) { newStreak = true; st.goal = null; }
    st.current += 1;
  }
  st.lastActive = today;
  st.longest = Math.max(st.longest, st.current);
  if (awayLong) st.rebornOn = today;
  return { state: st, newStreak };
}
