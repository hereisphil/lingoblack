import { z } from "zod"

import { languageTagSchema } from "../locale/language-tag"
import { timeZoneSchema } from "../locale/time-zone"
import { reviewBudgetSchema } from "../srs/review"

/** The query string of `GET /api/history`. */
export const historyQuerySchema = z.object({
  timeZone: timeZoneSchema.default("UTC"),
})

export type HistoryQuery = z.infer<typeof historyQuerySchema>

const calendarDate = z.iso.date()
const count = z.int().nonnegative()

/** Checks with each kind of slip: core's `SpellingDifferenceKind` codes. */
const spellingSlipsSchema = z.object({
  letters: count,
  accent: count,
  case: count,
  punctuation: count,
  spacing: count,
})

/** How the viewer spells one language (#147): core's `SpellingStats`, last 30 days. */
export const spellingStatsSchema = z.object({
  /** The learning language's subtag, a tag of its own: `es` for `es` and `es-419` courses alike. */
  learningLanguage: languageTagSchema,
  /** Words typed in the language, recalled, and checked. */
  checked: count,
  /** Of those, with no slip the check could see. */
  exact: count,
  slips: spellingSlipsSchema,
})

export type SpellingStatsData = z.infer<typeof spellingStatsSchema>

/**
 * `GET /api/history`: the viewer's study history from their review log, in
 * their time zone. `@workspace/core`'s `summarizeHistory` works it out.
 */
export const studyHistorySchema = z.object({
  /** Words per day studied counts toward. */
  dailyGoal: count,
  /** Today and the six days before it, oldest first. */
  days: z
    .array(
      z.object({
        /** "YYYY-MM-DD", where the viewer is. */
        date: calendarDate,
        /** Different words studied or reviewed that day. */
        wordsStudied: count,
      })
    )
    .readonly(),
  /** Days of study, docs/product.md, "Days of study". */
  daysOfStudy: count,
  /** Reviews remembered over the last 30 days, 0 to 100. `null` before any. */
  retentionPercent: z.int().min(0).max(100).nullable(),
  /** Different words met for the first time this calendar month. */
  newWordsThisMonth: count,
  /** Reviews left to save today, so the dashboard can warn near the end (#231). */
  reviewBudget: reviewBudgetSchema,
  /** Spelling by language, most checked first (#147). Empty before any word is typed in its language. */
  spelling: z.array(spellingStatsSchema).readonly().default([]),
})

export type StudyHistoryData = z.infer<typeof studyHistorySchema>
