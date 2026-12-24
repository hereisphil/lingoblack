import { applyOutcome } from "@workspace/core/srs/outcome"
import { createProgress, type CardProgress } from "@workspace/core/srs/progress"
import { coursesResponseSchema } from "@workspace/schemas/api/courses"
import { apiErrorSchema } from "@workspace/schemas/api/error"
import { studyHistorySchema } from "@workspace/schemas/api/history"
import { studySessionSchema } from "@workspace/schemas/api/study"
import {
  MAX_REVIEWS_PER_REQUEST,
  submitReviewsResponseSchema,
  type ReviewSubmission,
} from "@workspace/schemas/srs/review"
import { asc, eq } from "drizzle-orm"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { progressFromRow } from "../db/progress"
import { saveReviews } from "../db/reviews"
import {
  enrollments,
  courseSettings,
  learnerSettings,
  reviews as reviewLog,
  spellingProgress,
  userProgress,
} from "../db/schema"
import { applyReviews } from "../lib/review-batch"
import { MAX_JSON_BODY_BYTES } from "../lib/validate"
import { REVIEW_BUDGET } from "./reviews"
import {
  AUTHOR_ID,
  VIEWER_ID,
  addCourse,
  addPublishedCourse,
  addEnrollment,
  addUsers,
  startTestApi,
  type TestApi,
} from "../db/test-d1"

const now = new Date("2026-11-14T20:00:00.000Z")
const minute = 60_000

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  // Only `Date` is faked: the server's clock is what this route reads.
  vi.useFakeTimers({ toFake: ["Date"], now })
  await api.reset()
  await addUsers(api.db)
})

afterEach(() => {
  vi.useRealTimers()
})

function review(
  cardId: string,
  outcome: ReviewSubmission["outcome"] = "got_it",
  reviewedAt: Date = now
): ReviewSubmission {
  return {
    reviewId: crypto.randomUUID(),
    cardId,
    outcome,
    exercise: "meaning-typed",
    reviewedAt: reviewedAt.toISOString(),
    durationMs: 4_000,
    spelling: null,
  }
}

