import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { ClassId, Modifiers } from "@/lib/elevate/classes";
import type { Pack } from "@/lib/elevate/pack-schema";
import type { Language } from "@/lib/languages";
import type { Signature } from "@/lib/problems/signature";

// A named group of problems, e.g. "Coding Night 1" or "Recursion warm-up".
// Exactly one set (or one unassigned problem) is active at a time; that is what
// participants can open.
export const problemSets = pgTable("problem_sets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  order: integer("order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const problems = pgTable(
  "problems",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    // Null means the problem stands on its own and can be activated by itself.
    setId: uuid("set_id").references(() => problemSets.id, { onDelete: "set null" }),
    difficulty: text("difficulty").notNull(),
    statementMd: text("statement_md").notNull(),
    // 5000ms, not 3000: Java spends roughly 2.7s of the budget starting the JVM
    // before a participant's code runs. Must stay at or under MAX_RUN_TIMEOUT_MS.
    timeLimitMs: integer("time_limit_ms").notNull().default(5000),
    memoryLimitKb: integer("memory_limit_kb").notNull().default(131072),
    // Starter code keyed by language; a missing language falls back to an empty editor.
    signature: jsonb("signature").$type<Signature>().notNull(),
    starterCode: jsonb("starter_code")
      .$type<Partial<Record<Language, string>>>()
      .notNull()
      .default({}),
    points: integer("points").notNull().default(100),
    visibleFrom: timestamp("visible_from", { withTimezone: true }),
    order: integer("order").notNull().default(0),
    // Archived problems are hidden from the console and from participants but
    // keep every submission and run: the alternative to deleting history.
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("problems_slug_idx").on(t.slug)],
);

export const testCases = pgTable(
  "test_cases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    stdin: text("stdin").notNull(),
    expectedStdout: text("expected_stdout").notNull(),
    isSample: boolean("is_sample").notNull().default(false),
    order: integer("order").notNull().default(0),
  },
  (t) => [index("test_cases_problem_idx").on(t.problemId)],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    language: text("language").$type<Language>().notNull(),
    source: text("source").notNull(),
    status: text("status").notNull(),
    runtimeMs: integer("runtime_ms").notNull().default(0),
    passedCount: integer("passed_count").notNull().default(0),
    totalCount: integer("total_count").notNull().default(0),
    score: integer("score").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("submissions_user_problem_idx").on(t.userId, t.problemId)],
);

// Every Run click: when, on what, and how the sample tests went. Kept forever,
// like submissions, so the results page can show a participant's full history.
// Source is not stored: runs are frequent and only their timing matters here.
export const runs = pgTable(
  "runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    language: text("language").$type<Language>().notNull(),
    status: text("status").notNull(),
    passedCount: integer("passed_count").notNull().default(0),
    totalCount: integer("total_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("runs_created_idx").on(t.createdAt)],
);

// Every timed session, recorded when its timer starts. `event_settings` holds
// only the live clock and forgets it when the timer is cleared; this is what
// the results page lists. `label` snapshots the set or problem name at the time.
export const eventSessions = pgTable("event_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
});

// Participants who joined without an account while AUTH_MODE_OVERRIDE=none.
// The id is what their signed cookie carries and what submissions key on.
export const guests = pgTable("guests", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Denormalised best-score-per-problem. The leaderboard aggregates this table
// rather than recomputing over `submissions`.
export const scores = pgTable(
  "scores",
  {
    userId: text("user_id").notNull(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    bestScore: integer("best_score").notNull(),
    firstSolvedAt: timestamp("first_solved_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemId] }),
    index("scores_problem_idx").on(t.problemId),
  ],
);

// Single-row table holding the live event clock, so an organiser can start or
// stop the countdown during a Coding Night without a redeploy. Always id 1.
// One row, one column. A real settings table can wait for a second setting.
export const eventSettings = pgTable("event_settings", {
  id: integer("id").primaryKey(),
  // The session window. `endsAt` null means no timer and the session stays
  // open; when it is set, the pair is a closed interval and the judge refuses
  // anything outside it.
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  // What participants can open right now. At most one of these is ever set;
  // both null means nothing is live. The pair is the single source of truth for
  // visibility, checked again in every judge route.
  activeSetId: uuid("active_set_id").references(() => problemSets.id, { onDelete: "set null" }),
  activeProblemId: uuid("active_problem_id").references(() => problems.id, { onDelete: "set null" }),
});

export type ProblemSet = typeof problemSets.$inferSelect;
export type Problem = typeof problems.$inferSelect;
export type TestCase = typeof testCases.$inferSelect;

/* ---------- WIT Elevate (el_*). Isolated: nothing here references other tables. ---------- */

// One row per learner, keyed by Clerk user id. Created when they first sort.
export const elProfiles = pgTable("el_profiles", {
  userId: text("user_id").primaryKey(),
  class: text("class").$type<ClassId>(),
  secondClass: text("second_class").$type<ClassId>(),
  modifiers: jsonb("modifiers").$type<Modifiers>(),
  guidance: text("guidance").$type<"more" | "less">(),
  quizVersion: integer("quiz_version"),
  sortedAt: timestamp("sorted_at", { withTimezone: true }),
  // Unticked by default: no email without an explicit opt-in.
  emailOptIn: boolean("email_opt_in").notNull().default(false),
  tone: text("tone").$type<"gentle" | "cheeky" | "off">().notNull().default("gentle"),
  // ISO weekday numbers (1 = Monday), at most two.
  restDays: jsonb("rest_days").$type<number[]>().notNull().default([]),
  // Opt-in to show the class name on the cohort card.
  showClass: boolean("show_class").notNull().default(false),
  // The class before the last switch, so a switch can be undone.
  previousClass: text("previous_class").$type<ClassId>(),
  // When the 14-day behaviour offer was shown (it is shown once).
  offerAt: timestamp("offer_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Private engagement signals: one-tap survey answers. Never shown to anyone else.
export const elSignals = pgTable(
  "el_signals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(),
    ref: text("ref"),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("el_signals_user_idx").on(t.userId)],
);

// Every sorting run, kept for fairness monitoring and deletable on request.
// Never rewritten: a new bank version only affects new rows.
export const elQuizSessions = pgTable(
  "el_quiz_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    bankVersion: integer("bank_version").notNull(),
    answers: jsonb("answers").$type<Record<string, string>>().notNull(),
    scores: jsonb("scores").$type<Record<ClassId, number>>().notNull(),
    result: text("result").$type<ClassId>().notNull(),
    // Set when the learner picked a different class on the reveal screen.
    overriddenTo: text("overridden_to").$type<ClassId>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("el_quiz_sessions_user_idx").on(t.userId)],
);

// Published course packs. Immutable: a correction is a new version.
export const elCourseVersions = pgTable(
  "el_course_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    version: integer("version").notNull(),
    hash: text("hash").notNull(),
    content: jsonb("content").$type<Pack>().notNull(),
    reviewer: text("reviewer").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("el_course_versions_slug_version_idx").on(t.slug, t.version)],
);

// Which version a learner is on. They stay on it until their current unit ends.
export const elEnrolments = pgTable(
  "el_enrolments",
  {
    userId: text("user_id").notNull(),
    slug: text("slug").notNull(),
    versionId: uuid("version_id").notNull().references(() => elCourseVersions.id),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.slug] })],
);

