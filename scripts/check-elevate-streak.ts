import assert from "node:assert/strict";

import { copy, trigger } from "@/lib/elevate/emails";
import { mood } from "@/lib/elevate/mood";
import { offerFor } from "@/lib/elevate/offer";
import { addDays, EMPTY, record, settle, sgToday, type Settled, type StreakState } from "@/lib/elevate/streak";

const run = (days: [string, "rendition" | "check" | "review"][], rest: number[] = [], start: StreakState = EMPTY) =>
  days.reduce((s, [d, k]) => record(s, d, k, rest).state, start);

// Singapore midnight: 23:59 SGT and 00:01 SGT are two days.
assert.equal(sgToday(new Date("2026-03-01T15:59:00Z")), "2026-03-01");
assert.equal(sgToday(new Date("2026-03-01T16:01:00Z")), "2026-03-02");
assert.equal(run([[sgToday(new Date("2026-03-01T15:59:00Z")), "check"], [sgToday(new Date("2026-03-01T16:01:00Z")), "check"]]).current, 2);

// Month end and a leap day are consecutive days.
assert.equal(run([["2028-02-28", "check"], ["2028-02-29", "check"], ["2028-03-01", "check"]]).current, 3);
assert.equal(run([["2026-01-31", "check"], ["2026-02-01", "check"]]).current, 2);

// Double submission in one day counts once.
assert.equal(run([["2026-03-03", "check"], ["2026-03-03", "rendition"], ["2026-03-03", "review"]]).current, 1);

// Freezes: one each Monday, capped at two, spent silently on a missed day.
// 2026-03-02 is a Monday.
const twoMondays = run([["2026-03-01", "check"], ["2026-03-02", "check"], ["2026-03-08", "check"], ["2026-03-09", "check"]]);
// 3 March spends the Monday freeze, 4 March breaks; 8 March starts again; Monday 9 March grants a new one.
assert.equal(twoMondays.current, 2);
assert.equal(twoMondays.ashesValue, 2);
assert.equal(twoMondays.freezes, 1);
const capped = run([["2026-03-01", "check"], ["2026-03-02", "check"], ...Array.from({ length: 20 }, (_, i) => [`2026-03-${String(i + 3).padStart(2, "0")}`, "check"] as [string, "check"])]);
assert.equal(capped.freezes, 2, "three Mondays still leave two freezes");
assert.equal(capped.current, 22);
const frozen = settle({ ...capped }, "2026-03-24");
assert.equal(frozen.freezesSpent, 1);
assert.equal(frozen.current, 22);
assert.equal(frozen.freezes, 1);

// Rest days neither break nor extend. 2026-03-07 is a Saturday (6).
const rest = run([["2026-03-05", "check"], ["2026-03-06", "check"], ["2026-03-08", "check"]], [6]);
assert.equal(rest.current, 3);
assert.equal(rest.freezes, 0, "no freeze spent on a rest day");
assert.equal(run([["2026-03-06", "check"], ["2026-03-07", "check"]], [6]).current, 1, "activity on a rest day does not extend");

// Ashes: a 12-day streak breaks; a review within 7 days restores 12.
const twelve = run(Array.from({ length: 12 }, (_, i) => [`2026-04-${String(i + 1).padStart(2, "0")}`, "check"] as [string, "check"]));
assert.equal(twelve.current, 12);
const broken = settle(twelve, "2026-04-20");
assert.ok(broken.broke && broken.current === 0 && broken.ashesValue === 12);
assert.equal(record(twelve, "2026-04-18", "review").state.current, 12, "rekindled five days after the break");
assert.equal(record(twelve, "2026-04-18", "check").state.current, 1, "only a review session rekindles");

// Too late: nine days after the break, a new streak starts and 12 becomes a past life.
// Two freezes carry it to 14 April, so it breaks on 15 April; 25 April is ten days later.
const late = record(twelve, "2026-04-25", "review");
assert.equal(late.state.current, 1);
assert.ok(late.newStreak);
assert.deepEqual(late.state.pastLives, [12]);
assert.equal(late.state.longest, 12);
assert.equal(late.state.rebornOn, "2026-04-25");

console.log("check-elevate-streak: midnight, month ends, leap day, freezes, rest days, ashes and rekindle passed");