function post(body: unknown): Promise<Response> {
  return api.request("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

async function submit(
  reviews: ReviewSubmission[]
): Promise<ReturnType<typeof submitReviewsResponseSchema.parse>["progress"]> {
  const res = await post({ reviews })
  expect(res.status).toBe(200)
  return submitReviewsResponseSchema.parse(await res.json()).progress
}

async function savedRows(): Promise<(typeof userProgress.$inferSelect)[]> {
  return api.db.select().from(userProgress)
}

/** The review log, oldest first. */
async function loggedRows(): Promise<(typeof reviewLog.$inferSelect)[]> {
  return api.db.select().from(reviewLog).orderBy(asc(reviewLog.reviewedAt))
}

describe("POST /api/reviews", () => {
  it("schedules a new card with core and saves it for the viewer", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    const expected = applyOutcome(
      createProgress("spanish-1", now),
      "got_it",
      now
    ).progress

    const progress = await submit([review("spanish-1")])

    expect(progress).toEqual([expected])
    const rows = await savedRows()
    expect(rows.map(progressFromRow)).toEqual([expected])
    expect(rows[0]).toMatchObject({ userId: VIEWER_ID, updatedAt: now })
  })

  it("stamps the review with the server's clock, not the client's", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const slowClock = new Date("2020-01-01T00:00:00.000Z")

    const [progress] = await submit([review("spanish-1", "got_it", slowClock)])

    expect(progress?.lastReview).toBe(now.toISOString())
  })

  it("builds the next review on what was saved", async () => {
    // A new review of the same card, with its own id, does count.
    await addPublishedCourse(api.db, "spanish", 1)
    const [first] = await submit([review("spanish-1")])
    if (first === undefined) throw new Error("No progress came back")
    const later = new Date(first.due)
    vi.setSystemTime(later)

    const [second] = await submit([review("spanish-1", "easy")])

    expect(second).toEqual(applyOutcome(first, "easy", later).progress)
    expect(second?.reps).toBe(2)
    expect(await savedRows()).toHaveLength(1)
  })

  it("schedules for the learner's desired retention (#133)", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    await api.db
      .insert(learnerSettings)
      .values({ userId: VIEWER_ID, desiredRetention: 0.95 })
    const fresh = createProgress("spanish-1", now)
    const strict = applyOutcome(fresh, "got_it", now, {
      desiredRetention: 0.95,
    }).progress

    const [progress] = await submit([review("spanish-1")])

    expect(progress).toEqual(strict)
    expect(progress).not.toEqual(applyOutcome(fresh, "got_it", now).progress)
  })

  it("schedules each card for its own course's desired retention (#315)", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    await addPublishedCourse(api.db, "korean", 1)
    await api.db
      .insert(learnerSettings)
      .values({ userId: VIEWER_ID, desiredRetention: 0.95 })
    await api.db.insert(courseSettings).values({
      userId: VIEWER_ID,
      courseId: "spanish",
      desiredRetention: 0.85,
    })
    const scheduled = (
      cardId: string,
      desiredRetention: number
    ): CardProgress =>
      applyOutcome(createProgress(cardId, now), "got_it", now, {
        desiredRetention,
      }).progress

    const progress = await submit([review("spanish-1"), review("korean-1")])

    expect(progress).toEqual([
      scheduled("spanish-1", 0.85),
      scheduled("korean-1", 0.95),
    ])
  })

  it("applies a missed word's two reviews in order, minutes apart", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    const earlier = new Date(now.getTime() - 5 * minute)
    const missed = applyOutcome(
      createProgress("spanish-1", earlier),
      "missed",
      earlier
    ).progress

    const progress = await submit([
      review("spanish-1", "missed", earlier),
      review("spanish-2", "easy", new Date(now.getTime() - 2 * minute)),
      review("spanish-1", "got_it", now),
    ])

    expect(progress.map((card) => card.cardId)).toEqual([
      "spanish-1",
      "spanish-2",
    ])
    expect(progress[0]).toEqual(applyOutcome(missed, "got_it", now).progress)
    expect(await savedRows()).toHaveLength(2)
  })

  it("refuses the whole request when one card does not exist", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const res = await post({
      reviews: [review("spanish-1"), review("spanish-999")],
    })

    expect(res.status).toBe(404)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "NOT_FOUND" },
    })
    expect(await savedRows()).toEqual([])
    expect(await loggedRows()).toEqual([])
  })

  it("saves reviews that name the session's learner", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const res = await post({
      reviews: [review("spanish-1")],
      learnerId: VIEWER_ID,
    })

    expect(res.status).toBe(200)
    expect(await savedRows()).toHaveLength(1)
  })

  it("answers UNAUTHORIZED for reviews another learner made, and saves nothing", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    // A tab left open as the author, after the viewer signed in on another.
    const res = await post({
      reviews: [review("spanish-1")],
      learnerId: AUTHOR_ID,
    })

    expect(res.status).toBe(401)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "UNAUTHORIZED" },
    })
    expect(await savedRows()).toEqual([])
    expect(await loggedRows()).toEqual([])
  })

  it.each([
    ["a body that is not JSON", "reviews=1"],
    ["an empty learner id", { reviews: [review("a")], learnerId: "" }],
    [
      "a learner id longer than any real one",
      { reviews: [review("a")], learnerId: "u".repeat(65) },
    ],
    ["no reviews", { reviews: [] }],
    [
      "an outcome core does not know",
      { reviews: [{ ...review("a"), outcome: "good" }] },
    ],
    ["a raw FSRS rating", { reviews: [{ ...review("a"), outcome: 3 }] }],
    [
      "a time that is not ISO 8601",
      { reviews: [{ ...review("a"), reviewedAt: "yesterday" }] },
    ],
    ["a negative duration", { reviews: [{ ...review("a"), durationMs: -1 }] }],
    [
      "a review id that is not a UUID",
      { reviews: [{ ...review("a"), reviewId: "1" }] },
    ],
    ["no review id", { reviews: [{ ...review("a"), reviewId: undefined }] }],
    [
      "a card id longer than any real one",
      { reviews: [{ ...review("a"), cardId: "c".repeat(65) }] },
    ],
  ])("answers INVALID_REQUEST for %s", async (_name, body) => {
    const res = await post(body)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
    expect(await savedRows()).toEqual([])
  })

  it.each([
    ["no content type", undefined],
    ["plain text, as a cross-site form can send", "text/plain"],
    ["a form", "application/x-www-form-urlencoded"],
  ])(
    "answers INVALID_REQUEST for a JSON body sent as %s",
    async (_name, type) => {
      const [cardId = ""] = await addPublishedCourse(api.db, "spanish", 1)

      const res = await api.request("/api/reviews", {
        method: "POST",
        headers: type === undefined ? {} : { "Content-Type": type },
        body: JSON.stringify({ reviews: [review(cardId)] }),
      })

      expect(res.status).toBe(400)
      expect(apiErrorSchema.parse(await res.json())).toEqual({
        error: { code: "INVALID_REQUEST" },
      })
      expect(await savedRows()).toEqual([])
    }
  )

  it("saves a full batch with the longest ids and response times", async () => {
    // Card ids are `<courseId>-<n>`: 64 characters with this course.
    const courseId = "c".repeat(64 - "-100".length)
    const cardIds = await addPublishedCourse(
      api.db,
      courseId,
      MAX_REVIEWS_PER_REQUEST
    )
    const body = JSON.stringify({
      reviews: cardIds.map((cardId) => ({
        ...review(cardId),
        durationMs: Number.MAX_SAFE_INTEGER,
      })),
    })

    expect(body.length).toBeLessThan(MAX_JSON_BODY_BYTES / 2)
    expect((await post(body)).status).toBe(200)
  })

  it("refuses a body over the size limit before reading all of it", async () => {
    // A body that would never end. The limit stops reading it, and nothing is
    // parsed or saved.
    let sent = 0
    const chunk = new TextEncoder().encode(" ".repeat(1024))
    const endless = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"reviews":['))
      },
      pull(controller) {
        sent += chunk.length
        controller.enqueue(chunk)
      },
    })

    const res = await api.request("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: endless,
      duplex: "half",
    } as RequestInit)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
    expect(sent).toBeLessThan(MAX_JSON_BODY_BYTES * 2)
    expect(await loggedRows()).toEqual([])
  })

  it("refuses a body whose Content-Length is over the limit, unread", async () => {
    const [cardId = ""] = await addPublishedCourse(api.db, "spanish", 1)

    // A valid body: only the declared length is too big.
    const res = await api.request("/api/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(MAX_JSON_BODY_BYTES + 1),
      },
      body: JSON.stringify({ reviews: [review(cardId)] }),
    })

    expect(res.status).toBe(400)
    expect(await loggedRows()).toEqual([])
  })

  it("saves a body that declares its length, as a browser sends it", async () => {
    // Without the header, the size check reads and rebuilds the body first.
    const [cardId = ""] = await addPublishedCourse(api.db, "spanish", 1)
    const body = JSON.stringify({ reviews: [review(cardId)] })

    const res = await api.request("/api/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(new TextEncoder().encode(body).length),
      },
      body,
    })

    expect(res.status).toBe(200)
    expect(await loggedRows()).toHaveLength(1)
  })

  it("accepts a JSON content type with a charset", async () => {
    const [cardId = ""] = await addPublishedCourse(api.db, "spanish", 1)

    const res = await api.request("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ reviews: [review(cardId)] }),
    })

    expect(res.status).toBe(200)
  })

  it("saves a maximum-size batch, more ids than one D1 query lists", async () => {
    // D1 allows 100 bound values per statement, so ids go in groups of 90
    // (`idGroups`). This request names 100 cards and saves 200 rows in one batch.
    const cardIds = await addPublishedCourse(
      api.db,
      "spanish",
      MAX_REVIEWS_PER_REQUEST
    )

    const progress = await submit(cardIds.map((cardId) => review(cardId)))

    expect(progress.map((card) => card.cardId)).toEqual(cardIds)
    expect(await savedRows()).toHaveLength(MAX_REVIEWS_PER_REQUEST)
    expect(await loggedRows()).toHaveLength(MAX_REVIEWS_PER_REQUEST)
  })

  it("refuses one review more than the maximum, and saves nothing", async () => {
    const cardIds = await addPublishedCourse(
      api.db,
      "spanish",
      MAX_REVIEWS_PER_REQUEST + 1
    )

    const res = await post({ reviews: cardIds.map((cardId) => review(cardId)) })

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
    expect(await savedRows()).toEqual([])
    expect(await loggedRows()).toEqual([])
  })
})

