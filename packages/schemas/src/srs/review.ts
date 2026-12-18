import { z } from "zod"

import { idSchema } from "../content/id"
import { cardProgressSchema } from "./progress"

/**
 * How a card went, in LingoBlack's terms: core's `ReviewOutcome`. Stable codes,
 * not copy; apps map them to labels ("Got it", "I wasn't sure", …).
 */
export const reviewOutcomeSchema = z.enum([
  "missed",
  "tough",
  "got_it",
  "easy",
  "known",
])

export type ReviewOutcomeData = z.infer<typeof reviewOutcomeSchema>

/**
 * How the word was tested: core's `Exercise` (#245). Every exercise rates the
 * same progress; the log keeps which one, in case directions split (#137).
 */
export const exerciseSchema = z.enum([
  "meaning-typed",
  "listening-flip",
  "term-typed",
  "picture-flip",
  "meaning-choice",
  "term-choice",
])

export type ExerciseData = z.infer<typeof exerciseSchema>

/** Core's `SpellingDifferenceKind`: what kind of slip a spelling difference is (#147). */
export const spellingErrorSchema = z.enum([
  "letters",
  "accent",
  "case",
  "punctuation",
  "spacing",
])

export type SpellingErrorData = z.infer<typeof spellingErrorSchema>

/**
 * Core's `SpellingCheck`: how a recalled word typed in the learning language was spelled.
 * `strict`: case, punctuation and spacing were checked too. `errors`: each kind of slip once.
 */
export const spellingCheckSchema = z.object({
  strict: z.boolean(),
  errors: z
    .array(spellingErrorSchema)
    .max(spellingErrorSchema.options.length)
    .refine((errors) => new Set(errors).size === errors.length, {
      error: "Each kind of slip once",
    })
    .readonly(),
})

export type SpellingCheckData = z.infer<typeof spellingCheckSchema>

/**
 * One finished review: what happened, never the result. The server schedules
 * with core's `applyOutcome`, so a client can't send a made-up due date.
 */
export const reviewSubmissionSchema = z.object({
  /** Made by the client, so a retried request isn't counted twice. */
  reviewId: z.uuid(),
  cardId: idSchema,
  outcome: reviewOutcomeSchema,
  /** A client from before #245 sends none: it only had the typing card. */
  exercise: exerciseSchema.default("meaning-typed"),
  /** When the learner settled the outcome, UTC ISO 8601. */
  reviewedAt: z.iso.datetime(),
  /**
   * Response time in milliseconds; `null` when unknown. The session reducer
   * caps it with core's `capElapsedMs`, and the server caps it again.
   */
  durationMs: z.int().nonnegative().nullable(),
  /**
   * How the word was spelled; `null` when it wasn't typed in the learning language, or not
   * recalled. A client from before #147 sends none. A strict check also rates the spelling track.
   */
  spelling: spellingCheckSchema.nullable().default(null),
})

export type ReviewSubmission = z.infer<typeof reviewSubmissionSchema>

// Above a real session (the app sends one review a request), and about 600 D1
// rows written at most. See docs/security.md, "The database's limits" (#182).
export const MAX_REVIEWS_PER_REQUEST = 100

/**
 * A batch of reviews, oldest first, applied in order. A missed word comes back
 * in the same session, so one card can appear more than once.
 */
export const submitReviewsRequestSchema = z.object({
  reviews: z
    .array(reviewSubmissionSchema)
    .nonempty()
    .max(MAX_REVIEWS_PER_REQUEST),
  /**
   * The learner who made these reviews. When it is not the session's, as in a
   * tab left open across a sign-out and a new sign-in, nothing is saved.
   */
  learnerId: z.string().min(1).max(64).optional(),
})

export type SubmitReviewsRequest = z.infer<typeof submitReviewsRequestSchema>

/**
 * Each named card's progress after its reviews. An already-recorded review
 * changes nothing, but its card's progress still comes back.
 */
export const submitReviewsResponseSchema = z.object({
  progress: z.array(cardProgressSchema),
})

export type SubmitReviewsResponse = z.infer<typeof submitReviewsResponseSchema>

/**
 * How many more reviews the viewer may save, out of the API's daily budget
 * (#182), and when the whole budget is back. Shown near the end of it (#231).
 */
export const reviewBudgetSchema = z.object({
  remaining: z.int().nonnegative(),
  /** UTC ISO 8601. `null` while none of it is spent. */
  resetsAt: z.iso.datetime().nullable(),
})

export type ReviewBudget = z.infer<typeof reviewBudgetSchema>
