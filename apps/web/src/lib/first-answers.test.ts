import { QueryClient } from "@tanstack/react-query"
import type { FirstAnswer } from "@workspace/schemas/srs/first-answers"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError } from "./api"
import {
  dropFirstAnswers,
  keepFirstAnswers,
  keptFirstAnswers,
  saveFirstAnswers,
  settleFirstAnswers,
  signUpFollowsFirstWords,
} from "./first-answers"
import { LEARNER_STORAGE_KEYS } from "./learner-storage"
import { submitReviews } from "./queries"

vi.mock(import("./queries"), async (original) => ({
  ...(await original()),
  submitReviews: vi.fn(),
  refetchAfterReviews: vi.fn(() => Promise.resolve()),
}))

const KEY = LEARNER_STORAGE_KEYS.firstAnswers
const NOW = new Date("2026-12-24T12:00:00.000Z")
const COURSE = "spanish-core-1000"

function minutesAgo(minutes: number): string {
  return new Date(NOW.getTime() - minutes * 60_000).toISOString()
}

function answer(index: number, reviewedAt: string): FirstAnswer {
  return {
    reviewId: `0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e${String(index).padStart(2, "0")}`,
    cardId: `es-word-${String(index)}`,
    outcome: "got_it",
    exercise: "meaning-typed",
    reviewedAt,
    durationMs: 2_400,
  }
}

const round = [answer(1, minutesAgo(10)), answer(2, minutesAgo(9))]

let stored: Map<string, string>

