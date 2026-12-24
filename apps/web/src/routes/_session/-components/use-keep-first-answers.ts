import { useEffect, useRef } from "react"
import type { SessionReview } from "@workspace/core/study/session-reducer"
import { keepFirstAnswers } from "@/lib/first-answers"
import { newReviewId } from "./use-save-reviews"

/**
 * Keeps a visitor's answers in this browser as each settles (#387). `courseId` is `null` for a learner, whose
 * answers are sent instead. Each id is made here and stored with its answer, so the API saves it once.
 */
export function useKeepFirstAnswers(
  courseId: string | null,
  reviews: readonly SessionReview[]
): void {
  const ids = useRef(new WeakMap<SessionReview, string>())
  useEffect(() => {
    // Nothing answered yet: what an earlier round left stays until this one has an answer to replace it.
    if (courseId === null || reviews.length === 0) return
    keepFirstAnswers(
      courseId,
      reviews.map((review) => {
        const reviewId = ids.current.get(review) ?? newReviewId()
        ids.current.set(review, reviewId)
        return { ...review, reviewId }
      })
    )
  }, [courseId, reviews])
}
