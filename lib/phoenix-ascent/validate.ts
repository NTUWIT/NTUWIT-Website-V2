/**
 * Content checks beyond the Zod shape. Pure: returns every problem found so a
 * reviewer fixes a file in one pass rather than one error at a time.
 */
import { contentFileSchema, type ContentFile, type Day } from "./content-schema";
import { datesInMonth, previousDate } from "./date";
import { normalize } from "./match";

/** A prompt already published, for the recent-repeat check. */
export type PastPrompt = { date: string; text: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const containsWord = (haystack: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escape(word)}(?![\\p{L}\\p{N}])`, "u").test(haystack);

function checkDay(day: Day, where: string, errors: string[]) {
  const promptIds = new Set<string>();
  for (const prompt of day.prompts) {
    const at = `${where} prompt ${prompt.id}`;
    if (promptIds.has(prompt.id)) errors.push(`${at}: duplicate prompt id`);
    promptIds.add(prompt.id);

    const answerIds = new Set<string>();
    const names = new Map<string, string>();
    const text = normalize(prompt.text);
    for (const answer of prompt.answers) {
      if (answerIds.has(answer.id)) errors.push(`${at}: duplicate answer id ${answer.id}`);
      answerIds.add(answer.id);
      for (const name of [answer.label, ...answer.aliases]) {
        const key = normalize(name);
        const owner = names.get(key);
        if (owner && owner !== answer.id) errors.push(`${at}: alias "${name}" used by ${owner} and ${answer.id}`);
        names.set(key, answer.id);
        if (containsWord(text, key)) errors.push(`${at}: answer "${name}" appears in the prompt text`);
      }
    }
  }
}

export function validateContent(raw: unknown, past: PastPrompt[] = []): { file?: ContentFile; errors: string[] } {
  const parsed = contentFileSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const file = parsed.data;
  const errors: string[] = [];

  if (file.status === "reviewed" && !file.review) errors.push("status is reviewed but review metadata is missing");

  const puzzleIds = new Set<string>();
  for (const day of file.days) {
    if (puzzleIds.has(day.puzzleId)) errors.push(`duplicate puzzleId ${day.puzzleId}`);
    puzzleIds.add(day.puzzleId);
  }

  if (file.kind === "month") {
    const expected = datesInMonth(file.month);
    const seen = new Set<string>();
    for (const day of file.days) {
      if (!expected.includes(day.date)) errors.push(`${day.date}: not a date in ${file.month}`);
      if (seen.has(day.date)) errors.push(`${day.date}: listed twice`);
      seen.add(day.date);
    }
    for (const date of expected) if (!seen.has(date)) errors.push(`${date}: missing`);
  }

  file.days.forEach((day: Day) => checkDay(day, day.date ?? day.puzzleId, errors));

  // ponytail: exact normalized text only; add a category-level near-duplicate
  // rule if reviewers keep catching rewordings by hand.
  if (file.kind === "month") {
    const history = [...past];
    for (const day of [...file.days].sort((a, b) => a.date.localeCompare(b.date))) {
      let cutoff = day.date;
      for (let i = 0; i < 60; i++) cutoff = previousDate(cutoff);
      for (const prompt of day.prompts) {
        const text = normalize(prompt.text);
        const repeat = history.find((p) => p.date >= cutoff && p.date < day.date && normalize(p.text) === text);
        if (repeat) errors.push(`${day.date} prompt ${prompt.id}: repeats the ${repeat.date} prompt`);
      }
      for (const prompt of day.prompts) history.push({ date: day.date, text: prompt.text });
    }
  }

  return { file, errors };
}
