import { describe, expect, it } from "vitest"
import type { Grading } from "../srs/outcome"
import { createProgress } from "../srs/progress"
import type { Exercise } from "./exercise"
import {
  LEARN_BATCH_SIZE,
  sessionAttempt,
  sessionCounts,
  sessionReducer,
  startLearnSession,
  startSession,
  type SessionCard,
  type SessionEvent,
  type SessionState,
} from "./session-reducer"

type TestCard = SessionCard & { readonly prompt: string }

const now = new Date("2026-11-10T15:00:00.000Z")

function card(
  id: string,
  prompt: string,
  answer: string,
  exercise: Exercise = "meaning-typed"
): TestCard {
  return {
    progress: createProgress(id, now),
    exercise,
    term: prompt,
    answers: [answer],
    prompt,
  }
}

const cat = card("card_cat", "cat", "gato")
const dog = card("card_dog", "dog", "perro")

const submit = (
  answer: string,
  elapsedMs: number | null = 2_000
): SessionEvent => ({
  type: "SUBMIT",
  answer,
  elapsedMs,
})
const reveal: SessionEvent = { type: "REVEAL", elapsedMs: 2_000 }
const flip = (elapsedMs: number | null = 4_000): SessionEvent => ({
  type: "FLIP",
  elapsedMs,
})
const know = (
  elapsedMs: number | null = 1_500,
  grading?: Grading
): SessionEvent => ({ type: "KNOW", elapsedMs, now, grading })
const resolve = (
  outcome: "missed" | "tough" | "got_it" | "easy",
  grading?: Grading
): SessionEvent => ({ type: "RESOLVE", outcome, now, grading })
const choose = (
  option: string,
  elapsedMs: number | null = 3_000
): SessionEvent => ({ type: "CHOOSE", option, elapsedMs })
const restart: SessionEvent = { type: "RESTART" }
const next: SessionEvent = { type: "NEXT" }
const pause: SessionEvent = { type: "PAUSE" }
const resume: SessionEvent = { type: "RESUME" }
const timeUp = (elapsedMs: number | null = 7_000): SessionEvent => ({
  type: "TIME_UP",
  elapsedMs,
})

function run(
  state: SessionState<TestCard>,
  ...events: SessionEvent[]
): SessionState<TestCard> {
  return events.reduce(sessionReducer<TestCard>, state)
}

const prompt = startSession([cat, dog])
const answered = run(prompt, submit("gato"))
const complete = run(
  prompt,
  submit("gato"),
  resolve("got_it"),
  submit("perro"),
  resolve("got_it")
)

describe("startSession", () => {
  it("puts the first card on screen", () => {
    expect(prompt).toEqual({
      status: "prompt",
      queue: [cat, dog],
      finished: [],
      reviews: [],
      upcoming: [],
    })
  })

  it("is complete straight away with no cards", () => {
    expect(startSession([])).toEqual({
      status: "complete",
      finished: [],
      reviews: [],
    })
  })
})