export const elProgress = pgTable(
  "el_progress",
  {
    userId: text("user_id").notNull(),
    versionId: uuid("version_id").notNull().references(() => elCourseVersions.id),
    nodeId: text("node_id").notNull(),
    // open | done | gold. Locked is derived from prerequisites, never stored.
    state: text("state").$type<"open" | "done" | "gold">().notNull().default("open"),
    renditionsDone: jsonb("renditions_done").$type<ClassId[]>().notNull().default([]),
    // Furthest second reached, per video resource id.
    videoMax: jsonb("video_max").$type<Record<string, number>>().notNull().default({}),
    // Ticked lab step ids.
    labSteps: jsonb("lab_steps").$type<string[]>().notNull().default([]),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.versionId, t.nodeId] })],
);

export const elAttempts = pgTable(
  "el_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    versionId: uuid("version_id").notNull().references(() => elCourseVersions.id),
    itemId: text("item_id").notNull(),
    correct: boolean("correct").notNull(),
    response: jsonb("response").notNull(),
    hinted: boolean("hinted").notNull().default(false),
    ms: integer("ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("el_attempts_user_item_idx").on(t.userId, t.itemId)],
);

// One saved dashboard per learner, class and breakpoint. Other classes' layouts are kept.
export const elLayouts = pgTable(
  "el_layouts",
  {
    userId: text("user_id").notNull(),
    class: text("class").$type<ClassId>().notNull(),
    breakpoint: text("breakpoint").notNull(),
    layout: jsonb("layout").$type<{ i: string; x: number; y: number; w: number; h: number }[]>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.class, t.breakpoint] })],
);

// Append-only XP log. The unique key makes a double submit pay once; totals are derived.
export const elXpEvents = pgTable(
  "el_xp_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(),
    ref: text("ref").notNull(),
    amount: integer("amount").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("el_xp_events_user_kind_ref_idx").on(t.userId, t.kind, t.ref)],
);

// Dates are Singapore calendar days as YYYY-MM-DD text.
export const elStreaks = pgTable("el_streaks", {
  userId: text("user_id").primaryKey(),
  current: integer("current").notNull().default(0),
  longest: integer("longest").notNull().default(0),
  lastActive: text("last_active"),
  freezes: integer("freezes").notNull().default(0),
  ashesValue: integer("ashes_value").notNull().default(0),
  ashesAt: text("ashes_at"),
  // Streaks that burned out more than 7 days ago, kept for the profile.
  pastLives: jsonb("past_lives").$type<number[]>().notNull().default([]),
  // The day the learner came back after ashes (drives the `reborn` mood).
  rebornOn: text("reborn_on"),
  goal: integer("goal"),
});

// One ts-fsrs card per answered item.
export const elReviews = pgTable(
  "el_reviews",
  {
    userId: text("user_id").notNull(),
    itemId: text("item_id").notNull(),
    versionId: uuid("version_id").notNull().references(() => elCourseVersions.id),
    card: jsonb("card").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemId] }), index("el_reviews_user_due_idx").on(t.userId, t.dueAt)],
);

// One row per email sent. Unique on user and Singapore day: a retried cron run cannot send twice.
export const elEmailLog = pgTable(
  "el_email_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    template: text("template").notNull(),
    mood: text("mood").notNull(),
    day: text("day").notNull(),
    providerId: text("provider_id"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("el_email_log_user_day_idx").on(t.userId, t.day)],
);

// Latest result of the weekly oEmbed re-check, per course and video resource.
export const elLinkChecks = pgTable(
  "el_link_checks",
  {
    slug: text("slug").notNull(),
    resourceId: text("resource_id").notNull(),
    url: text("url").notNull(),
    ok: boolean("ok").notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.slug, t.resourceId] })],
);

// One note per node (created on first keystroke) plus free notes (node_id null). Private to the author.
export const elNotes = pgTable(
  "el_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    slug: text("slug"),
    nodeId: text("node_id"),
    title: text("title").notNull().default(""),
    doc: jsonb("doc").$type<unknown[]>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("el_notes_user_idx").on(t.userId), uniqueIndex("el_notes_user_node_idx").on(t.userId, t.slug, t.nodeId)],
);