describe("the review log", () => {
  it("keeps one row per review: the outcome, its rating, and the card before", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const earlier = new Date(now.getTime() - 5 * minute)
    const missed = review("spanish-1", "missed", earlier)
    const gotIt = review("spanish-1", "got_it", now)
    const afterMiss = applyOutcome(
      createProgress("spanish-1", earlier),
      "missed",
      earlier
    ).progress

    await submit([missed, gotIt])

    expect(await loggedRows()).toEqual([
      {
        id: missed.reviewId,
        userId: VIEWER_ID,
        cardId: "spanish-1",
        outcome: "missed",
        exercise: "meaning-typed",
        rating: 1,
        reviewedAt: earlier,
        durationMs: 4_000,
        priorState: "new",
        priorDue: earlier,
        priorLastReview: null,
        priorStability: 0,
        priorStabilityFast: 0,
        priorDifficulty: 0,
        priorLearningStep: 0,
        priorScheduledDays: 0,
        spellingStrict: null,
        spellingErrors: null,
      },
      {
        id: gotIt.reviewId,
        userId: VIEWER_ID,
        cardId: "spanish-1",
        outcome: "got_it",
        exercise: "meaning-typed",
        rating: 3,
        reviewedAt: now,
        durationMs: 4_000,
        priorState: afterMiss.state,
        priorDue: new Date(afterMiss.due),
        priorLastReview: earlier,
        priorStability: afterMiss.stability,
        priorStabilityFast: afterMiss.stabilityFast,
        priorDifficulty: afterMiss.difficulty,
        priorLearningStep: afterMiss.learningStep,
        priorScheduledDays: afterMiss.scheduledDays,
        spellingStrict: null,
        spellingErrors: null,
      },
    ])
  })

  it("logs a word the learner already knew as known, scheduled like Easy (#158)", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const asEasy = applyOutcome(
      createProgress("spanish-1", now),
      "easy",
      now
    ).progress

    const [progress] = await submit([review("spanish-1", "known")])

    expect(progress).toEqual(asEasy)
    expect(await loggedRows()).toEqual([
      expect.objectContaining({
        outcome: "known",
        rating: 4,
        priorState: "new",
      }),
    ])
  })

  it("keeps how each word was tested (#245, #137)", async () => {
    await addPublishedCourse(api.db, "spanish", 6)
    const exercises = [
      "meaning-typed",
      "listening-flip",
      "term-typed",
      "picture-flip",
      "meaning-choice",
      "term-choice",
    ] as const

    await submit(
      exercises.map((exercise, i) => ({
        ...review(`spanish-${String(i + 1)}`),
        exercise,
      }))
    )

    const logged = new Map(
      (await loggedRows()).map((row) => [row.cardId, row.exercise])
    )
    expect(
      exercises.map((_, i) => logged.get(`spanish-${String(i + 1)}`))
    ).toEqual(exercises)
  })

  it("logs a review from a client before #245 as meaning-typed", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const { exercise: _exercise, ...older } = review("spanish-1")

    const res = await post({ reviews: [older] })

    expect(res.status).toBe(200)
    expect((await loggedRows()).map((row) => row.exercise)).toEqual([
      "meaning-typed",
    ])
  })

  it("refuses an exercise core does not know, and saves nothing", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const res = await post({
      reviews: [{ ...review("spanish-1"), exercise: "speed-review" }],
    })

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
    expect(await loggedRows()).toEqual([])
  })

  it("caps a response time the client did not cap", async () => {
    await addPublishedCourse(api.db, "spanish", 2)

    await submit([
      { ...review("spanish-1"), durationMs: 600_000 },
      { ...review("spanish-2"), durationMs: null },
    ])

    const durations = new Map(
      (await loggedRows()).map((row) => [row.cardId, row.durationMs])
    )
    expect(durations.get("spanish-1")).toBe(30_000)
    expect(durations.get("spanish-2")).toBeNull()
  })
})