describe("prompt", () => {
  it("SUBMIT evaluates the typed answer against the current card", () => {
    expect(run(prompt, submit("gaot", 2_500))).toEqual({
      status: "answered",
      queue: [cat, dog],
      finished: [],
      reviews: [],
      upcoming: [],
      answer: "gaot",
      evaluation: {
        verdict: "near",
        matched: "gato",
        reason: "typo",
        typos: 1,
        differences: [
          { kind: "letters", at: 2, expected: "to", typedAt: 2, typed: "ot" },
        ],
      },
      // A meaning is typed in the learner's own language: no spelling to track.
      spelling: null,
      elapsedMs: 2_500,
      timeUp: false,
    })
  })

  it("SUBMIT caps the response time and drops a broken one", () => {
    expect(run(prompt, submit("gato", 5 * 60 * 1000))).toMatchObject({
      elapsedMs: 30_000,
    })
    expect(run(prompt, submit("gato", -1))).toMatchObject({ elapsedMs: null })
    expect(run(prompt, submit("gato", null))).toMatchObject({ elapsedMs: null })
  })

  it("REVEAL shows the answer without evaluating anything", () => {
    expect(run(prompt, reveal)).toEqual({
      status: "answered",
      queue: [cat, dog],
      finished: [],
      reviews: [],
      upcoming: [],
      answer: null,
      evaluation: null,
      spelling: null,
      elapsedMs: 2_000,
      timeUp: false,
    })
  })

  it("KNOW settles a new word as known, without a test, and moves on", () => {
    const next = run(prompt, know())
    if (next.status !== "prompt") throw new Error("expected prompt")

    expect(next.queue).toEqual([dog])
    expect(next.finished.map((c) => c.prompt)).toEqual(["cat"])
    expect(next.finished[0]?.progress.state).toBe("review")
    expect(next.reviews).toEqual([
      expect.objectContaining({
        cardId: "card_cat",
        outcome: "known",
        rating: 4,
        durationMs: 1_500,
      }),
    ])
  })

  it("KNOW on the last card completes the session", () => {
    const end = run(prompt, know(), know())
    expect(end.status).toBe("complete")
    if (end.status !== "complete") return
    expect(end.finished.map((c) => c.prompt)).toEqual(["cat", "dog"])
    expect(end.reviews.map((r) => r.outcome)).toEqual(["known", "known"])
  })

  it("KNOW caps the response time and drops a broken one", () => {
    const capped = run(prompt, know(5 * 60 * 1000))
    const broken = run(prompt, know(-1))
    if (capped.status !== "prompt" || broken.status !== "prompt") {
      throw new Error("expected prompt")
    }
    expect(capped.reviews[0]?.durationMs).toBe(30_000)
    expect(broken.reviews[0]?.durationMs).toBeNull()
  })

  it("ignores KNOW on a word that isn't new", () => {
    // Missed once this session, the cat is learning when it comes back.
    const afterMiss = run(
      startSession([cat]),
      submit("nope"),
      resolve("missed")
    )
    expect(afterMiss.status).toBe("prompt")
    expect(sessionReducer(afterMiss, know())).toBe(afterMiss)

    // A word already in review, from an earlier session.
    const reviewed = run(prompt, submit("gato"), resolve("got_it"))
    if (reviewed.status !== "prompt") throw new Error("expected prompt")
    const due = startSession(reviewed.finished)
    expect(sessionReducer(due, know())).toBe(due)
  })

  it.each([
    ["CHOOSE", choose("gato")],
    ["FLIP", flip()],
    ["NEXT", next],
    ["RESOLVE", resolve("got_it")],
    ["RESTART", restart],
    ["RESUME", resume],
  ])("ignores %s on a typed card", (_, event) => {
    expect(sessionReducer(prompt, event)).toBe(prompt)
  })
})

