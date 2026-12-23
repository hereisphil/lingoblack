import { describe, expect, it } from "vitest"
import { evaluateAnswer } from "../answer/evaluate"
import { applyOutcome } from "../srs/outcome"
import { createProgress } from "../srs/progress"
import type { Exercise, ExerciseCard } from "./exercise"
import {
  MAX_INFORMATIVE_MS,
  MAX_SPEED_REVIEW_MS,
  attemptChoices,
  capElapsedMs,
  defaultOutcome,
  speedReviewMs,
  suggestChoiceOutcome,
  suggestFlipOutcome,
  suggestOutcome,
} from "./timing"

const start = new Date("2026-11-10T15:00:00.000Z")
const newCard = createProgress("card_1", start)
const seenCard = applyOutcome(newCard, "got_it", start).progress

// "gato" is 4 characters: quick up to 2000 + 4 × 300 = 3200 ms, slow from 6400 ms.
const exact = evaluateAnswer("gato", "gato")
const near = evaluateAnswer("gato", "gaot")

describe("capElapsedMs", () => {
  it("keeps a normal response time", () => {
    expect(capElapsedMs(0)).toBe(0)
    expect(capElapsedMs(4_250)).toBe(4_250)
  })

  it("caps a long gap so a break can't skew anything", () => {
    expect(capElapsedMs(MAX_INFORMATIVE_MS + 1)).toBe(MAX_INFORMATIVE_MS)
    expect(capElapsedMs(10 * 60 * 1000)).toBe(MAX_INFORMATIVE_MS)
  })

  it("rounds to whole milliseconds, as browser timers measure fractions", () => {
    expect(capElapsedMs(1_234.5)).toBe(1_235)
    expect(capElapsedMs(12_215.400_000_005_96)).toBe(12_215)
    expect(Number.isInteger(capElapsedMs(0.4))).toBe(true)
  })

  it("drops a broken measurement", () => {
    expect(capElapsedMs(-1)).toBeNull()
    expect(capElapsedMs(Number.NaN)).toBeNull()
    expect(capElapsedMs(Number.POSITIVE_INFINITY)).toBeNull()
  })
})

describe("suggestOutcome", () => {
  it("suggests easy for a quick exact answer on a card seen before", () => {
    expect(
      suggestOutcome({
        evaluation: exact,
        elapsedMs: 3_200,
        progress: seenCard,
      })
    ).toBe("easy")
  })

  it("never suggests easy on a card's first review", () => {
    expect(
      suggestOutcome({ evaluation: exact, elapsedMs: 1_000, progress: newCard })
    ).toBeNull()
  })

  it("gives no nudge for a slower exact answer, since got it is already the default", () => {
    expect(
      suggestOutcome({
        evaluation: exact,
        elapsedMs: 3_201,
        progress: seenCard,
      })
    ).toBeNull()
  })

  it("reads a quick near answer as a typo and a slow one as a struggle", () => {
    const at = (elapsedMs: number): ReturnType<typeof suggestOutcome> =>
      suggestOutcome({ evaluation: near, elapsedMs, progress: seenCard })

    expect(at(3_200)).toBe("got_it")
    expect(at(5_000)).toBeNull() // in between: no guess
    expect(at(6_400)).toBe("tough")
  })

  it("allows more time for a longer answer", () => {
    const long = evaluateAnswer("la biblioteca", "la biblioteca")
    // 13 characters: quick up to 2000 + 13 × 300 = 5900 ms.
    expect(
      suggestOutcome({ evaluation: long, elapsedMs: 5_900, progress: seenCard })
    ).toBe("easy")
  })

  it("gives no nudge when the time can't be trusted", () => {
    for (const elapsedMs of [null, MAX_INFORMATIVE_MS]) {
      expect(
        suggestOutcome({ evaluation: near, elapsedMs, progress: seenCard })
      ).toBeNull()
    }
  })

  it("gives no nudge for a wrong or reveal-only answer", () => {
    for (const evaluation of [evaluateAnswer("perro", "gato"), null]) {
      expect(
        suggestOutcome({ evaluation, elapsedMs: 500, progress: seenCard })
      ).toBeNull()
    }
  })
})

describe("suggestOutcome with strict spelling (#147)", () => {
  it("nudges a quick answer with only a capital off like an exact one", () => {
    const capital = evaluateAnswer("Gato", "gato", { strictness: "strict" })
    expect(capital).toMatchObject({ verdict: "near", reason: "case" })
    expect(
      suggestOutcome({
        evaluation: capital,
        elapsedMs: 1_000,
        progress: seenCard,
      })
    ).toBe("easy")
  })
})