describe("spelling (#147)", () => {
  const spelled = (
    cardId: string,
    spelling: ReviewSubmission["spelling"],
    reviewedAt: Date = now
  ): ReviewSubmission => ({
    ...review(cardId, "got_it", reviewedAt),
    exercise: "term-typed",
    spelling,
  })

  it("logs how each word was spelled, strict or not", async () => {
    await addPublishedCourse(api.db, "spanish", 3)

    await submit([
      spelled("spanish-1", { strict: true, errors: ["accent", "case"] }),
      spelled("spanish-2", { strict: false, errors: [] }),
      review("spanish-3"),
    ])

    const rows = await loggedRows()
    expect(
      rows.map(({ cardId, spellingStrict, spellingErrors }) => ({
        cardId,
        spellingStrict,
        spellingErrors,
      }))
    ).toEqual(
      expect.arrayContaining([
        {
          cardId: "spanish-1",
          spellingStrict: true,
          spellingErrors: ["accent", "case"],
        },
        { cardId: "spanish-2", spellingStrict: false, spellingErrors: [] },
        { cardId: "spanish-3", spellingStrict: null, spellingErrors: null },
      ])
    )
  })

  it("rates the spelling track apart from recall, only from a strict check", async () => {
    await addPublishedCourse(api.db, "spanish", 2)

    await submit([
      spelled("spanish-1", { strict: true, errors: ["accent"] }),
      spelled("spanish-2", { strict: false, errors: ["accent"] }),
    ])

    // Recall saw a recalled word: got it, on both.
    expect((await savedRows()).map((row) => row.reps)).toEqual([1, 1])
    const tracks = await api.db.select().from(spellingProgress)
    expect(tracks.map(progressFromRow)).toEqual([
      applyOutcome(createProgress("spanish-1", now), "missed", now).progress,
    ])
  })

  it("schedules the spelling track at the learner's desired retention, from where it was", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    await api.db.insert(learnerSettings).values({
      userId: VIEWER_ID,
      desiredRetention: 0.95,
      updatedAt: now,
    })
    const later = new Date(now.getTime() + 10 * minute)

    await submit([spelled("spanish-1", { strict: true, errors: [] })])
    vi.setSystemTime(later)
    await submit([spelled("spanish-1", { strict: true, errors: [] }, later)])

    const first = applyOutcome(
      createProgress("spanish-1", now),
      "got_it",
      now,
      {
        desiredRetention: 0.95,
      }
    ).progress
    const [track] = await api.db.select().from(spellingProgress)
    expect(track === undefined ? null : progressFromRow(track)).toEqual(
      applyOutcome(first, "got_it", later, { desiredRetention: 0.95 }).progress
    )
  })

  it("ignores spelling on a review that wasn't the word typed", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    await submit([
      {
        ...review("spanish-1"),
        exercise: "meaning-typed",
        spelling: { strict: true, errors: ["case"] },
      },
    ])

    expect(await loggedRows()).toMatchObject([
      { spellingStrict: null, spellingErrors: null },
    ])
    expect(await api.db.select().from(spellingProgress)).toEqual([])
  })

  it("refuses a slip kind core doesn't know, and saves nothing", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const res = await post({
      reviews: [
        {
          ...spelled("spanish-1", { strict: true, errors: [] }),
          spelling: { strict: true, errors: ["capitals"] },
        },
      ],
    })

    expect(res.status).toBe(400)
    expect(await loggedRows()).toEqual([])
  })
})