describe("exercises", () => {
  const listening = card("card_cat", "gato", "cat", "listening-flip")
  const picture = card("card_dog", "perro", "dog", "picture-flip")
  const production = card("card_house", "casa", "house", "term-typed")
  const flipping = startSession([listening, picture])

  it("SUBMIT on a term-typed card checks the word, not its meaning", () => {
    const typed = startSession([production])
    expect(run(typed, submit("csa"))).toMatchObject({
      status: "answered",
      evaluation: { verdict: "near", matched: "casa" },
    })
    expect(run(typed, submit("house"))).toMatchObject({
      evaluation: { verdict: "wrong" },
    })
  })

  it("SUBMIT on a term-typed card takes another word with the meaning as near (#247)", () => {
    const ser = {
      ...card("card_ser", "ser", "to be", "term-typed"),
      sameMeaning: ["estar"],
    }
    expect(run(startSession([ser]), submit("estar"))).toMatchObject({
      status: "answered",
      evaluation: { verdict: "near", reason: "other-word", matched: "estar" },
    })
    // Asked the meaning, estar is just a wrong answer.
    const recognition = { ...ser, exercise: "meaning-typed" as const }
    expect(run(startSession([recognition]), submit("estar"))).toMatchObject({
      evaluation: { verdict: "wrong" },
    })
  })

  describe("strict spelling (#147)", () => {
    const cancion = card("card_cancion", "Canción", "song", "term-typed")
    const strict = (answer: string): SessionEvent => ({
      type: "SUBMIT",
      answer,
      elapsedMs: 2_000,
      strictness: "strict",
    })

    it("holds a word typed in the learning language to how it is written", () => {
      const answered = run(startSession([cancion]), strict("cancion"))
      expect(answered).toMatchObject({
        evaluation: { verdict: "near", reason: "accent" },
        spelling: { strict: true, errors: ["accent", "case"] },
      })
      expect(run(startSession([cancion]), strict("Canción"))).toMatchObject({
        evaluation: { verdict: "exact" },
        spelling: { strict: true, errors: [] },
      })
    })

    it("grades recall the forgiving way: a capital alone still offers easy", () => {
      const answered = run(startSession([cancion]), strict("canción"))
      expect(answered).toMatchObject({
        evaluation: { verdict: "near", reason: "case" },
      })
      expect(run(answered, resolve("easy"))).toMatchObject({
        status: "complete",
        reviews: [
          {
            outcome: "easy",
            spelling: { strict: true, errors: ["case"] },
          },
        ],
      })
    })

    it("lets capitals pass on a card whose author said they don't matter", () => {
      const ignoring = { ...cancion, ignoreCase: true }
      expect(run(startSession([ignoring]), strict("canción"))).toMatchObject({
        evaluation: { verdict: "exact" },
        spelling: { strict: true, errors: [] },
      })
    })

    it("checks a meaning the forgiving way, and tracks no spelling for it", () => {
      expect(run(prompt, strict("Gato!"))).toMatchObject({
        evaluation: { verdict: "exact" },
        spelling: null,
      })
    })

    it("tracks the spelling of a forgiving check too, without case or punctuation", () => {
      expect(run(startSession([cancion]), submit("cancion"))).toMatchObject({
        spelling: { strict: false, errors: ["accent"] },
      })
    })

    it("tracks no spelling for a word the learner didn't recall", () => {
      expect(run(startSession([cancion]), strict("musica"))).toMatchObject({
        evaluation: { verdict: "wrong" },
        spelling: null,
      })
    })
  })

  it("SUBMIT checks with the rules of the language the answer is in (#135)", () => {
    const languages = { learning: "fr", answer: "en" }
    const oclock = card("card_heure", "heure", "o'clock")
    const english = {
      type: "SUBMIT",
      answer: "oclock",
      elapsedMs: 2_000,
    } as const
    // English drops apostrophes; with no languages, the default rules count one as a typo.
    expect(
      run(startSession([oclock]), { ...english, languages })
    ).toMatchObject({ evaluation: { verdict: "exact" } })
    expect(run(startSession([oclock]), english)).toMatchObject({
      evaluation: { verdict: "near", reason: "typo" },
    })
    // Asked for the word, the answer is French, which keeps its apostrophes.
    const eau = card("card_eau", "l'eau", "water", "term-typed")
    expect(
      run(startSession([eau]), { ...english, answer: "leau", languages })
    ).toMatchObject({ evaluation: { verdict: "near", reason: "typo" } })
  })

  it("FLIP shows a flip card's answer with nothing to evaluate", () => {
    expect(run(flipping, flip(4_000))).toEqual({
      status: "answered",
      queue: [listening, picture],
      finished: [],
      reviews: [],
      upcoming: [],
      answer: null,
      evaluation: null,
      spelling: null,
      elapsedMs: 4_000,
      timeUp: false,
    })
  })

  it("FLIP caps the response time and drops a broken one", () => {
    expect(run(flipping, flip(5 * 60 * 1000))).toMatchObject({
      elapsedMs: 30_000,
    })
    expect(run(flipping, flip(Number.NaN))).toMatchObject({ elapsedMs: null })
  })

  it("a flipped card takes any outcome the learner picks", () => {
    for (const outcome of ["missed", "tough", "got_it", "easy"] as const) {
      expect(run(flipping, flip(), resolve(outcome)).status).toBe("prompt")
    }
  })

  it("a missed flip card comes back as the same exercise", () => {
    const afterMiss = run(flipping, flip(), resolve("missed"))
    if (afterMiss.status !== "prompt") throw new Error("expected prompt")
    expect(afterMiss.queue.map((c) => c.exercise)).toEqual([
      "picture-flip",
      "listening-flip",
    ])
  })

  it("a session can mix exercises", () => {
    const mixed = startSession([cat, listening, production])
    const end = run(
      mixed,
      submit("gato"),
      resolve("got_it"),
      flip(),
      resolve("tough"),
      submit("casa"),
      resolve("easy")
    )
    expect(end.status).toBe("complete")
    if (end.status !== "complete") return
    expect(end.reviews.map((r) => r.outcome)).toEqual([
      "got_it",
      "tough",
      "easy",
    ])
  })

  it.each([
    ["SUBMIT", submit("cat")],
    ["CHOOSE", choose("cat")],
    ["REVEAL", reveal],
    ["NEXT", next],
    ["RESOLVE", resolve("got_it")],
    ["RESTART", restart],
    ["RESUME", resume],
  ])("ignores %s on a flip card", (_, event) => {
    expect(sessionReducer(flipping, event)).toBe(flipping)
  })

  it("ignores FLIP once a flip card is answered", () => {
    const flipped = run(flipping, flip())
    expect(sessionReducer(flipped, flip())).toBe(flipped)
  })

  describe("choice (#137)", () => {
    const meaningChoice = {
      ...card("card_casa", "casa", "house", "meaning-choice"),
      options: ["dog", "house", "water", "book"],
    }
    const termChoice = {
      ...card("card_ser", "ser", "to be", "term-choice"),
      sameMeaning: ["estar"],
      options: ["tener", "ser", "estar", "ir"],
    }
    const choosing = startSession([meaningChoice, termChoice])

    it("CHOOSE checks the pick against the card's answer", () => {
      expect(run(choosing, choose("house", 2_500))).toEqual({
        status: "answered",
        queue: [meaningChoice, termChoice],
        finished: [],
        reviews: [],
        upcoming: [],
        answer: "house",
        evaluation: { verdict: "exact", matched: "house" },
        spelling: null,
        elapsedMs: 2_500,
        timeUp: false,
      })
      expect(run(choosing, choose("dog"))).toMatchObject({
        answer: "dog",
        evaluation: { verdict: "wrong" },
      })
    })

    it("CHOOSE on a term-choice card asks for the word, and takes another word as near", () => {
      const ser = startSession([termChoice])
      expect(run(ser, choose("ser"))).toMatchObject({
        evaluation: { verdict: "exact", matched: "ser" },
      })
      expect(run(ser, choose("estar"))).toMatchObject({
        evaluation: { verdict: "near", reason: "other-word" },
      })
    })

    it("ignores a pick that isn't one of the card's options", () => {
      expect(sessionReducer(choosing, choose("home"))).toBe(choosing)
    })

    it("CHOOSE caps the response time and drops a broken one", () => {
      expect(run(choosing, choose("house", 5 * 60 * 1000))).toMatchObject({
        elapsedMs: 30_000,
      })
      expect(run(choosing, choose("house", Number.NaN))).toMatchObject({
        elapsedMs: null,
      })
    })

    it("a right pick is got it or a guess, never easy", () => {
      const right = run(choosing, choose("house"))
      expect(sessionReducer(right, resolve("easy"))).toBe(right)
      expect(sessionReducer(right, resolve("missed"))).toBe(right)
      expect(run(right, resolve("tough"))).toMatchObject({
        status: "prompt",
        reviews: [{ outcome: "tough", exercise: "meaning-choice" }],
      })
    })

    it("a wrong pick is missed, and the card comes back as the same exercise", () => {
      const wrong = run(choosing, choose("dog"))
      expect(sessionReducer(wrong, resolve("got_it"))).toBe(wrong)
      const after = run(wrong, resolve("missed"))
      if (after.status !== "prompt") throw new Error("expected prompt")
      expect(after.queue.map((c) => c.exercise)).toEqual([
        "term-choice",
        "meaning-choice",
      ])
      expect(after.queue[1]?.options).toEqual(meaningChoice.options)
    })

    it("follows the learner's grading mode", () => {
      const right = run(choosing, choose("house"))
      const full = { mode: "full", desiredRetention: 0.9 } as const
      const simple = { mode: "simple", desiredRetention: 0.9 } as const
      expect(run(right, resolve("easy", full)).status).toBe("prompt")
      expect(sessionReducer(right, resolve("tough", simple))).toBe(right)
      expect(run(right, resolve("got_it", simple)).status).toBe("prompt")
    })

    it("REVEAL shows the answer without a pick, and takes any outcome", () => {
      const revealed = run(choosing, reveal)
      expect(revealed).toMatchObject({
        status: "answered",
        answer: null,
        evaluation: null,
      })
      for (const outcome of ["missed", "tough", "got_it", "easy"] as const) {
        expect(run(revealed, resolve(outcome)).status).toBe("prompt")
      }
    })

    it.each([
      ["SUBMIT", submit("house")],
      ["FLIP", flip()],
      ["NEXT", next],
      ["RESOLVE", resolve("got_it")],
      ["RESTART", restart],
      ["RESUME", resume],
    ])("ignores %s on a choice card", (_, event) => {
      expect(sessionReducer(choosing, event)).toBe(choosing)
    })

    it("ignores CHOOSE once a choice card is answered", () => {
      const picked = run(choosing, choose("house"))
      expect(sessionReducer(picked, choose("dog"))).toBe(picked)
    })
  })
})