describe("suggestFlipOutcome", () => {
  const at = (
    elapsedMs: number | null
  ): ReturnType<typeof suggestFlipOutcome> =>
    suggestFlipOutcome({ answer: "gato", elapsedMs })

  it("leaves the dock's default on a quick or ordinary flip", () => {
    expect(at(1_000)).toBeNull()
    expect(at(6_399)).toBeNull()
  })

  it("moves the default to tough on a slow flip, and to missed on a very slow one", () => {
    expect(at(6_400)).toBe("tough")
    expect(at(12_799)).toBe("tough")
    expect(at(12_800)).toBe("missed")
  })

  it("allows more time for a longer answer", () => {
    // 13 characters: slow from 2 × 5900 = 11800 ms.
    expect(
      suggestFlipOutcome({ answer: "la biblioteca", elapsedMs: 11_799 })
    ).toBeNull()
    expect(
      suggestFlipOutcome({ answer: "la biblioteca", elapsedMs: 11_800 })
    ).toBe("tough")
  })

  it("gives no nudge when the time can't be trusted", () => {
    expect(at(null)).toBeNull()
    expect(at(MAX_INFORMATIVE_MS)).toBeNull()
  })
})

describe("suggestChoiceOutcome (#137)", () => {
  // 17 letters across the options: quick up to 2000 + 17 × 100 = 3700 ms, slow from 7400 ms.
  const options = ["dog", "house", "water", "book"] as const

  it("suggests a soft miss for a slow pick", () => {
    expect(suggestChoiceOutcome({ options, elapsedMs: 7_400 })).toBe("tough")
  })

  it("leaves a pick in good time to the default", () => {
    expect(suggestChoiceOutcome({ options, elapsedMs: 1_000 })).toBeNull()
    expect(suggestChoiceOutcome({ options, elapsedMs: 7_300 })).toBeNull()
  })

  it("says nothing without a time, or past the informative cap", () => {
    expect(suggestChoiceOutcome({ options, elapsedMs: null })).toBeNull()
    expect(
      suggestChoiceOutcome({ options, elapsedMs: MAX_INFORMATIVE_MS })
    ).toBeNull()
  })
})

describe("defaultOutcome for a choice (#137)", () => {
  const options = ["dog", "house", "water", "book"]
  const right = { verdict: "exact", matched: "house" } as const
  const pick = (evaluation: typeof right | { verdict: "wrong" } | null) =>
    ({ kind: "choice", evaluation, options }) as const

  it("is got it for a right pick, or tough when it was slow", () => {
    expect(defaultOutcome(pick(right), 2_000, seenCard)).toBe("got_it")
    expect(defaultOutcome(pick(right), 9_000, seenCard)).toBe("tough")
  })

  it("never suggests easy, even for a quick pick", () => {
    expect(defaultOutcome(pick(right), 300, seenCard)).toBe("got_it")
  })

  it("is missed for a wrong pick or a reveal", () => {
    expect(defaultOutcome(pick({ verdict: "wrong" }), 2_000, seenCard)).toBe(
      "missed"
    )
    expect(defaultOutcome(pick(null), 2_000, seenCard)).toBe("missed")
  })

  it("is got it in simple mode, which has no tough", () => {
    expect(defaultOutcome(pick(right), 9_000, seenCard, "simple")).toBe(
      "got_it"
    )
  })

  it("offers the recognition choices", () => {
    expect(attemptChoices(pick(right))).toEqual(["tough", "got_it"])
    expect(attemptChoices(pick(null))).toHaveLength(4)
  })
})

