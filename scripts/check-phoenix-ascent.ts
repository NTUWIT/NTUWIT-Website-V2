// Pure-logic checks for Phoenix Ascent: matching, scoring, dates, content
// validation and signing. Also validates every file in content/phoenix-ascent.
// Run: yarn check:phoenix-ascent
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { Prompt } from "@/lib/phoenix-ascent/content-schema";
import { datesInMonth, nextReset, previousDate, sgtDate } from "@/lib/phoenix-ascent/date";
import { match, normalize, osaDistance } from "@/lib/phoenix-ascent/match";
import { altitudeFor, MAX_ALTITUDE, pointsFor, realmFor, TIERS } from "@/lib/phoenix-ascent/scoring";
import { sign, verify } from "@/lib/phoenix-ascent/sign";
import { validateContent } from "@/lib/phoenix-ascent/validate";

/* ---------- normalize ---------- */

assert.equal(normalize("  PYTHON   3 "), "python 3");
const symbols = ["C", "C++", "C#", ".NET", "F#", "==", "==="].map(normalize);
assert.equal(new Set(symbols).size, symbols.length, "symbol-sensitive names stay distinct");
assert.equal(normalize("ｐｙｔｈｏｎ"), "python", "NFKC folds full-width");
assert.equal(normalize("x".repeat(500)).length, 120, "input bounded");

/* ---------- osaDistance ---------- */

assert.equal(osaDistance("pyhton", "python"), 1, "transposition is one edit");
assert.equal(osaDistance("kitten", "sitting"), 3);
assert.equal(osaDistance("", "abc"), 3);

/* ---------- match ---------- */

const answer = (id: string, label: string, aliases: string[] = []) => ({
  id, label, aliases, tier: "treetop" as const, explanation: "An explanation.", sources: ["https://example.com"],
});
const languages: Prompt = {
  id: "languages", text: "Name a programming language.", scope: "Any programming language.", topic: "programming",
  durationSeconds: 20,
  answers: [
    answer("python", "Python", ["python3"]),
    answer("javascript", "JavaScript", ["JS"]),
    answer("java", "Java"),
    answer("c", "C"),
    answer("cpp", "C++"),
    answer("csharp", "C#"),
    answer("typescript", "TypeScript", ["TS"]),
    answer("haskell", "Haskell"),
    answer("pascal", "Pascal"),
    answer("javascriptcore", "JavaScriptCore"),
  ],
};
assert.deepEqual(match(languages, "python"), { kind: "exact", answerId: "python" });
assert.deepEqual(match(languages, "  PYTHON3 "), { kind: "exact", answerId: "python" });
assert.deepEqual(match(languages, "pyhton"), { kind: "suggest", answerId: "python" });
assert.deepEqual(match(languages, "js"), { kind: "exact", answerId: "javascript" }, "declared alias");
assert.deepEqual(match(languages, "Java"), { kind: "exact", answerId: "java" }, "Java stays Java");
assert.deepEqual(match(languages, "c"), { kind: "exact", answerId: "c" });
assert.deepEqual(match(languages, "c++"), { kind: "exact", answerId: "cpp" });
assert.deepEqual(match(languages, "c+"), { kind: "none" }, "punctuation is never fuzzy-corrected");
assert.deepEqual(match(languages, "cc"), { kind: "none" }, "short tokens are never fuzzy-corrected");
assert.deepEqual(match(languages, "Rust"), { kind: "none" }, "unlisted gets no invented rarity");
assert.deepEqual(match(languages, ""), { kind: "none" });
assert.deepEqual(match(languages, "javascrpitcore"), { kind: "suggest", answerId: "javascriptcore" }, "long name, distance 1");
assert.deepEqual(match(languages, "javascrptcor"), { kind: "suggest", answerId: "javascriptcore" }, "long name, distance 2");
assert.deepEqual(match(languages, "hazkel"), { kind: "none" }, "distance 2 not allowed below ten characters");
assert.deepEqual(match(languages, "jaba"), { kind: "suggest", answerId: "java" }, "four-letter names get distance 1");
assert.deepEqual(match(languages, "java script"), { kind: "exact", answerId: "javascript" }, "spaces never matter");
assert.deepEqual(match(languages, "type-script"), { kind: "exact", answerId: "typescript" }, "nor hyphens");
assert.deepEqual(match(languages, "java-scirpt"), { kind: "suggest", answerId: "javascript" }, "typo plus hyphen");
const noAlias: Prompt = { ...languages, answers: [answer("javascript", "JavaScript")] };
assert.deepEqual(match(noAlias, "js"), { kind: "none" }, "undeclared alias does not match");
// "pastal" is distance 1 from both "pascal" and "pastel": a tie suggests nothing.
const tie: Prompt = { ...languages, answers: [answer("pascal", "Pascal"), answer("pastel", "Pastel")] };
assert.deepEqual(match(tie, "pastal"), { kind: "none" }, "tied candidates ask the player to edit");
// An answer's own aliases never tie with each other.
const selfTie: Prompt = { ...languages, answers: [answer("postgres", "PostgreSQL", ["Postgres", "Postgre"])] };
assert.deepEqual(match(selfTie, "postgrse"), { kind: "suggest", answerId: "postgres" });

/* ---------- scoring ---------- */

assert.deepEqual(TIERS.map((t) => t.points), [10, 30, 60, 85, 100]);
assert.equal(pointsFor("cloud-nine"), 60);
assert.equal(altitudeFor(60), 600);
assert.equal(MAX_ALTITUDE, 7000);
assert.equal(realmFor(0).id, "courtyard");
assert.equal(realmFor(999).id, "courtyard");
assert.equal(realmFor(1000).id, "canopy");
assert.equal(realmFor(altitudeFor(260)).id, "cloud-gardens");
assert.equal(realmFor(5499).id, "storm-peaks");
assert.equal(realmFor(7000).id, "phoenix-summit");