describe("sessionAttempt", () => {
  const answeredOf = (
    state: SessionState<TestCard>
  ): Extract<SessionState<TestCard>, { status: "answered" }> => {
    if (state.status !== "answered") throw new Error("expected answered")
    return state
  }

  it("names what turned the card over", () => {
    expect(sessionAttempt(answeredOf(answered))).toEqual({
      kind: "typed",
      evaluation: { verdict: "exact", matched: "gato" },
    })
    expect(sessionAttempt(answeredOf(run(prompt, timeUp())))).toEqual({
      kind: "time_up",
    })
    const picture = startSession([
      card("card_dog", "perro", "dog", "picture-flip"),
    ])
    expect(sessionAttempt(answeredOf(run(picture, flip())))).toEqual({
      kind: "flip",
      answer: "perro",
    })
    const choice = startSession([
      {
        ...card("card_casa", "casa", "house", "meaning-choice"),
        options: ["house", "dog"],
      },
    ])
    expect(sessionAttempt(answeredOf(run(choice, choose("dog"))))).toEqual({
      kind: "choice",
      evaluation: { verdict: "wrong" },
      options: ["house", "dog"],
    })
  })
})

describe("answered", () => {
  it("RESOLVE schedules the card and moves to the next one", () => {
    const next = run(answered, resolve("got_it"))
    if (next.status !== "prompt") throw new Error("expected prompt")

    expect(next.queue).toEqual([dog])
    expect(next.finished).toHaveLength(1)
    expect(next.finished[0]?.prompt).toBe("cat")
    expect(next.finished[0]?.progress.reps).toBe(1)
    expect(next.reviews).toEqual([
      expect.objectContaining({
        cardId: "card_cat",
        outcome: "got_it",
        rating: 3,
        durationMs: 2_000,
      }),
    ])
  })

  it("RESOLVE on the last card completes the session", () => {
    expect(complete.status).toBe("complete")
    if (complete.status !== "complete") return
    expect(complete.finished.map((c) => c.prompt)).toEqual(["cat", "dog"])
    expect(complete.reviews.map((r) => r.cardId)).toEqual([
      "card_cat",
      "card_dog",
    ])
  })

  it("RESOLVE missed sends the card to the back until it is no longer missed", () => {
    const afterMiss = run(prompt, submit("nope"), resolve("missed"))
    if (afterMiss.status !== "prompt") throw new Error("expected prompt")
    expect(afterMiss.queue.map((c) => c.prompt)).toEqual(["dog", "cat"])
    expect(afterMiss.finished).toEqual([])
    expect(afterMiss.queue[1]?.progress.lapses).toBe(0)
    expect(afterMiss.queue[1]?.progress.reps).toBe(1)

    const end = run(
      afterMiss,
      submit("perro"),
      resolve("got_it"),
      submit("gato"), // the requeued cat, now answered
      resolve("got_it")
    )
    expect(end.status).toBe("complete")
    if (end.status !== "complete") return
    expect(end.finished.map((c) => c.prompt)).toEqual(["dog", "cat"])
    expect(end.reviews.map((r) => [r.cardId, r.outcome])).toEqual([
      ["card_cat", "missed"],
      ["card_dog", "got_it"],
      ["card_cat", "got_it"],
    ])
  })

  it("RESOLVE missed on the only card shows it again", () => {
    const solo = startSession([cat])
    const again = run(solo, reveal, resolve("missed"))
    expect(again).toMatchObject({ status: "prompt", finished: [] })
    if (again.status !== "prompt") return
    expect(again.queue.map((c) => c.prompt)).toEqual(["cat"])
  })

  it("RESOLVE ignores an outcome the answer doesn't allow", () => {
    const wrong = run(prompt, submit("perro"))
    expect(sessionReducer(wrong, resolve("got_it"))).toBe(wrong)

    const exact = run(prompt, submit("gato"))
    expect(sessionReducer(exact, resolve("missed"))).toBe(exact)
  })

  it("RESOLVE follows the grading mode it is given (#133)", () => {
    const simple = { mode: "simple", desiredRetention: 0.9 } as const
    const full = { mode: "full", desiredRetention: 0.9 } as const
    const exact = run(prompt, submit("gato"))
    const wrong = run(prompt, submit("perro"))
    const revealed = run(prompt, reveal)

    expect(sessionReducer(revealed, resolve("tough", simple))).toBe(revealed)
    expect(sessionReducer(exact, resolve("easy", simple))).toBe(exact)
    expect(sessionReducer(wrong, resolve("got_it", full)).status).toBe("prompt")
  })

  it("RESOLVE and KNOW schedule with the desired retention they are given", () => {
    const grading = { mode: "assistive", desiredRetention: 0.95 } as const
    const dueOf = (state: SessionState<TestCard>): string | undefined =>
      state.status === "paused" ? undefined : state.finished[0]?.progress.due
    const strict = run(prompt, submit("gato"), resolve("got_it", grading))
    const relaxed = run(prompt, submit("gato"), resolve("got_it"))
    expect(Date.parse(dueOf(strict) ?? "")).toBeLessThan(
      Date.parse(dueOf(relaxed) ?? "")
    )

    const knownStrict = run(prompt, know(1_500, grading))
    const known = run(prompt, know())
    expect(Date.parse(dueOf(knownStrict) ?? "")).toBeLessThan(
      Date.parse(dueOf(known) ?? "")
    )
  })

  it("RESOLVE accepts any outcome after a reveal", () => {
    for (const outcome of ["missed", "tough", "got_it", "easy"] as const) {
      expect(run(prompt, reveal, resolve(outcome)).status).toBe("prompt")
    }
  })

  it.each([
    ["SUBMIT", submit("gato")],
    ["CHOOSE", choose("gato")],
    ["REVEAL", reveal],
    ["FLIP", flip()],
    ["KNOW", know()],
    ["NEXT", next],
    ["RESTART", restart],
    ["RESUME", resume],
    ["TIME_UP", timeUp()],
  ])("ignores %s", (_, event) => {
    expect(sessionReducer(answered, event)).toBe(answered)
  })
})

