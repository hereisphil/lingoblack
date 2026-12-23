import { describe, expect, it } from "vitest"
import { evaluateAnswer } from "../answer/evaluate"
import {
  applyOutcome,
  canMarkKnown,
  outcomeChoices,
  previewOutcomeDue,
  recognitionChoices,
  spellingOutcome,
  type AnswerOutcome,
} from "./outcome"
import { applyRating, createProgress, previewDue } from "./progress"

const start = new Date("2026-11-10T15:00:00.000Z")

/** A card that has been reviewed twice and is in the review state. */
function reviewedCard(): {
  progress: ReturnType<typeof createProgress>
  now: Date
} {
  let progress = createProgress("card_1", start)
  for (let i = 0; i < 2; i += 1) {
    progress = applyRating(progress, 3, new Date(progress.due)).progress
  }
  return { progress, now: new Date(progress.due) }
}

describe("outcomeChoices", () => {
  it("offers got it or easy for an exact answer", () => {
    expect(outcomeChoices(evaluateAnswer("gato", "gato"))).toEqual([
      "got_it",
      "easy",
    ])
  })

  it("asks struggle or typo for a near answer", () => {
    expect(outcomeChoices(evaluateAnswer("año", "ano"))).toEqual([
      "tough",
      "got_it",
    ])
    expect(outcomeChoices(evaluateAnswer("manzana", "manzanna"))).toEqual([
      "tough",
      "got_it",
    ])
  })

  it('treats a verb without "to" as a near answer (#312)', () => {
    const bare = evaluateAnswer(["to eat"], "eat", { language: "en" })
    expect(outcomeChoices(bare)).toEqual(["tough", "got_it"])
    expect(outcomeChoices(bare, "simple")).toEqual(["missed", "got_it"])
  })

  it("only allows missed for a wrong answer", () => {
    expect(outcomeChoices(evaluateAnswer("perro", "gato"))).toEqual(["missed"])
  })

  it("lets the learner judge a revealed card from all four, worst first", () => {
    expect(outcomeChoices(null)).toEqual(["missed", "tough", "got_it", "easy"])
  })
})

describe("outcomeChoices with strict spelling (#147)", () => {
  const strict = { strictness: "strict" } as const

  it("grades a word recalled with only a capital or comma off as recalled", () => {
    const capital = evaluateAnswer("Canción", "canción", strict)
    expect(outcomeChoices(capital)).toEqual(["got_it", "easy"])
    expect(outcomeChoices(capital, "simple")).toEqual(["got_it"])
  })

  it("grades a missing accent as it always did", () => {
    const accent = evaluateAnswer("Canción", "Cancion", strict)
    expect(outcomeChoices(accent)).toEqual(["tough", "got_it"])
    expect(outcomeChoices(accent, "simple")).toEqual(["missed", "got_it"])
  })
})

describe("spellingOutcome (#147)", () => {
  it("rates the spelling track by whether the word was written exactly", () => {
    expect(spellingOutcome({ strict: true, errors: [] })).toBe("got_it")
    expect(spellingOutcome({ strict: true, errors: ["case"] })).toBe("missed")
  })

  it("leaves the track alone when spelling wasn't checked strictly", () => {
    expect(spellingOutcome({ strict: false, errors: [] })).toBeNull()
    expect(spellingOutcome(null)).toBeNull()
  })
})

describe("outcomeChoices by grading mode (#133)", () => {
  const exact = evaluateAnswer("gato", "gato")
  const near = evaluateAnswer("manzana", "manzanna")
  const wrong = evaluateAnswer("perro", "gato")

  it("is assistive when no mode is given", () => {
    for (const evaluation of [exact, near, wrong, null]) {
      expect(outcomeChoices(evaluation)).toEqual(
        outcomeChoices(evaluation, "assistive")
      )
    }
  })

  it("simple asks only missed or got it, and nothing the answer settled", () => {
    expect(outcomeChoices(exact, "simple")).toEqual(["got_it"])
    expect(outcomeChoices(near, "simple")).toEqual(["missed", "got_it"])
    expect(outcomeChoices(wrong, "simple")).toEqual(["missed"])
    expect(outcomeChoices(null, "simple")).toEqual(["missed", "got_it"])
  })

  it("full always offers all four, worst first", () => {
    for (const evaluation of [exact, near, wrong, null]) {
      expect(outcomeChoices(evaluation, "full")).toEqual([
        "missed",
        "tough",
        "got_it",
        "easy",
      ])
    }
  })
})