describe("a request sent twice", () => {
  it("counts each review once and answers the same progress", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const reviews = [review("spanish-1")]

    const first = await submit(reviews)
    vi.setSystemTime(new Date(now.getTime() + minute))
    const again = await submit(reviews)

    expect(again).toEqual(first)
    expect(again[0]?.reps).toBe(1)
    expect(await loggedRows()).toHaveLength(1)
    expect((await savedRows())[0]?.updatedAt).toEqual(now)
  })

  it("records only the reviews it has not seen", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    const sent = review("spanish-1")
    await submit([sent])

    const progress = await submit([sent, review("spanish-2", "easy")])

    expect(progress.map((card) => [card.cardId, card.reps])).toEqual([
      ["spanish-1", 1],
      ["spanish-2", 1],
    ])
    expect(await loggedRows()).toHaveLength(2)
  })

  it("is a repeat only for the same learner: another's review with that id saves (#185)", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const sent = review("spanish-1")
    await submit([sent])

    const res = await api.request(
      "/api/reviews",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviews: [sent] }),
      },
      AUTHOR_ID
    )

    expect(res.status).toBe(200)
    expect(
      (await loggedRows()).map((row) => [row.userId, row.id]).sort()
    ).toEqual(
      [
        [AUTHOR_ID, sent.reviewId],
        [VIEWER_ID, sent.reviewId],
      ].sort()
    )
    expect((await savedRows()).map((row) => row.userId).sort()).toEqual(
      [AUTHOR_ID, VIEWER_ID].sort()
    )
  })

  it("saves nothing when two copies race and the second reaches the database", async () => {
    // Both copies passed the route's check before either saved. The learner
    // and review id are the primary key, so the second log row fails its whole batch.
    await addPublishedCourse(api.db, "spanish", 1)
    const sent = review("spanish-1")
    const [saved] = await submit([sent])
    if (saved === undefined) throw new Error("No progress came back")
    const copy = applyReviews([saved], [sent], now)

    await expect(
      saveReviews(api.db, VIEWER_ID, copy.recorded, copy.progress, now, [
        "spanish",
      ])
    ).rejects.toThrow()

    expect((await savedRows()).map(progressFromRow)).toEqual([saved])
    expect(await loggedRows()).toHaveLength(1)
  })

  it("answers every copy sent at once with the saved progress, and counts it once", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    const sent = [review("spanish-1"), review("spanish-2", "easy")]

    const answers = await Promise.all(
      Array.from({ length: 4 }, () => post({ reviews: sent }))
    )

    expect(answers.map((res) => res.status)).toEqual([200, 200, 200, 200])
    const bodies = await Promise.all(
      answers.map(async (res) =>
        submitReviewsResponseSchema.parse(await res.json())
      )
    )
    const saved = (await savedRows()).map(progressFromRow)
    for (const body of bodies) {
      expect(body.progress).toEqual(saved)
    }
    expect(await loggedRows()).toHaveLength(2)
    // Only the copy that saved spent any of the day's budget.
    const res = await api.request("/api/history")
    const { reviewBudget } = studyHistorySchema.parse(await res.json())
    expect(reviewBudget.remaining).toBe(REVIEW_BUDGET.max - 2)
  })

  it("counts a review once when one request names it twice", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const sent = review("spanish-1")

    const [progress] = await submit([sent, sent])

    expect(progress?.reps).toBe(1)
    expect(await loggedRows()).toHaveLength(1)
  })
})