describe("complete", () => {
  it("RESTART studies the finished cards again, keeping their progress", () => {
    const again = run(complete, restart)
    expect(again).toMatchObject({ status: "prompt", finished: [], reviews: [] })
    if (again.status !== "prompt" || complete.status !== "complete") return
    expect(again.queue).toEqual(complete.finished)
  })

  it.each([
    ["SUBMIT", submit("gato")],
    ["CHOOSE", choose("gato")],
    ["REVEAL", reveal],
    ["FLIP", flip()],
    ["KNOW", know()],
    ["NEXT", next],
    ["RESOLVE", resolve("got_it")],
    ["PAUSE", pause],
    ["RESUME", resume],
    ["TIME_UP", timeUp()],
  ])("ignores %s", (_, event) => {
    expect(sessionReducer(complete, event)).toBe(complete)
  })
})

const words = ["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete"].map(
  (word, i) => card(`card_${word}`, word, String(i + 1))
)
/** Fisher–Yates keeps the order when every pick is the last item. */
const keep = (): number => 0.999
/** Picks the first item every time: a visible, repeatable shuffle. */
const rotate = (): number => 0
const learn = startLearnSession(words, { random: keep, batchSize: 3 })

function prompts(state: SessionState<TestCard>): string[] {
  return state.status === "complete" || state.status === "paused"
    ? []
    : state.queue.map((c) => c.prompt)
}

