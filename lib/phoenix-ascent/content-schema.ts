/**
 * The reviewed content file format, schema version 1. Shared by the
 * validator, the publish script and the server loader.
 */
import { z } from "zod";

import { ROUND_SECONDS } from "./date";
import { PROMPTS_PER_DAY, SCORING_VERSION, TIER_IDS } from "./scoring";

export const answerSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(60),
  label: z.string().min(1).max(60),
  aliases: z.array(z.string().min(1).max(60)).max(20).default([]),
  tier: z.enum(TIER_IDS),
  explanation: z.string().min(10).max(240),
  sources: z.array(z.url()).min(1).max(3),
});

export const promptSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(60),
  text: z.string().min(10).max(120),
  scope: z.string().min(10).max(240),
  topic: z.string().min(2).max(30),
  durationSeconds: z.literal(ROUND_SECONDS),
  answers: z.array(answerSchema).min(1).max(2000),
});

const dayBase = z.object({
  puzzleId: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(40),
  version: z.number().int().min(1),
  scoringVersion: z.literal(SCORING_VERSION),
  /** One idea to look up after playing, shown on the results page. */
  learnMore: z.string().min(10).max(240).optional(),
  prompts: z.array(promptSchema).length(PROMPTS_PER_DAY),
});

export const monthDaySchema = dayBase.extend({ date: z.iso.date() });

const review = z.object({ reviewer: z.string().min(1), reviewedAt: z.iso.date() });

const common = {
  schemaVersion: z.literal(1),
  timezone: z.literal("Asia/Singapore"),
  status: z.enum(["draft", "reviewed"]),
  review: review.optional(),
};

export const monthFileSchema = z.object({
  ...common,
  kind: z.literal("month"),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  days: z.array(monthDaySchema),
});

export const reserveFileSchema = z.object({
  ...common,
  kind: z.literal("reserve"),
  days: z.array(dayBase).min(7),
});

export const contentFileSchema = z.discriminatedUnion("kind", [monthFileSchema, reserveFileSchema]);

export type Answer = z.infer<typeof answerSchema>;
export type Prompt = z.infer<typeof promptSchema>;
export type Day = z.infer<typeof dayBase> & { date?: string };
export type ContentFile = z.infer<typeof contentFileSchema>;