describe("after a review", () => {
  async function spanish(): Promise<
    ReturnType<typeof coursesResponseSchema.parse>["courses"][number]
  > {
    const res = await api.request("/api/courses")
    const [course] = coursesResponseSchema.parse(await res.json()).courses
    if (course === undefined) throw new Error("No course came back")
    return course
  }

  it("the course list shows the progress, and the card comes due later", async () => {
    await addPublishedCourse(api.db, "spanish", 3)
    await addEnrollment(api.db, "spanish")
    expect(await spanish()).toMatchObject({ unseenCount: 3, learningCount: 0 })

    const [progress] = await submit([review("spanish-1")])

    expect(await spanish()).toMatchObject({
      dueCount: 0,
      newAvailable: 2,
      learningCount: 1,
      unseenCount: 2,
      lastReviewedAt: now.toISOString(),
    })

    vi.setSystemTime(new Date(String(progress?.due)))

    expect(await spanish()).toMatchObject({ dueCount: 1 })
  })

  it("the card leaves the learn session and joins the review session when due", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    const [progress] = await submit([review("spanish-1")])
    const cardIds = async (mode: string): Promise<string[]> => {
      const res = await api.request(`/api/courses/spanish/study?mode=${mode}`)
      return studySessionSchema
        .parse(await res.json())
        .cards.map((card) => card.cardId)
    }

    expect(await cardIds("learn")).toEqual(["spanish-2"])
    expect(await cardIds("review")).toEqual([])

    vi.setSystemTime(new Date(String(progress?.due)))

    expect(await cardIds("review")).toEqual(["spanish-1"])
  })
})