describe("startLearnSession", () => {
  it("meets the first batch, in course order", () => {
    expect(learn).toMatchObject({ status: "meet", batchSize: 3 })
    expect(prompts(learn)).toEqual(["uno", "dos", "tres"])
  })

  it("batches LEARN_BATCH_SIZE words by default", () => {
    expect(LEARN_BATCH_SIZE).toBe(5)
    const first = startLearnSession(words, { random: keep })
    expect(first).toMatchObject({ status: "meet", batchSize: 5 })
    expect(sessionCounts(first)).toEqual({ settled: 0, total: 7 })
  })

  it("shuffles each practice round with the randomness it is given", () => {
    const shuffledRound = run(
      startLearnSession(words, { random: rotate, batchSize: 3 }),
      next,
      next,
      next
    )
    expect(shuffledRound.status).toBe("prompt")
    expect(prompts(shuffledRound)).not.toEqual(["uno", "dos", "tres"])
    expect([...prompts(shuffledRound)].sort()).toEqual(["dos", "tres", "uno"])
  })

  it("is complete straight away with no cards", () => {
    expect(startLearnSession([], { random: keep })).toEqual({
      status: "complete",
      finished: [],
      reviews: [],
    })
  })
})

describe("meet", () => {
  it("NEXT shows the next word in the batch and saves nothing", () => {
    const second = run(learn, next)
    expect(second).toMatchObject({ status: "meet", batchSize: 3, reviews: [] })
    expect(prompts(second)).toEqual(["dos", "tres"])
  })

  it("NEXT on the batch's last word starts practicing it", () => {
    const practice = run(learn, next, next, next)
    expect(practice).toMatchObject({ status: "prompt", reviews: [] })
    expect(prompts(practice)).toEqual(["uno", "dos", "tres"])
    // Meeting didn't touch progress: the first practice is the first review.
    if (practice.status !== "prompt") return
    expect(practice.queue[0].progress.state).toBe("new")
  })

  it("the next batch starts once every word in the round is settled", () => {
    const practice = run(learn, next, next, next)
    const afterMiss = run(practice, submit("nope"), resolve("missed"))
    // A missed word comes back later in the round, not in the next batch.
    expect(prompts(afterMiss)).toEqual(["dos", "tres", "uno"])

    const nextBatch = run(
      afterMiss,
      submit("2"),
      resolve("got_it"),
      submit("3"),
      resolve("got_it"),
      submit("1"),
      resolve("got_it")
    )
    expect(nextBatch).toMatchObject({ status: "meet", batchSize: 3 })
    expect(prompts(nextBatch)).toEqual(["cuatro", "cinco", "seis"])
    expect(sessionCounts(nextBatch)).toEqual({ settled: 3, total: 7 })
  })

  it("a last batch of one word is met, then practiced, then the session completes", () => {
    const lastBatch = run(
      learn,
      next,
      next,
      next,
      ...["1", "2", "3"].flatMap((a) => [submit(a), resolve("got_it")]),
      next,
      next,
      next,
      ...["4", "5", "6"].flatMap((a) => [submit(a), resolve("got_it")])
    )
    expect(lastBatch).toMatchObject({ status: "meet", batchSize: 1 })
    expect(prompts(lastBatch)).toEqual(["siete"])
    const end = run(lastBatch, next, submit("7"), resolve("easy"))
    expect(end.status).toBe("complete")
    if (end.status !== "complete") return
    expect(end.finished).toHaveLength(7)
    expect(end.reviews.map((r) => r.outcome)).not.toContain("known")
  })

  it("KNOW settles the word as known and drops it from the practice", () => {
    const known = run(learn, know())
    expect(known).toMatchObject({ status: "meet", batchSize: 3 })
    expect(prompts(known)).toEqual(["dos", "tres"])
    expect(sessionCounts(known)).toEqual({ settled: 1, total: 7 })
    if (known.status !== "meet") return
    expect(known.finished.map((c) => c.prompt)).toEqual(["uno"])
    expect(known.reviews).toEqual([
      expect.objectContaining({ cardId: "card_uno", outcome: "known" }),
    ])

    const practice = run(known, next, next)
    expect(practice.status).toBe("prompt")
    expect(prompts(practice)).toEqual(["dos", "tres"])
  })

  it("KNOW on every word in a batch skips its practice", () => {
    const skipped = run(learn, know(), know(), know())
    expect(skipped).toMatchObject({ status: "meet", batchSize: 3 })
    expect(prompts(skipped)).toEqual(["cuatro", "cinco", "seis"])
  })

  it("KNOW on the last word of the last batch completes the session", () => {
    const solo = startLearnSession([cat], { random: keep })
    const end = run(solo, know())
    expect(end).toMatchObject({ status: "complete" })
  })

  it("ignores KNOW on a word that isn't new", () => {
    const reviewed = run(prompt, submit("gato"), resolve("got_it"))
    if (reviewed.status !== "prompt") throw new Error("expected prompt")
    const meetingOld = startLearnSession(reviewed.finished, { random: keep })
    expect(meetingOld.status).toBe("meet")
    expect(sessionReducer(meetingOld, know())).toBe(meetingOld)
  })

  it.each([
    ["SUBMIT", submit("1")],
    ["CHOOSE", choose("1")],
    ["REVEAL", reveal],
    ["FLIP", flip()],
    ["RESOLVE", resolve("got_it")],
    ["RESTART", restart],
    ["RESUME", resume],
    ["TIME_UP", timeUp()],
  ])("ignores %s", (_, event) => {
    expect(sessionReducer(learn, event)).toBe(learn)
  })
})

