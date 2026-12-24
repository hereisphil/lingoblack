// A visitor's first answers (#387). They wait in this browser, for 3 hours at most, until a new account
// takes them in one request. The rules are in docs/security.md, "A visitor's first answers".

import type { QueryClient } from "@tanstack/react-query"
import {
  FIRST_ANSWERS_MAX_AGE_MS,
  firstAnswersSchema,
  type FirstAnswer,
  type FirstAnswers,
} from "@workspace/schemas/srs/first-answers"
import { MAX_REVIEWS_PER_REQUEST } from "@workspace/schemas/srs/review"

import { ApiError } from "./api"
import { LEARNER_STORAGE_KEYS } from "./learner-storage"
import { refetchAfterReviews, submitReviews } from "./queries"

const STORAGE_KEY = LEARNER_STORAGE_KEYS.firstAnswers

/** A clock set back since the answers were given is not a reason to keep them longer. */
const CLOCK_SLACK_MS = 5 * 60 * 1000

function write(kept: FirstAnswers): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kept))
  } catch {
    // Storage can be blocked (private windows, strict settings): the round still runs, and nothing waits.
  }
}

/** Drops the answers: saved, too old, or not this person's to have. */
export function dropFirstAnswers(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept.
  }
}

/**
 * Keeps a round's answers so far, in place of whatever waited: a new round replaces the old one.
 * Only the fields named here are written, so nothing else a caller holds can reach storage.
 */
export function keepFirstAnswers(
  courseId: string,
  answers: readonly FirstAnswer[]
): void {
  const [first, ...rest] = answers
    .slice(0, MAX_REVIEWS_PER_REQUEST)
    .map(({ reviewId, cardId, outcome, exercise, reviewedAt, durationMs }) => ({
      reviewId,
      cardId,
      outcome,
      exercise,
      reviewedAt,
      durationMs,
    }))
  if (first === undefined) return
  write({ courseId, answers: [first, ...rest] })
}

/**
 * The answers waiting in this browser, or `null`. Anything that doesn't read as them, or whose
 * first answer is older than 3 hours, is removed on the way.
 */
export function keptFirstAnswers(now: Date = new Date()): FirstAnswers | null {
  let stored: string | null
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (stored === null) return null
  let value: unknown
  try {
    value = JSON.parse(stored)
  } catch {
    value = null
  }
  const parsed = firstAnswersSchema.safeParse(value)
  const age = parsed.success
    ? now.getTime() - Date.parse(parsed.data.answers[0].reviewedAt)
    : Number.NaN
  if (
    !parsed.success ||
    !(age <= FIRST_ANSWERS_MAX_AGE_MS && age >= -CLOCK_SLACK_MS)
  ) {
    dropFirstAnswers()
    return null
  }
  return parsed.data
}

/**
 * Whether a sign-up for `courseId` follows its first words: a visitor's answers for it wait here.
 * Ask before `saveFirstAnswers`, which clears them. For counting sign-ups (#388).
 */
export function signUpFollowsFirstWords(
  courseId: string | null,
  now: Date = new Date()
): boolean {
  const kept = keptFirstAnswers(now)
  return kept !== null && courseId !== null && kept.courseId === courseId
}

// One send at a time in this tab: a hovered link's guard and a navigation's can ask together.
let sending: Promise<void> | null = null

/** One `POST /api/reviews` with every answer, so the gaps between them are kept. Then they are cleared. */
function send(queryClient: QueryClient, kept: FirstAnswers): Promise<void> {
  sending ??= (async () => {
    try {
      await submitReviews({
        reviews: kept.answers.map((answer) => ({ ...answer, spelling: null })),
        learnerId: kept.learnerId,
      })
      dropFirstAnswers()
      // The course's counts changed. Not waited for: each screen reads its own.
      void refetchAfterReviews(queryClient)
    } catch (error) {
      // Refused for good, as for a word that left the course: sending again changes nothing.
      // Anything else keeps them, and the next signed-in page tries again with the same ids.
      const refused =
        error instanceof ApiError &&
        error.status !== null &&
        error.status >= 400 &&
        error.status < 500 &&
        error.code !== "RATE_LIMITED"
      if (refused) dropFirstAnswers()
    } finally {
      sending = null
    }
  })()
  return sending
}

/**
 * A new account's first signed-in moment: its visitor's answers for `courseId` are saved to it. Any others are
 * dropped. Never throws: if the save fails they stay, and `settleFirstAnswers` sends them again.
 */
export async function saveFirstAnswers(
  queryClient: QueryClient,
  learnerId: string,
  courseId: string | null
): Promise<void> {
  const kept = keptFirstAnswers()
  if (kept === null) return
  if (
    kept.courseId !== courseId ||
    (kept.learnerId !== undefined && kept.learnerId !== learnerId)
  ) {
    dropFirstAnswers()
    return
  }
  // Named for the account before they are sent, so a reload in between still knows whose they are.
  const claimed = { ...kept, learnerId }
  write(claimed)
  await send(queryClient, claimed)
}

/**
 * On every signed-in page: answers this account took, whose save didn't finish, go again with the same ids.
 * Any others are dropped: whoever is signed in has an account already, and may not be the visitor who studied.
 */
export async function settleFirstAnswers(
  queryClient: QueryClient,
  learnerId: string
): Promise<void> {
  const kept = keptFirstAnswers()
  if (kept === null) return
  if (kept.learnerId !== learnerId) {
    dropFirstAnswers()
    return
  }
  await send(queryClient, kept)
}
