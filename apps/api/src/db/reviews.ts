import type { CardProgress } from "@workspace/core/srs/progress"
import type {
  CardSighting,
  FirstSighting,
  RecallCounts,
} from "@workspace/core/study/history"
import type { SpellingCheckCount } from "@workspace/core/study/spelling-stats"
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  ne,
  sql,
  type SQL,
} from "drizzle-orm"

import type { RecordedReview } from "../lib/review-batch"
import { idGroups, runTogether, type Database } from "./client"
import { addWhenStudied } from "./enrollments"
import { progressUpserts } from "./progress"
import {
  cards,
  courses,
  reviews,
  spellingProgress,
  studyQuarterHours as studied,
} from "./schema"

type NewReviewRow = typeof reviews.$inferInsert

function reviewToRow(userId: string, review: RecordedReview): NewReviewRow {
  return {
    id: review.reviewId,
    userId,
    cardId: review.cardId,
    outcome: review.outcome,
    exercise: review.exercise,
    rating: review.rating,
    reviewedAt: new Date(review.reviewedAt),
    durationMs: review.durationMs,
    priorState: review.state,
    priorDue: new Date(review.due),
    priorLastReview:
      review.lastReview === null ? null : new Date(review.lastReview),
    priorStability: review.stability,
    priorStabilityFast: review.stabilityFast,
    priorDifficulty: review.difficulty,
    priorLearningStep: review.learningStep,
    priorScheduledDays: review.scheduledDays,
    spellingStrict: review.spelling?.strict ?? null,
    spellingErrors: review.spelling?.errors ?? null,
  }
}

/**
 * Which of these review ids the server has already recorded for this learner.
 * Another learner's review with the same id is theirs, not a repeat (#185).
 */
export async function recordedReviewIds(
  db: Database,
  userId: string,
  reviewIds: readonly string[]
): Promise<Set<string>> {
  const groups = await Promise.all(
    idGroups(reviewIds).map((ids) =>
      db
        .select({ id: reviews.id })
        .from(reviews)
        .where(and(eq(reviews.userId, userId), inArray(reviews.id, ids)))
    )
  )
  return new Set(groups.flat().map((row) => row.id))
}

/**
 * Saves the log rows and each card's new progress, both or neither. A racing
 * duplicate fails on the primary key, and the route answers it as a repeat.
 */
export async function saveReviews(
  db: Database,
  userId: string,
  recorded: readonly RecordedReview[],
  progress: readonly CardProgress[],
  now: Date,
  courseIds: readonly string[],
  spelling: readonly CardProgress[] = []
): Promise<void> {
  await runTogether(db, [
    ...recorded.map((review) =>
      db.insert(reviews).values(reviewToRow(userId, review))
    ),
    ...progressUpserts(db, userId, progress, now),
    ...progressUpserts(db, userId, spelling, now, spellingProgress),
    // In the same batch, so progress never exists for a course missing from
    // the dashboard (#174).
    ...courseIds.map((courseId) => addWhenStudied(db, userId, courseId, now)),
  ])
}

/**
 * The cards one learner reviewed since `since`, once per card per quarter hour,
 * so a card missed and repeated in a session is one row (#182).
 */
export async function cardsSeenSince(
  db: Database,
  userId: string,
  since: Date
): Promise<CardSighting[]> {
  const rows = await db
    .selectDistinct({ bucket: quarterHour(), cardId: reviews.cardId })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), gte(reviews.reviewedAt, since)))
  return rows.map((row) => ({
    cardId: row.cardId,
    reviewedAt: fromQuarterHour(row.bucket).toISOString(),
  }))
}

/** Each card one learner met for the first time since `since`: one row a card. */
export async function firstSightingsSince(
  db: Database,
  userId: string,
  since: Date
): Promise<FirstSighting[]> {
  const rows = await db
    .select({
      cardId: reviews.cardId,
      courseId: cards.courseId,
      reviewedAt: sql<number>`min(${reviews.reviewedAt})`,
    })
    .from(reviews)
    .innerJoin(cards, eq(cards.id, reviews.cardId))
    .where(
      and(
        eq(reviews.userId, userId),
        gte(reviews.reviewedAt, since),
        eq(reviews.priorState, "new")
      )
    )
    .groupBy(reviews.cardId)
  return rows.map((row) => ({
    cardId: row.cardId,
    courseId: row.courseId,
    reviewedAt: new Date(Number(row.reviewedAt)).toISOString(),
  }))
}

/**
 * Reviews of words already met since `since`, and how many weren't missed. A
 * first sighting is not a test of memory. One row, counted by D1.
 */
export async function recallCountsSince(
  db: Database,
  userId: string,
  since: Date
): Promise<RecallCounts> {
  const [row] = await db
    .select({
      recalls: sql<number>`count(*)`,
      remembered: sql<number>`coalesce(sum(${reviews.outcome} != 'missed'), 0)`,
    })
    .from(reviews)
    .where(
      and(
        eq(reviews.userId, userId),
        gte(reviews.reviewedAt, since),
        ne(reviews.priorState, "new")
      )
    )
  return {
    recalls: Number(row?.recalls ?? 0),
    remembered: Number(row?.remembered ?? 0),
  }
}

/**
 * Spelling checks since `since` (#147), counted by the course's language and the slips they
 * had: a few rows however many reviews, since kinds of slip combine only so many ways.
 */
export async function spellingCountsSince(
  db: Database,
  userId: string,
  since: Date
): Promise<SpellingCheckCount[]> {
  const rows = await db
    .select({
      learningLanguage: courses.learningLanguage,
      errors: reviews.spellingErrors,
      count: sql<number>`count(*)`,
    })
    .from(reviews)
    .innerJoin(cards, eq(cards.id, reviews.cardId))
    .innerJoin(courses, eq(courses.id, cards.courseId))
    .where(
      and(
        eq(reviews.userId, userId),
        gte(reviews.reviewedAt, since),
        isNotNull(reviews.spellingErrors)
      )
    )
    .groupBy(courses.learningLanguage, reviews.spellingErrors)
  return rows.map(({ learningLanguage, errors, count }) => ({
    learningLanguage,
    errors: errors ?? [],
    count: Number(count),
  }))
}

/** Every time offset in use is a whole number of quarter hours. */
const QUARTER_HOUR_MS = 15 * 60 * 1000

/**
 * A review's quarter hour, as a whole number. Inlined, not bound: D1 binds a JS
 * number as a float, which breaks integer division. Our constant, never input.
 */
function quarterHour(): SQL<number> {
  return sql<number>`cast(${reviews.reviewedAt} / ${sql.raw(String(QUARTER_HOUR_MS))} as integer)`
}

function fromQuarterHour(bucket: number): Date {
  return new Date(Number(bucket) * QUARTER_HOUR_MS)
}

/**
 * The quarter hours with any review, newest first: one row each, kept by a
 * trigger (#182). See apps/api/README.md, `GET /api/history`.
 */
export async function studyQuarterHours(
  db: Database,
  userId: string
): Promise<Date[]> {
  const rows = await db
    .select({ bucket: studied.quarterHour })
    .from(studied)
    .where(eq(studied.userId, userId))
    .orderBy(desc(studied.quarterHour))
  return rows.map((row) => fromQuarterHour(row.bucket))
}