describe("Speed Review: TIME_UP", () => {
  it("turns the card over with nothing typed, and caps the time", () => {
    expect(run(prompt, timeUp(45_000))).toEqual({
      status: "answered",
      queue: [cat, dog],
      finished: [],
      reviews: [],
      upcoming: [],
      answer: null,
      evaluation: null,
      spelling: null,
      elapsedMs: 30_000,
      timeUp: true,
    })
  })

  it("turns a flip card over too", () => {
    const flipping = startSession([
      card("card_cat", "cat", "gato", "picture-flip"),
    ])
    expect(run(flipping, timeUp())).toMatchObject({
      status: "answered",
      timeUp: true,
    })
  })

  it("only lets missed resolve it, and the word comes back", () => {
    const timedOut = run(prompt, timeUp())
    for (const outcome of ["tough", "got_it", "easy"] as const) {
      expect(sessionReducer(timedOut, resolve(outcome))).toBe(timedOut)
    }
    const after = run(timedOut, resolve("missed"))
    expect(after).toMatchObject({
      status: "prompt",
      queue: [dog, { term: "cat" }],
      reviews: [
        { outcome: "missed", durationMs: 7_000, exercise: "meaning-typed" },
      ],
    })
  })

  it("leaves a typed answer's choices as they were", () => {
    expect(run(prompt, submit("gato"))).toMatchObject({ timeUp: false })
    expect(run(prompt, reveal)).toMatchObject({ timeUp: false })
  })
})