beforeEach(() => {
  stored = new Map()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  })
  vi.useFakeTimers({ now: NOW })
  vi.mocked(submitReviews).mockReset().mockResolvedValue({ progress: [] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("keeping a visitor's first answers", () => {
  it("keeps the course and each answer's card, outcome, exercise, time, duration and id", () => {
    keepFirstAnswers(COURSE, round)

    expect(JSON.parse(stored.get(KEY) ?? "")).toEqual({
      courseId: COURSE,
      answers: round,
    })
    expect(keptFirstAnswers()).toEqual({ courseId: COURSE, answers: round })
  })

  it("never keeps what was typed, or anything else a review holds", () => {
    const review = {
      ...round[0],
      answer: "el gato",
      spelling: { strict: false, errors: ["accent" as const] },
      progress: { stability: 3 },
    }

    keepFirstAnswers(COURSE, [review])

    expect(stored.get(KEY)).not.toContain("el gato")
    expect(JSON.parse(stored.get(KEY) ?? "")).toEqual({
      courseId: COURSE,
      answers: [round[0]],
    })
  })

  it("replaces the old answers when a new round has one", () => {
    keepFirstAnswers(COURSE, round)
    const next = [answer(3, minutesAgo(1))]

    keepFirstAnswers("french-core-1000", next)

    expect(keptFirstAnswers()).toEqual({
      courseId: "french-core-1000",
      answers: next,
    })
  })

  it("keeps nothing for a round with no answer yet", () => {
    keepFirstAnswers(COURSE, round)

    keepFirstAnswers(COURSE, [])

    expect(keptFirstAnswers()?.answers).toEqual(round)
  })

  it("doesn't throw when storage is blocked", () => {
    const blocked = (): never => {
      throw new Error("blocked")
    }
    vi.stubGlobal("localStorage", {
      getItem: blocked,
      setItem: blocked,
      removeItem: blocked,
    })

    expect(() => {
      keepFirstAnswers(COURSE, round)
      dropFirstAnswers()
    }).not.toThrow()
    expect(keptFirstAnswers()).toBeNull()
  })
})

describe("reading them back", () => {
  it("drops answers older than 3 hours", () => {
    keepFirstAnswers(COURSE, [
      answer(1, minutesAgo(181)),
      answer(2, minutesAgo(5)),
    ])

    expect(keptFirstAnswers()).toBeNull()
    expect(stored.has(KEY)).toBe(false)
  })

  it("keeps answers just under 3 hours old", () => {
    keepFirstAnswers(COURSE, [answer(1, minutesAgo(179))])

    expect(keptFirstAnswers()).not.toBeNull()
  })

  it("drops answers dated well after now, as a clock set back leaves them", () => {
    keepFirstAnswers(COURSE, [answer(1, minutesAgo(-60))])

    expect(keptFirstAnswers()).toBeNull()
  })

  it.each([
    ["not JSON", "{"],
    ["another shape", JSON.stringify(["es-word-1"])],
    ["no answers", JSON.stringify({ courseId: COURSE, answers: [] })],
    [
      "an id that isn't a UUID",
      JSON.stringify({
        courseId: COURSE,
        answers: [{ ...round[0], reviewId: "1" }],
      }),
    ],
    [
      "an outcome nobody has",
      JSON.stringify({
        courseId: COURSE,
        answers: [{ ...round[0], outcome: "aced" }],
      }),
    ],
    [
      "a field that was never kept",
      JSON.stringify({
        courseId: COURSE,
        answers: [{ ...round[0], answer: "el gato" }],
      }),
    ],
    [
      "a course id that is a path",
      JSON.stringify({ courseId: "../x", answers: round }),
    ],
  ])("drops %s", (_, value) => {
    stored.set(KEY, value)

    expect(keptFirstAnswers()).toBeNull()
    expect(stored.has(KEY)).toBe(false)
  })
})

describe("signUpFollowsFirstWords", () => {
  it("is true while answers for the course wait", () => {
    keepFirstAnswers(COURSE, round)

    expect(signUpFollowsFirstWords(COURSE)).toBe(true)
  })

  it("is false with none, for another course, and past 3 hours", () => {
    expect(signUpFollowsFirstWords(COURSE)).toBe(false)

    keepFirstAnswers(COURSE, round)
    expect(signUpFollowsFirstWords("french-core-1000")).toBe(false)
    expect(signUpFollowsFirstWords(null)).toBe(false)

    vi.setSystemTime(NOW.getTime() + 3 * 60 * 60_000)
    expect(signUpFollowsFirstWords(COURSE)).toBe(false)
  })
})

describe("a new account", () => {
  it("saves every answer in one request, as the account's, then clears them", async () => {
    keepFirstAnswers(COURSE, round)

    await saveFirstAnswers(new QueryClient(), "usr_new", COURSE)

    expect(submitReviews).toHaveBeenCalledTimes(1)
    expect(submitReviews).toHaveBeenCalledWith({
      reviews: round.map((kept) => ({ ...kept, spelling: null })),
      learnerId: "usr_new",
    })
    expect(stored.has(KEY)).toBe(false)
  })

  it("sends nothing when nothing waits", async () => {
    await saveFirstAnswers(new QueryClient(), "usr_new", COURSE)

    expect(submitReviews).not.toHaveBeenCalled()
  })

  it("drops answers for another course", async () => {
    keepFirstAnswers("french-core-1000", round)

    await saveFirstAnswers(new QueryClient(), "usr_new", COURSE)

    expect(submitReviews).not.toHaveBeenCalled()
    expect(stored.has(KEY)).toBe(false)
  })

  it("drops answers older than 3 hours", async () => {
    keepFirstAnswers(COURSE, [answer(1, minutesAgo(200))])

    await saveFirstAnswers(new QueryClient(), "usr_new", COURSE)

    expect(submitReviews).not.toHaveBeenCalled()
  })

  it("keeps the answers, named for the account, when the save fails, and lets the learner go on", async () => {
    vi.mocked(submitReviews).mockRejectedValue(
      new ApiError("NETWORK_ERROR", null)
    )
    keepFirstAnswers(COURSE, round)

    await expect(
      saveFirstAnswers(new QueryClient(), "usr_new", COURSE)
    ).resolves.toBeUndefined()

    expect(keptFirstAnswers()).toEqual({
      courseId: COURSE,
      answers: round,
      learnerId: "usr_new",
    })
  })

  it("keeps them through a server error and a busy minute, and drops them when refused for good", async () => {
    const queryClient = new QueryClient()
    for (const [error, kept] of [
      [new ApiError("INTERNAL_ERROR", 500), true],
      [new ApiError("RATE_LIMITED", 429), true],
      [new ApiError("NOT_FOUND", 404), false],
    ] as const) {
      vi.mocked(submitReviews).mockRejectedValue(error)
      keepFirstAnswers(COURSE, round)

      await saveFirstAnswers(queryClient, "usr_new", COURSE)

      expect(stored.has(KEY)).toBe(kept)
    }
  })
})

describe("after a reload between sending and clearing", () => {
  it("sends the same ids again for the account that took them", async () => {
    vi.mocked(submitReviews).mockRejectedValueOnce(
      new ApiError("NETWORK_ERROR", null)
    )
    keepFirstAnswers(COURSE, round)
    await saveFirstAnswers(new QueryClient(), "usr_new", COURSE)

    await settleFirstAnswers(new QueryClient(), "usr_new")

    const [first, second] = vi.mocked(submitReviews).mock.calls
    expect(second).toEqual(first)
    expect(second?.[0].reviews.map((review) => review.reviewId)).toEqual(
      round.map((kept) => kept.reviewId)
    )
    expect(stored.has(KEY)).toBe(false)
  })

  it("sends once when two pages ask together", async () => {
    stored.set(
      KEY,
      JSON.stringify({ courseId: COURSE, answers: round, learnerId: "usr_new" })
    )
    const queryClient = new QueryClient()

    await Promise.all([
      settleFirstAnswers(queryClient, "usr_new"),
      settleFirstAnswers(queryClient, "usr_new"),
    ])

    expect(submitReviews).toHaveBeenCalledTimes(1)
  })
})

describe("an existing account", () => {
  it("drops a visitor's answers and sends nothing", async () => {
    keepFirstAnswers(COURSE, round)

    await settleFirstAnswers(new QueryClient(), "usr_old")

    expect(submitReviews).not.toHaveBeenCalled()
    expect(stored.has(KEY)).toBe(false)
  })

  it("drops answers another account took", async () => {
    stored.set(
      KEY,
      JSON.stringify({ courseId: COURSE, answers: round, learnerId: "usr_new" })
    )

    await settleFirstAnswers(new QueryClient(), "usr_old")
    expect(submitReviews).not.toHaveBeenCalled()
    expect(stored.has(KEY)).toBe(false)

    stored.set(
      KEY,
      JSON.stringify({ courseId: COURSE, answers: round, learnerId: "usr_new" })
    )
    await saveFirstAnswers(new QueryClient(), "usr_other", COURSE)
    expect(submitReviews).not.toHaveBeenCalled()
    expect(stored.has(KEY)).toBe(false)
  })
})
