import { useEffect, useReducer, useRef } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { SessionReview } from "@workspace/core/study/session-reducer"
import {
  MAX_REVIEWS_PER_REQUEST,
  type ReviewSubmission,
} from "@workspace/schemas/srs/review"
import { ApiError } from "@/lib/api"
import { refetchAfterReviews, sessionQuery, submitReviews } from "@/lib/queries"

type SaveReviews = {
  /** Some reviews could not be saved, even after retrying. Never for a rate limit, which waits instead. */
  failed: boolean
  /**
   * Every review so far is saved, or nothing is being saved. Until then the
   * API still counts this session's new words as unseen (#258).
   */
  saved: boolean
  /** Tries the unsaved reviews again. */
  retry: () => void
  /**
   * The day's reviews ran out this session (#231). Unsaved ones save at the
   * reset; then it's `open` until the learner goes on.
   */
  limitReached: LimitStop | null
  /** Goes on with the session once studying is open again. */
  resume: () => void
  /** Reviews not saved yet. */
  unsaved: number
}

/** Where a session stands at the daily review limit (#231). */
export type LimitStop = {
  /** When saving opens again, in ms since 1970. `null` when the API didn't say. */
  opensAt: number | null
  /** The limit has reset and every answer is saved: studying can go on. */
  open: boolean
}

type Stop =
  { status: "studying" } | { status: "stopped"; opensAt: number | null }

const STUDYING: Stop = { status: "studying" }

/** How long to wait on a rate limit whose answer had no `Retry-After`. */
const RATE_LIMIT_WAIT_MS = 60_000

/** A version 4 UUID. randomUUID exists only on secure pages, and dev on the LAN is plain http. */
export function newReviewId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
  return [0, 4, 6, 8, 10]
    .map((start, i, starts) => hex.slice(start, starts[i + 1]).join(""))
    .join("-")
}

/** What a review is sent as: its id, reused on retries, and who made it. */
type Pinned = { reviewId: string; learnerId: string | undefined }

/**
 * Saves each review as it settles. Its `reviewId` is reused on retries so the API never counts it twice.
 * Reviews are tracked by object, not position, because "Study these words again" starts a fresh list.
 */
export function useSaveReviews(reviews: readonly SessionReview[]): SaveReviews {
  const queryClient = useQueryClient()
  const pins = useRef(new WeakMap<SessionReview, Pinned>())
  // Saved, or dropped because whoever made them has signed out. State, not a
  // ref, so `saved` can be read while rendering.
  const [done, markDone] = useReducer(
    (
      settled: ReadonlySet<SessionReview>,
      more: readonly SessionReview[]
    ): ReadonlySet<SessionReview> => new Set([...settled, ...more]),
    new Set<SessionReview>()
  )
  // The daily limit's stop. It outlasts the error, so the session doesn't
  // jump back to a word when the waiting answers save at the reset.
  const [stop, setStop] = useReducer(
    (_: Stop, next: Stop): Stop => next,
    STUDYING
  )

  const { mutate, isPending, isError, error, reset } = useMutation({
    // The response is ignored: the dashboard refetches its own counts below.
    mutationFn: submitReviews,
    // Runs even if the learner has left the page.
    onSuccess: () => refetchAfterReviews(queryClient),
  })

  useEffect(() => {
    if (isPending || isError) return
    const pending = reviews.filter((review) => !done.has(review))
    const pinOf = (review: SessionReview): Pinned => {
      let pin = pins.current.get(review)
      if (pin === undefined) {
        // Who is signed in as the review settles, which a sign-in in
        // another tab can change before it saves.
        const learnerId = queryClient.getQueryData(sessionQuery.queryKey)?.id
        pin = { reviewId: newReviewId(), learnerId }
        pins.current.set(review, pin)
      }
      return pin
    }
    const first = pending[0]
    if (first === undefined) return
    const { learnerId } = pinOf(first)
    // One learner a request, and at most the API's limit. The rest go once
    // these save.
    const unsaved = pending
      .filter((review) => pinOf(review).learnerId === learnerId)
      .slice(0, MAX_REVIEWS_PER_REQUEST)

    const [head, ...rest] = unsaved.map((review): ReviewSubmission => ({
      reviewId: pinOf(review).reviewId,
      cardId: review.cardId,
      outcome: review.outcome,
      exercise: review.exercise,
      reviewedAt: review.reviewedAt,
      durationMs: review.durationMs,
      spelling: review.spelling,
    }))
    if (head === undefined) return
    const finish = (): void => {
      markDone(unsaved)
    }
    mutate(
      { reviews: [head, ...rest], learnerId },
      {
        onSuccess: finish,
        // Signed out, or someone else signed in since: never theirs to save,
        // and no use retrying. The app sends the learner to sign in.
        onError: (error) => {
          if (error instanceof ApiError && error.code === "UNAUTHORIZED") {
            finish()
            reset()
          }
          if (error instanceof ApiError && error.limit === "daily_reviews") {
            setStop({ status: "stopped", opensAt: error.retryAt })
          }
        },
      }
    )
  }, [isPending, isError, reviews, done, mutate, reset, queryClient])

  // A rate limit is not a failure: wait as long as the API asks, then send
  // what is still unsaved. "Try again" would only be refused again.
  const limited =
    error instanceof ApiError && error.code === "RATE_LIMITED" ? error : null
  useEffect(() => {
    if (limited === null) return
    const retryAt = limited.retryAt ?? Date.now() + RATE_LIMIT_WAIT_MS
    const timer = setTimeout(reset, Math.max(0, retryAt - Date.now()))
    return () => {
      clearTimeout(timer)
    }
  }, [limited, reset])

  const unsaved = reviews.filter((review) => !done.has(review)).length
  const saved = !isPending && !isError && unsaved === 0

  return {
    failed: isError && limited === null,
    saved,
    retry: reset,
    limitReached:
      stop.status === "studying"
        ? null
        : { opensAt: stop.opensAt, open: limited === null && saved },
    resume: () => {
      setStop(STUDYING)
    },
    unsaved,
  }
}