describe("paused", () => {
  const meeting = startLearnSession(words, { random: keep, batchSize: 3 })

  it.each([
    ["meet", meeting],
    ["prompt", prompt],
    ["answered", answered],
  ])(
    "PAUSE hides the card from %s, and RESUME brings that state back as it was",
    (_, state) => {
      const paused = run(state, pause)
      expect(paused).toEqual({ status: "paused", resume: state })
      expect(sessionReducer(paused, resume)).toBe(state)
    }
  )

  it("counts the paused state's words", () => {
    expect(sessionCounts(run(prompt, pause))).toEqual(sessionCounts(prompt))
    expect(sessionCounts(run(meeting, pause))).toEqual(sessionCounts(meeting))
  })

  it("keeps a Speed Review card's time up through a pause", () => {
    const timedOut = run(prompt, timeUp())
    expect(run(timedOut, pause, resume)).toBe(timedOut)
  })

  const paused = run(prompt, pause)
  it.each([
    ["SUBMIT", submit("gato")],
    ["CHOOSE", choose("gato")],
    ["REVEAL", reveal],
    ["FLIP", flip()],
    ["KNOW", know()],
    ["NEXT", next],
    ["RESOLVE", resolve("got_it")],
    ["RESTART", restart],
    ["PAUSE", pause],
    ["TIME_UP", timeUp()],
  ])("ignores %s", (_, event) => {
    expect(sessionReducer(paused, event)).toBe(paused)
  })
})

describe("sessionCounts", () => {
  it("counts a review session's cards", () => {
    expect(sessionCounts(prompt)).toEqual({ settled: 0, total: 2 })
    expect(
      sessionCounts(run(prompt, submit("gato"), resolve("got_it")))
    ).toEqual({
      settled: 1,
      total: 2,
    })
    expect(sessionCounts(complete)).toEqual({ settled: 2, total: 2 })
  })

  it("counts a requeued word once", () => {
    const afterMiss = run(prompt, submit("nope"), resolve("missed"))
    expect(sessionCounts(afterMiss)).toEqual({ settled: 0, total: 2 })
  })

  it("counts the batches still ahead while one is practiced", () => {
    const practice = run(learn, next, next, next)
    expect(practice.status).toBe("prompt")
    expect(sessionCounts(practice)).toEqual({ settled: 0, total: 7 })
  })
})

it("never changes the state it is given", () => {
  const frozen = Object.freeze(startSession([cat, dog]))
  const copy = structuredClone(frozen)
  run(frozen, submit("gato"), resolve("got_it"))
  expect(frozen).toEqual(copy)

  const meeting = Object.freeze(learn)
  const meetingCopy = structuredClone(meeting)
  run(meeting, know(), next, next, submit("2"), resolve("got_it"))
  expect(meeting).toEqual(meetingCopy)
})