describe("defaultOutcome", () => {
  const wrong = evaluateAnswer("gato", "perro")
  const typed = (evaluation: typeof exact | null) =>
    ({ kind: "typed", evaluation }) as const

  it("is got it for a right answer, never easy by default", () => {
    expect(defaultOutcome(typed(exact), null, seenCard)).toBe("got_it")
    expect(defaultOutcome(typed(exact), 10_000, seenCard)).toBe("got_it")
  })

  it("is missed for a wrong answer or a reveal, so the word comes back", () => {
    expect(defaultOutcome(typed(wrong), 1_000, seenCard)).toBe("missed")
    expect(defaultOutcome(typed(null), 1_000, seenCard)).toBe("missed")
  })

  it("leaves a near miss to the learner, unless timing says which", () => {
    expect(defaultOutcome(typed(near), null, seenCard)).toBeNull()
    expect(defaultOutcome(typed(near), 4_000, seenCard)).toBeNull()
    expect(defaultOutcome(typed(near), 1_000, seenCard)).toBe("got_it")
    expect(defaultOutcome(typed(near), 7_000, seenCard)).toBe("tough")
  })

  it("takes the timing nudge over the default", () => {
    expect(defaultOutcome(typed(exact), 1_000, seenCard)).toBe("easy")
    expect(defaultOutcome(typed(exact), 1_000, newCard)).toBe("got_it")
  })

  it("is got it in simple mode wherever the nudge says tough or easy (#133)", () => {
    const flip = { kind: "flip", answer: "gato" } as const
    expect(defaultOutcome(typed(exact), 1_000, seenCard, "simple")).toBe(
      "got_it"
    )
    expect(defaultOutcome(typed(near), 7_000, seenCard, "simple")).toBe(
      "got_it"
    )
    expect(defaultOutcome(flip, 7_000, seenCard, "simple")).toBe("got_it")
    expect(defaultOutcome(flip, 13_000, seenCard, "simple")).toBe("missed")
    expect(defaultOutcome(typed(near), 4_000, seenCard, "simple")).toBeNull()
  })

  it("nudges in full mode exactly as in assistive", () => {
    expect(defaultOutcome(typed(exact), 1_000, seenCard, "full")).toBe("easy")
    expect(defaultOutcome(typed(wrong), 1_000, seenCard, "full")).toBe("missed")
  })

  it("is got it for a flip, moved down by a slow one", () => {
    const flip = { kind: "flip", answer: "gato" } as const
    expect(defaultOutcome(flip, null, seenCard)).toBe("got_it")
    expect(defaultOutcome(flip, 1_000, seenCard)).toBe("got_it")
    expect(defaultOutcome(flip, 7_000, seenCard)).toBe("tough")
    expect(defaultOutcome(flip, 13_000, seenCard)).toBe("missed")
  })
})

describe("Speed Review (#134)", () => {
  const word = (
    exercise: Exercise,
    term: string,
    answer: string
  ): ExerciseCard => ({
    exercise,
    term,
    answers: [answer],
  })

  it("gives a typed card 5 s plus 0.4 s a letter of its answer, in whole seconds", () => {
    // "gato": 5000 + 4 × 400 = 6600, so 7 s.
    expect(speedReviewMs(word("meaning-typed", "cat", "gato"))).toBe(7_000)
    // The word is the answer when the meaning is the prompt (#247).
    expect(speedReviewMs(word("term-typed", "biblioteca", "library"))).toBe(
      9_000
    )
  })

  it("gives a flip card less, since nothing is typed", () => {
    // "biblioteca": 4000 + 10 × 150 = 5500, so 6 s.
    expect(speedReviewMs(word("picture-flip", "biblioteca", "library"))).toBe(
      6_000
    )
  })

  it("gives a listening card time to hear its word", () => {
    // "cat": 4000 + 3 × 150 + 2000 = 6450, so 7 s.
    expect(speedReviewMs(word("listening-flip", "gato", "cat"))).toBe(7_000)
  })

  it("gives a choice card 3 s plus 0.1 s a letter of every option (#137)", () => {
    // 17 letters: 3000 + 17 × 100 = 4700, so 5 s.
    expect(
      speedReviewMs({
        ...word("meaning-choice", "casa", "house"),
        options: ["dog", "house", "water", "book"],
      })
    ).toBe(5_000)
  })

  it("never gives more than 20 s, under the 30 s a time stops meaning anything", () => {
    const long = word("meaning-typed", "x", "a".repeat(80))
    expect(speedReviewMs(long)).toBe(MAX_SPEED_REVIEW_MS)
    expect(MAX_SPEED_REVIEW_MS).toBeLessThan(MAX_INFORMATIVE_MS)
  })

  it("lets a card whose time ran out be missed, and nothing else", () => {
    expect(attemptChoices({ kind: "time_up" })).toEqual(["missed"])
    expect(defaultOutcome({ kind: "time_up" }, 7_000, seenCard)).toBe("missed")
  })

  it("leaves every other attempt's choices to the Rating Mapper", () => {
    expect(attemptChoices({ kind: "typed", evaluation: exact })).toEqual([
      "got_it",
      "easy",
    ])
    expect(attemptChoices({ kind: "typed", evaluation: null })).toHaveLength(4)
    expect(attemptChoices({ kind: "flip", answer: "gato" })).toHaveLength(4)
  })

  it("follows the grading mode, but a time-up is missed in every mode (#133)", () => {
    for (const mode of ["assistive", "simple", "full"] as const) {
      expect(attemptChoices({ kind: "time_up" }, mode)).toEqual(["missed"])
      expect(defaultOutcome({ kind: "time_up" }, 7_000, seenCard, mode)).toBe(
        "missed"
      )
    }
    expect(attemptChoices({ kind: "flip", answer: "gato" }, "simple")).toEqual([
      "missed",
      "got_it",
    ])
    expect(
      attemptChoices({ kind: "typed", evaluation: exact }, "full")
    ).toHaveLength(4)
  })
})