describe("learning more than today's new words (#258)", () => {
  const day = 24 * 60 * 60 * 1000

  async function learn(extra?: number): Promise<{
    cardIds: string[]
    newLeft: number
  }> {
    const more = extra === undefined ? "" : `&extra=${String(extra)}`
    const res = await api.request(
      `/api/courses/spanish/study?mode=learn${more}`
    )
    const session = studySessionSchema.parse(await res.json())
    return {
      cardIds: session.cards.map((card) => card.cardId),
      newLeft: session.newLeft,
    }
  }

  async function newAvailable(): Promise<number | undefined> {
    const res = await api.request("/api/courses")
    return coursesResponseSchema.parse(await res.json()).courses[0]
      ?.newAvailable
  }

  it("counts the extra words toward today, and tomorrow starts fresh", async () => {
    const all = await addPublishedCourse(api.db, "spanish", 30)
    await addEnrollment(api.db, "spanish")

    const today = await learn()
    await submit(today.cardIds.map((cardId) => review(cardId)))
    const extra = await learn(5)
    await submit(extra.cardIds.map((cardId) => review(cardId)))

    // The next unseen words, in course order: 11 to 15.
    expect(extra.cardIds).toEqual(all.slice(10, 15))
    // Fifteen started today: nothing new is left today, without asking.
    expect(await newAvailable()).toBe(0)
    expect(await learn()).toEqual({ cardIds: [], newLeft: 15 })
    expect((await learn(5)).cardIds).toEqual(all.slice(15, 20))

    const history = await api.request("/api/history")
    const { days } = studyHistorySchema.parse(await history.json())
    expect(days.at(-1)?.wordsStudied).toBe(15)

    vi.setSystemTime(new Date(now.getTime() + day))

    expect(await newAvailable()).toBe(10)
    expect((await learn()).cardIds).toEqual(all.slice(15, 25))
  })
})

describe("studying a course adds it to the dashboard", () => {
  async function dashboard(userId: string = VIEWER_ID): Promise<string[]> {
    const rows = await api.db
      .select({ courseId: enrollments.courseId, addedAt: enrollments.addedAt })
      .from(enrollments)
      .where(eq(enrollments.userId, userId))
    return rows.map((row) => `${row.courseId} ${row.addedAt.toISOString()}`)
  }

  it("adds the course with the first saved review, stamped by the server", async () => {
    await addPublishedCourse(api.db, "spanish", 2)

    await submit([review("spanish-1")])

    expect(await dashboard()).toEqual([`spanish ${now.toISOString()}`])
  })

  it("keeps the day a course was first added", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    await addEnrollment(api.db, "spanish")
    const [added] = await dashboard()

    vi.setSystemTime(now.getTime() + 2 * 24 * 60 * minute)
    await submit([review("spanish-1")])

    expect(await dashboard()).toEqual([added])
  })

  it("adds each course a request reviews, once", async () => {
    await addPublishedCourse(api.db, "spanish", 2)
    await addPublishedCourse(api.db, "french", 1)

    await submit([review("spanish-1"), review("spanish-2"), review("french-1")])

    expect((await dashboard()).map((row) => row.split(" ")[0]).sort()).toEqual([
      "french",
      "spanish",
    ])
  })

  it("never brings back a removed course for a retried old review", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    const sent = review("spanish-1")
    await submit([sent])
    await api.db.delete(enrollments)

    await submit([sent])

    expect(await dashboard()).toEqual([])
  })

  it("adds nothing when the request is refused", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const res = await api.request("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviews: [review("spanish-1"), review("nope")] }),
    })

    expect(res.status).toBe(404)
    expect(await dashboard()).toEqual([])
  })

  it("answers NOT_FOUND for a card in a draft the viewer never added, and saves nothing", async () => {
    await addPublishedCourse(api.db, "spanish", 1)
    await addCourse(api.db, "draft", 1)
    // Someone else's dashboard does not make it the viewer's.
    await addEnrollment(api.db, "draft", AUTHOR_ID)

    for (const reviews of [
      [review("draft-1")],
      [review("spanish-1"), review("draft-1")],
    ]) {
      const res = await post({ reviews })

      expect(res.status).toBe(404)
      expect(apiErrorSchema.parse(await res.json())).toEqual({
        error: { code: "NOT_FOUND" },
      })
    }
    expect(await dashboard()).toEqual([])
    expect(await savedRows()).toEqual([])
    expect(await loggedRows()).toEqual([])
  })

  it("saves a review in a course the viewer added before it became a draft", async () => {
    await addCourse(api.db, "retired", 1)
    await addEnrollment(api.db, "retired")

    const [progress] = await submit([review("retired-1")])

    expect(progress?.cardId).toBe("retired-1")
    expect(await loggedRows()).toHaveLength(1)
  })

  it("touches only the reviewer's dashboard", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    await submit([review("spanish-1")])

    expect(await dashboard(AUTHOR_ID)).toEqual([])
  })
})
