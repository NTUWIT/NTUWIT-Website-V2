/**
 * Singapore calendar dates, computed on the server. Singapore has no DST, so
 * midnight is always 16:00 UTC the previous day.
 */
export const TIMEZONE = "Asia/Singapore";
const OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const ROUND_SECONDS = 20;
export const RUN_LIFETIME_MS = 30 * 60 * 1000;

/** `YYYY-MM-DD` in Singapore. */
export function sgtDate(now: Date): string {
  return new Date(now.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** The next Singapore midnight after `now`. */
export function nextReset(now: Date): Date {
  const shifted = now.getTime() + OFFSET_MS;
  return new Date(Math.floor(shifted / DAY_MS) * DAY_MS + DAY_MS - OFFSET_MS);
}

/** Every `YYYY-MM-DD` in a `YYYY-MM` month. */
export function datesInMonth(month: string): string[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** The day before a `YYYY-MM-DD`. */
export function previousDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}