describe("recognitionChoices (#137)", () => {
  const right = { verdict: "exact", matched: "house" } as const
  const wrong = { verdict: "wrong" } as const

  it("offers got it or a guess for a right pick, never easy", () => {
    expect(recognitionChoices(right)).toEqual(["tough", "got_it"])
  })

  it("is missed for a wrong pick, and anything for a reveal", () => {
    expect(recognitionChoices(wrong)).toEqual(["missed"])
    expect(recognitionChoices(null)).toEqual(outcomeChoices(null))
  })

  it("follows simple and full as typed answers do", () => {
    for (const mode of ["simple", "full"] as const) {
      for (const evaluation of [right, wrong, null]) {
        expect(recognitionChoices(evaluation, mode)).toEqual(
          outcomeChoices(evaluation, mode)
        )
      }
    }
  })
})

describe("canMarkKnown", () => {
  it("allows a word the learner has never reviewed", () => {
    expect(canMarkKnown(createProgress("card_1", start))).toBe(true)
  })

  it("refuses a word already in learning, review or relearning", () => {
    const learning = applyOutcome(
      createProgress("card_1", start),
      "missed",
      start
    ).progress
    const { progress: review, now } = reviewedCard()
    const relearning = applyOutcome(review, "missed", now).progress

    expect(learning.state).toBe("learning")
    expect(review.state).toBe("review")
    expect(relearning.state).toBe("relearning")
    for (const progress of [learning, review, relearning]) {
      expect(canMarkKnown(progress)).toBe(false)
    }
  })
})

describe("applyOutcome", () => {
  it.each([
    ["missed", 1],
    ["tough", 2],
    ["got_it", 3],
    ["easy", 4],
    ["known", 4],
  ] as const)("schedules %s like FSRS rating %i", (outcome, rating) => {
    const { progress, now } = reviewedCard()
    const viaOutcome = applyOutcome(progress, outcome, now)
    const viaRating = applyRating(progress, rating, now)

    expect(viaOutcome.progress).toEqual(viaRating.progress)
    expect(viaOutcome.log).toEqual({ ...viaRating.log, outcome })
  })

  it("schedules a known new word as a first review rated Easy, weeks out", () => {
    const fresh = createProgress("card_1", start)
    const known = applyOutcome(fresh, "known", start)

    expect(known.progress).toEqual(applyRating(fresh, 4, start).progress)
    expect(known.log).toMatchObject({ outcome: "known", rating: 4 })
    expect(known.progress.state).toBe("review")
    // FSRS-7 puts a first Easy about 54 days out (#51); weeks, not days.
    const days = (Date.parse(known.progress.due) - start.getTime()) / 86_400_000
    expect(days).toBeGreaterThan(30)
  })

  it("schedules further out for a lower desired retention (#133)", () => {
    const { progress, now } = reviewedCard()
    const dueIn = (desiredRetention: number): number =>
      Date.parse(
        applyOutcome(progress, "got_it", now, { desiredRetention }).progress.due
      )

    expect(dueIn(0.85)).toBeGreaterThan(dueIn(0.9))
    expect(dueIn(0.9)).toBeGreaterThan(dueIn(0.95))
    expect(
      applyOutcome(progress, "got_it", now, { desiredRetention: 0.9 })
    ).toEqual(applyOutcome(progress, "got_it", now))
  })

  it("sends a missed card back to relearning", () => {
    const { progress, now } = reviewedCard()
    expect(applyOutcome(progress, "missed", now).progress.state).toBe(
      "relearning"
    )
  })
})

describe("previewOutcomeDue", () => {
  it("keys each due date by outcome, later for better outcomes", () => {
    const { progress, now } = reviewedCard()
    const byOutcome = previewOutcomeDue(progress, now)
    const byRating = previewDue(progress, now)

    expect(byOutcome).toEqual({
      missed: byRating[1],
      tough: byRating[2],
      got_it: byRating[3],
      easy: byRating[4],
    })
    const order: AnswerOutcome[] = ["missed", "tough", "got_it", "easy"]
    const dates = order.map((outcome) => byOutcome[outcome])
    expect([...dates].sort()).toEqual(dates)
  })

  it("previews with the desired retention it is given (#133)", () => {
    const { progress, now } = reviewedCard()
    const options = { desiredRetention: 0.95 }
    const due = previewOutcomeDue(progress, now, options)

    expect(due.got_it).toBe(
      applyOutcome(progress, "got_it", now, options).progress.due
    )
    expect(due.got_it).not.toBe(previewOutcomeDue(progress, now).got_it)
  })
})