// Mood.
const m = (lastActive: string | null, extra: Partial<Parameters<typeof mood>[0]> = {}) =>
  mood({ streak: { current: 3, lastActive, rebornOn: null }, today: "2026-05-10", tone: "gentle", ...extra });
assert.equal(m("2026-05-10"), "glowing");
assert.equal(mood({ streak: { current: 9, lastActive: "2026-05-10", rebornOn: null }, today: "2026-05-10", tone: "gentle" }), "blazing");
assert.equal(m("2026-05-09"), "waiting");
assert.equal(m("2026-05-08", { freezeSpent: true }), "sulking");
assert.equal(m("2026-05-07"), "sad");
assert.equal(m("2026-05-05"), "sad", "a Gentle learner away five days is sad, not dramatic");
assert.equal(m("2026-05-05", { tone: "cheeky" }), "dramatic");
assert.equal(m("2026-05-01"), "ashes");
assert.equal(m("2026-05-10", { streak: { current: 1, lastActive: "2026-05-10", rebornOn: "2026-05-10" } }), "reborn");
assert.equal(m("2026-05-10", { milestoneToday: true }), "proud");
console.log("check-elevate-streak: moods passed");

// Behaviour-versus-preference offer.
const sorted = new Date("2026-05-01T00:00:00Z");
const day15 = new Date("2026-05-16T00:00:00Z");
assert.equal(offerFor({ class: "scribe", sortedAt: sorted, offerAt: null }, [["builder"], ["builder", "scribe"], ["builder"]], day15), "builder");
assert.equal(offerFor({ class: "scribe", sortedAt: sorted, offerAt: null }, [["builder"], ["builder"], ["builder"]], new Date("2026-05-10T00:00:00Z")), null, "not before 14 days");
assert.equal(offerFor({ class: "scribe", sortedAt: sorted, offerAt: day15 }, [["builder"], ["builder"], ["builder"]], day15), null, "only once");
assert.equal(offerFor({ class: "scribe", sortedAt: sorted, offerAt: null }, [["scribe"], ["scribe", "builder"], ["builder"]], day15), null, "own class still leads");
console.log("check-elevate-streak: offer passed");

// Email triggers.
const st = (lastActive: string, extra: Partial<Settled> = {}): Settled => ({ ...EMPTY, current: 4, lastActive, freezesSpent: 0, broke: false, ...extra });
const T = "2026-05-13"; // a Wednesday
assert.equal(trigger(st("2026-05-12"), T, "gentle", 2), "waiting");
assert.equal(trigger(st("2026-05-11", { freezesSpent: 1 }), T, "gentle", 2), "sulking");
assert.equal(trigger(st("2026-05-10"), T, "gentle", 2), "sad");
assert.equal(trigger(st("2026-05-08"), T, "gentle", 0), null, "no dramatic for Gentle");
assert.equal(trigger(st("2026-05-08"), T, "cheeky", 0), "dramatic");
assert.equal(trigger(st("2026-05-06"), T, "gentle", 0), "ashes");
assert.equal(trigger(st("2026-04-22"), T, "gentle", 0), "long");
for (const away of [8, 14, 22, 30]) assert.equal(trigger(st(addDays(T, -away)), T, "gentle", 0), null, `silent at ${away} days`);
assert.equal(trigger(st(T, { rebornOn: T }), T, "gentle", 1), "reborn");
assert.equal(trigger(st("2026-05-16"), "2026-05-17", "gentle", 3), "weekly", "Sunday, active this week");
assert.equal(trigger(st("2026-05-12"), T, "off", 2), null);
for (const t of ["waiting", "sulking", "sad", "dramatic", "ashes", "long", "reborn", "weekly"] as const) {
  for (const tone of ["gentle", "cheeky"] as const) {
    const c = copy(t, tone, { streak: 5, days: 4, ideas: 2 });
    if (t === "dramatic" && tone === "gentle") continue;
    assert.ok(c.subject && c.line && c.alt, `${t}/${tone} has copy`);
    assert.ok(!/\b(lazy|fail(ed|ure)?|disappoint|punish|delete|lose|lost|others|everyone else|behind)\b/i.test(c.subject + c.line), `${t}/${tone} stays kind`);
  }
}
assert.equal(copy("waiting", "gentle", { streak: 5, days: 0, ideas: 0 }).subject, "Five minutes keeps day 6 alive");
console.log("check-elevate-streak: email triggers and copy passed");