/* ---------- dates ---------- */

assert.equal(sgtDate(new Date("2026-12-01T15:59:59Z")), "2026-12-01", "23:59:59 SGT");
assert.equal(sgtDate(new Date("2026-12-01T16:00:00Z")), "2026-12-02", "midnight SGT");
assert.equal(nextReset(new Date("2026-12-01T15:59:59Z")).toISOString(), "2026-12-01T16:00:00.000Z");
assert.equal(nextReset(new Date("2026-12-01T16:00:00Z")).toISOString(), "2026-12-02T16:00:00.000Z");
assert.equal(datesInMonth("2028-02").length, 29, "leap February");
assert.equal(datesInMonth("2027-02").length, 28);
assert.equal(datesInMonth("2026-11").length, 30);
assert.equal(datesInMonth("2026-12").at(-1), "2026-12-31");
assert.equal(previousDate("2027-03-01"), "2027-02-28");

/* ---------- signing ---------- */

const secret = "s".repeat(32);
const token = sign("identity", "pa_abc", secret)!;
assert.equal(verify("identity", token, secret), "pa_abc");
assert.equal(verify("suggest", token, secret), null, "purposes do not cross");
assert.equal(verify("identity", token, "t".repeat(32)), null, "other secret fails");
assert.equal(verify("identity", `${token}x`, secret), null, "tampered fails");
assert.equal(sign("identity", "pa_abc", "short"), null, "weak secret refused");

/* ---------- validateContent ---------- */

const prompt = (id: string, text = `Name a thing for ${id}.`) => ({ ...languages, id, text, answers: languages.answers.slice(0, 3) });
const day = (date: string, prompts = Array.from({ length: 7 }, (_, i) => prompt(`p${i}`, `Name a thing number ${i}.`))) => ({
  date, puzzleId: date, version: 1, scoringVersion: "editorial-v1", prompts,
});
const month = (days: unknown[], extra = {}) => ({
  schemaVersion: 1, kind: "month", timezone: "Asia/Singapore", status: "draft", month: "2027-02", days, ...extra,
});
const feb = datesInMonth("2027-02");
const uniqueDays = feb.map((d, n) => day(d, Array.from({ length: 7 }, (_, i) => prompt(`p${i}`, `Name a thing number ${n * 7 + i}.`))));
assert.deepEqual(validateContent(month(uniqueDays)).errors, [], "valid month");

const errorsOf = (raw: unknown) => validateContent(raw).errors.join("\n");
assert.match(errorsOf(month(uniqueDays.slice(1))), /2027-02-01: missing/);
assert.match(errorsOf(month([...uniqueDays, day("2027-02-29")])), /Invalid ISO date|not a date/, "Feb 29 2027 is not real");
assert.match(errorsOf(month(uniqueDays.map((d, i) => (i ? d : { ...d, prompts: d.prompts.slice(1) })))), /prompts/, "six prompts rejected");
assert.match(errorsOf(month(uniqueDays, { status: "reviewed" })), /review metadata/);
const collision = { ...prompt("p0", "Name a thing number 999."), answers: [answer("a", "Alpha", ["Al"]), answer("b", "Beta", ["al"])] };
assert.match(errorsOf(month([{ ...uniqueDays[0]!, prompts: [collision, ...uniqueDays[0]!.prompts.slice(1)] }, ...uniqueDays.slice(1)])), /alias "al" used by a and b/);
const leaky = { ...prompt("p0", "Name a language like Python."), answers: languages.answers.slice(0, 3) };
assert.match(errorsOf(month([{ ...uniqueDays[0]!, prompts: [leaky, ...uniqueDays[0]!.prompts.slice(1)] }, ...uniqueDays.slice(1)])), /"Python" appears in the prompt text/);
const repeat = validateContent(month(uniqueDays), [{ date: "2027-01-15", text: "Name a thing number 0." }]).errors;
assert.match(repeat.join("\n"), /repeats the 2027-01-15 prompt/, "60-day repeat");
assert.deepEqual(validateContent(month(uniqueDays), [{ date: "2026-11-01", text: "Name a thing number 0." }]).errors, [], "older than 60 days is fine");

/* ---------- content files ---------- */

const dir = join(process.cwd(), "content/phoenix-ascent");
for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const { errors } = validateContent(JSON.parse(readFileSync(join(dir, name), "utf8")));
  assert.deepEqual(errors, [], `${name} is valid`);
}

/* ---------- no answers in client bundles (after `next build`) ---------- */

const chunks = join(process.cwd(), ".next/static");
let bundles = "";
try {
  const walk = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".js") ? [join(d, e.name)] : []));
  bundles = walk(chunks).map((f) => readFileSync(f, "utf8")).join("\n");
} catch {
  console.log("no .next/static: skipped the bundle leak check (run after next build)");
}
if (bundles) {
  // A leak would ship whole content records, so look for each prompt's scope
  // line: our own wording, found nowhere else. (Explanations can't be used:
  // many quote MDN or Wikipedia, which Monaco's bundled docs also contain.)
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const { file } = validateContent(JSON.parse(readFileSync(join(dir, name), "utf8")));
    for (const p of file?.days.flatMap((d) => d.prompts) ?? []) {
      assert.ok(!bundles.includes(p.scope), `${name}: prompt ${p.id} found in a client bundle`);
    }
  }
}

console.log("phoenix-ascent checks passed");
