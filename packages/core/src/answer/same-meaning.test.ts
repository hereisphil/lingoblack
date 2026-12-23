import { describe, expect, it } from "vitest"
import { sameMeaningTerms, type MeaningCard } from "./same-meaning"

// Answers as the Spanish Starter has them (apps/api/courses/spanish-starter.json).
const spanish: MeaningCard[] = [
  { cardId: "ser", term: "ser", answers: ["to be"] },
  { cardId: "estar", term: "estar", answers: ["to be"] },
  { cardId: "amigo", term: "amigo", answers: ["friend"] },
  { cardId: "amiga", term: "amiga", answers: ["friend"] },
  { cardId: "hora", term: "hora", answers: ["hour", "time"] },
  { cardId: "tiempo", term: "tiempo", answers: ["time", "weather"] },
  { cardId: "trabajar", term: "trabajar", answers: ["to work", "work"] },
  { cardId: "trabajo", term: "trabajo", answers: ["work", "job"] },
  { cardId: "casa", term: "casa", answers: ["house", "home"] },
]

describe("sameMeaningTerms", () => {
  const terms = sameMeaningTerms(spanish)

  it("pairs words that share their shown meaning both ways", () => {
    expect(terms.get("ser")).toEqual(["estar"])
    expect(terms.get("estar")).toEqual(["ser"])
    expect(terms.get("amigo")).toEqual(["amiga"])
    expect(terms.get("amiga")).toEqual(["amigo"])
  })

  it("goes by the shown meaning, the first answer, only", () => {
    // tiempo shows "time", which hora also accepts; hora shows "hour", which tiempo doesn't.
    expect(terms.get("tiempo")).toEqual(["hora"])
    expect(terms.get("hora")).toEqual([])
    expect(terms.get("trabajo")).toEqual(["trabajar"])
    expect(terms.get("trabajar")).toEqual([])
  })

  it("gives an empty list to a word no other word shares", () => {
    expect(terms.get("casa")).toEqual([])
  })

  it("matches meanings the way the Evaluator does, and lists each word once", () => {
    const result = sameMeaningTerms([
      { cardId: "a", term: "ami", answers: ["Friend!"] },
      { cardId: "b", term: "amie", answers: [" friend "] },
      { cardId: "c", term: "Amie", answers: ["friend"] },
      { cardId: "d", term: "ami", answers: ["friend"] },
    ])
    expect(result.get("a")).toEqual(["amie"])
    expect(result.get("b")).toEqual(["ami"])
  })

  it("has an entry for every card, and none for an empty course", () => {
    expect([...terms.keys()]).toEqual(spanish.map((card) => card.cardId))
    expect(sameMeaningTerms([]).size).toBe(0)
  })
})
