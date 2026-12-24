import {
  submitReviewsRequestSchema,
  type ReviewBudget,
  type SubmitReviewsResponse,
} from "@workspace/schemas/srs/review"
import { withCourseSettings } from "@workspace/schemas/api/course-settings"
import { Hono } from "hono"

import { database, type Database } from "../db/client"
import { studyableCourseIdsByCard } from "../db/content"
import { progressForCards } from "../db/progress"
import { spellingProgress } from "../db/schema"
import { recordedReviewIds, saveReviews } from "../db/reviews"
import { courseSettingsByCourse } from "../db/course-settings"
import { readSettings } from "../db/settings"
import type { AppEnv } from "../env"
import { errorResponse } from "../lib/errors"
import {
  consume,
  giveBack,
  learnerKey,
  limitRequests,
  refusal,
  standing,
} from "../lib/rate-limit"
import { applyReviews } from "../lib/review-batch"
import { validate } from "../lib/validate"
import { requireViewer, viewerId } from "../lib/viewer"

/** Mounted at `/api/reviews`. */
export const reviewRoutes = new Hono<AppEnv>()

// Every route here is one learner's data, so each needs a session.
reviewRoutes.use(requireViewer)

/**
 * The app sends one request per word, so a fast learner sends about 30 a
 * minute. An address allows a classroom of them behind one network.
 */
export const REVIEW_LIMITS = {
  perLearner: { windowSeconds: 60, max: 60 },
  perAddress: { windowSeconds: 60, max: 1_200 },
}

reviewRoutes.use(limitRequests("reviews", REVIEW_LIMITS))

/**
 * Reviews one learner may save in a day, about 10% of the account's daily D1
 * writes on Workers Free. See docs/security.md, "The database's limits" (#182).
 */
export const REVIEW_BUDGET = { windowSeconds: 24 * 60 * 60, max: 1_000 }

/** What is left of a learner's daily budget, for the dashboard (#231). */
export async function reviewBudget(
  db: Database,
  userId: string,
  now: Date
): Promise<ReviewBudget> {
  const { remaining, resetsAt } = await standing(
    db,
    learnerKey("reviews-daily", userId),
    REVIEW_BUDGET,
    now.getTime()
  )
  return {
    remaining,
    resetsAt: resetsAt === null ? null : new Date(resetsAt).toISOString(),
  }
}

reviewRoutes.post(
  "/",
  validate("json", submitReviewsRequestSchema),
  async (c) => {
    const db = database(c.env.DB)
    // The server's clock, never the client's (see lib/review-batch.ts).
    const now = new Date()
    const userId = viewerId(c)
    const { reviews, learnerId } = c.req.valid("json")
    // Made by someone who has since signed out here: never theirs to save
    // under this account. The app forgets them (use-save-reviews.ts).
    if (learnerId !== undefined && learnerId !== userId) {
      return errorResponse(c, "UNAUTHORIZED")
    }
    const cardIds = [...new Set(reviews.map((review) => review.cardId))]

    // Only a strict check rates the spelling track, so most requests never read it.
    const strictlySpelled = [
      ...new Set(
        reviews
          .filter((review) => review.spelling?.strict === true)
          .map((review) => review.cardId)
      ),
    ]
    const [courseOf, saved, recorded, settings, settingsFor, savedSpelling] =
      await Promise.all([
        studyableCourseIdsByCard(db, userId, cardIds),
        progressForCards(db, userId, cardIds),
        recordedReviewIds(
          db,
          userId,
          reviews.map((review) => review.reviewId)
        ),
        readSettings(db, userId),
        courseSettingsByCourse(db, userId),
        strictlySpelled.length === 0
          ? []
          : progressForCards(db, userId, strictlySpelled, spellingProgress),
      ])
    // One unknown card refuses the whole request, so nothing is half saved. A
    // card in a draft the viewer never added counts as unknown (#174).
    if (courseOf.size !== cardIds.length) return errorResponse(c, "NOT_FOUND")

    // A request sent twice names the same review ids. Each review counts
    // once: skip the ones already recorded, and a repeat inside this request.
    const seen = new Set(recorded)
    const fresh = reviews.filter((review) => {
      if (seen.has(review.reviewId)) return false
      seen.add(review.reviewId)
      return true
    })

    // Only reviews this request saves count, so a retry costs nothing. The
    // budget is spent before saving: a refusal saves none of the request.
    if (fresh.length > 0) {
      const budget = await consume(
        db,
        learnerKey("reviews-daily", userId),
        REVIEW_BUDGET,
        now.getTime(),
        fresh.length
      )
      // Named, so the app ends the session calmly instead of retrying (#231).
      const refused = refusal(c, [budget], "daily_reviews")
      if (refused !== null) return refused
    }

    // Scheduled for the desired retention when it arrives (#133): the card's course's own, if changed (#315).
    // The spelling track uses the same goal.
    const applied = applyReviews(
      saved,
      fresh,
      now,
      (cardId) => {
        const courseId = courseOf.get(cardId)
        return {
          desiredRetention: (courseId === undefined
            ? settings
            : withCourseSettings(settings, settingsFor(courseId))
          ).desiredRetention,
        }
      },
      savedSpelling
    )
    // Studying a course adds it to the dashboard. Only fresh reviews count,
    // so a retried old request never brings back a course the learner removed.
    const studied = new Set(
      applied.progress.flatMap((card) => courseOf.get(card.cardId) ?? [])
    )
    let latest = [...saved, ...applied.progress]
    try {
      await saveReviews(
        db,
        userId,
        applied.recorded,
        applied.progress,
        now,
        [...studied],
        applied.spelling
      )
    } catch (error) {
      // Nothing of this request was saved, so it gives its budget back. When a
      // copy sent at the same moment saved every review first, answer as a repeat.
      if (fresh.length === 0) throw error
      const freshIds = fresh.map((review) => review.reviewId)
      await giveBack(db, learnerKey("reviews-daily", userId), fresh.length)
      const savedSince = await recordedReviewIds(db, userId, freshIds)
      if (savedSince.size !== fresh.length) throw error
      latest = await progressForCards(db, userId, cardIds)
    }

    // Every card the request named, reviewed just now or already recorded.
    const after = new Map(latest.map((card) => [card.cardId, card]))
    const body: SubmitReviewsResponse = {
      progress: cardIds.flatMap((cardId) => after.get(cardId) ?? []),
    }
    return c.json(body)
  }
)
