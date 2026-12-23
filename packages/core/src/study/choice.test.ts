import { describe, expect, it } from "vitest"
import { seededRandom } from "../random/seeded-random"
import {
  CHOICE_OPTIONS,
  choiceDistractors,
  choiceOptions,
  hasChoice,
} from "./choice"
import type { Exercise, ExerciseCard } from "./exercise"

const word = (
  cardId: string,
  term: string,
  ...answers: string[]
): { cardId: string; term: string; answers: string[] } => ({
  cardId,
  term,
  answers,
})

const course = [
  word("c1", "perro", "dog"),
  word("c2", "gato", "cat"),
  word("c3", "casa", "house", "home"),
  word("c4", "hogar", "home"),
  word("c5", "agua", "water"),
  word("c6", "libro", "book"),
  word("c7", "ser", "to be"),
  word("c8", "estar", "to be"),
  word("c9", "banco", "bank"),
  word("c10", "banco", "bench"),
]

describe("choiceDistractors", () => {
  it("takes the nearest words in course order first", () => {
    const { meanings, terms } =
      choiceDistractors(course, ["c2"], 3).get("c2") ?? {}
    expect(meanings).toEqual(["house", "dog", "home"])
    expect(terms).toEqual(["casa", "perro", "hogar"])
  })

  it('takes the same part of speech first, so a verb isn\'t the only one with "to"', () => {
    const mixed = [
      { ...word("v1", "comer", "to eat"), partOfSpeech: "verb" },
      { ...word("n1", "agua", "water"), partOfSpeech: "noun" },
      { ...word("n2", "pan", "bread"), partOfSpeech: "noun" },
      { ...word("v2", "beber", "to drink"), partOfSpeech: "verb" },
      { ...word("n3", "casa", "house"), partOfSpeech: "noun" },
      { ...word("v3", "ir", "to go"), partOfSpeech: "verb" },
    ]
    const all = choiceDistractors(mixed, ["v1", "n1"], 4)
    // Then the nearest others, when the course has too few of the same.
    expect(all.get("v1")).toEqual({
      meanings: ["to drink", "to go", "water", "bread"],
      terms: ["beber", "ir", "agua", "pan"],
    })
    expect(all.get("n1")?.meanings).toEqual([
      "bread",
      "house",
      "to eat",
      "to drink",
    ])
  })

  it("never offers another meaning the word accepts", () => {
    // hogar's "home" is one of casa's own answers.
    const casa = choiceDistractors(course, ["c3"], 6).get("c3")
    expect(casa?.meanings).not.toContain("home")
  })

  it("never offers a word that also means what the card shows", () => {
    // estar means "to be" too, so it is right for ser's prompt.
    const ser = choiceDistractors(course, ["c7"], 6).get("c7")
    expect(ser?.terms).not.toContain("estar")
    expect(ser?.meanings).not.toContain("to be")
  })

  it("never offers another card's meaning for the same word", () => {
    // Asked what banco means, "bench" is right too.
    const banco = choiceDistractors(course, ["c9"], 6).get("c9")
    expect(banco?.meanings).not.toContain("bench")
    expect(banco?.terms).not.toContain("banco")
  })

  it("keeps each option once, and stops at the pool's size", () => {
    const all = choiceDistractors(course, ["c1"], 6).get("c1")
    expect(all?.meanings).toHaveLength(6)
    expect(new Set(all?.meanings).size).toBe(6)
    expect(new Set(all?.terms).size).toBe(all?.terms.length)
  })

  it("leaves out ids the course doesn't have, and copes with a tiny course", () => {
    expect(choiceDistractors(course, ["nope"], 6).size).toBe(0)
    expect(
      choiceDistractors([word("a", "uno", "one")], ["a"], 6).get("a")
    ).toEqual({ meanings: [], terms: [] })
  })
})

describe("hasChoice", () => {
  it("needs two wrong options, for three to pick from", () => {
    expect(hasChoice(undefined)).toBe(false)
    expect(hasChoice(["dog"])).toBe(false)
    expect(hasChoice(["dog", "cat"])).toBe(true)
  })
})

describe("choiceOptions", () => {
  const distractors = {
    meanings: ["dog", "cat", "water", "book", "bank", "bench"],
    terms: ["perro", "gato", "agua", "libro", "banco", "hogar"],
  }
  const casa = (exercise: Exercise): ExerciseCard => ({
    exercise,
    term: "casa",
    answers: ["house", "home"],
  })

  it("shows the shown meaning among three wrong ones for meaning-choice", () => {
    const options = choiceOptions(
      casa("meaning-choice"),
      distractors,
      seededRandom("a")
    )
    expect(options).toHaveLength(CHOICE_OPTIONS)
    expect(options).toContain("house")
    expect(options).not.toContain("home")
    expect(
      options.every((o) => o === "house" || distractors.meanings.includes(o))
    ).toBe(true)
  })

  it("shows the word among three wrong ones for term-choice", () => {
    const options = choiceOptions(
      casa("term-choice"),
      distractors,
      seededRandom("b")
    )
    expect(options).toHaveLength(CHOICE_OPTIONS)
    expect(options).toContain("casa")
  })

  it("puts the answer anywhere, and repeats with the same seed", () => {
    const places = new Set<number>()
    const random = seededRandom("places")
    for (let i = 0; i < 100; i++) {
      places.add(
        choiceOptions(casa("meaning-choice"), distractors, random).indexOf(
          "house"
        )
      )
    }
    expect(places).toEqual(new Set([0, 1, 2, 3]))
    expect(
      choiceOptions(casa("term-choice"), distractors, seededRandom("x"))
    ).toEqual(
      choiceOptions(casa("term-choice"), distractors, seededRandom("x"))
    )
  })

  it("shows fewer when the course has fewer, and none for other exercises", () => {
    const few = { meanings: ["dog", "cat"], terms: [] }
    expect(choiceOptions(casa("meaning-choice"), few, () => 0.5)).toHaveLength(
      3
    )
    expect(
      choiceOptions(casa("meaning-typed"), distractors, () => 0.5)
    ).toEqual([])
  })

  it("survives a random source that returns 1", () => {
    expect(
      choiceOptions(casa("meaning-choice"), distractors, () => 1)
    ).toHaveLength(CHOICE_OPTIONS)
  })
})
