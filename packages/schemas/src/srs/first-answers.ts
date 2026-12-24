import { z } from "zod"

import { idSchema } from "../content/id"
import { MAX_REVIEWS_PER_REQUEST, reviewSubmissionSchema } from "./review"

/** How long a visitor's first answers wait in their browser (#387): longer than a confirmation link's hour. */
export const FIRST_ANSWERS_MAX_AGE_MS = 3 * 60 * 60 * 1000

/**
 * One answer from a visitor's first words (#387), as their browser keeps it: what `POST /api/reviews`
 * needs and no more. Never what they typed, and not how they spelled it.
 */
const firstAnswerSchema = reviewSubmissionSchema
  .pick({
    reviewId: true,
    cardId: true,
    outcome: true,
    exercise: true,
    reviewedAt: true,
    durationMs: true,
  })
  .strict()

export type FirstAnswer = z.infer<typeof firstAnswerSchema>

/**
 * A visitor's first answers, read back from `localStorage` through this. One round of one course,
 * oldest first, small enough for one request so the gaps between the answers are kept.
 */
export const firstAnswersSchema = z.strictObject({
  courseId: idSchema,
  answers: z.array(firstAnswerSchema).nonempty().max(MAX_REVIEWS_PER_REQUEST),
  /** The new account they belong to, set once there is one. Until then they are a visitor's. */
  learnerId: z.string().min(1).max(64).optional(),
})

export type FirstAnswers = z.infer<typeof firstAnswersSchema>
