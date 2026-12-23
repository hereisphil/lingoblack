import { describe, expect, it } from "vitest"
import { evaluateAnswer, recallVerdict, spellingCheck } from "./evaluate"
import { normalizeAnswer, removeAccents, stripAccents } from "./normalize"

describe("normalizeAnswer", () => {
  it("ignores case, extra spaces and punctuation", () => {
    expect(normalizeAnswer("  ¿Qué   TAL? ")).toBe("qué tal")
    expect(normalizeAnswer("arc-en-ciel")).toBe("arc en ciel")
  })

  it("treats composed and decomposed accents as the same text", () => {
    expect(normalizeAnswer("an\u0303o")).toBe(normalizeAnswer("a\u00F1o"))
  })
})

describe("stripAccents", () => {
  it("removes accents and keeps the base letters", () => {
    expect(stripAccents("año ça über été")).toBe("ano ca uber ete")
  })

  it("spells out œ, æ and ß, which have no accent to remove", () => {
    expect(stripAccents("œuf sœur Œil")).toBe("oeuf soeur OEil")
    expect(stripAccents("Æsop ægis")).toBe("AEsop aegis")
    expect(stripAccents("straße STRAẞE")).toBe("strasse STRASSE")
  })
})

describe("removeAccents", () => {
  it("keeps œ, æ and ß as single letters", () => {
    expect(removeAccents("sœur straße été")).toBe("sœur straße ete")
  })
})

describe("evaluateAnswer", () => {
  it("is exact when only case, spacing or punctuation differ", () => {
    expect(evaluateAnswer("¿Qué tal?", "  QUÉ  tal ")).toEqual({
      verdict: "exact",
      matched: "¿Qué tal?",
    })
  })

  it("is near, not exact, when only accents are missing or wrong", () => {
    expect(evaluateAnswer("año", "ano")).toEqual({
      verdict: "near",
      matched: "año",
      reason: "accent",
      typos: 0,
      differences: [
        { kind: "accent", at: 1, expected: "ñ", typedAt: 1, typed: "n" },
      ],
    })
    expect(evaluateAnswer("café", "cafè").verdict).toBe("near")
    expect(evaluateAnswer("¿Qué tal?", "que tal")).toMatchObject({
      verdict: "near",
      reason: "accent",
    })
  })

  it("is near, as a missing accent, when œ is typed as oe (#288)", () => {
    expect(evaluateAnswer("œuf", "oeuf")).toEqual({
      verdict: "near",
      matched: "œuf",
      reason: "accent",
      typos: 0,
      differences: [
        { kind: "accent", at: 0, expected: "œ", typedAt: 0, typed: "oe" },
      ],
    })
    expect(evaluateAnswer("sœur", "soeur")).toMatchObject({
      verdict: "near",
      matched: "sœur",
      reason: "accent",
    })
    expect(evaluateAnswer("œil", "oeil")).toMatchObject({
      verdict: "near",
      matched: "œil",
      reason: "accent",
    })
    expect(evaluateAnswer("œuf", "OEUF")).toMatchObject({
      verdict: "near",
      reason: "accent",
    })
    expect(evaluateAnswer("Straße", "strasse")).toMatchObject({
      verdict: "near",
      reason: "accent",
    })
  })

  it("is exact when œ is typed as œ, in either case", () => {
    expect(evaluateAnswer("œuf", "œuf")).toEqual({
      verdict: "exact",
      matched: "œuf",
    })
    expect(evaluateAnswer("œuf", "ŒUF").verdict).toBe("exact")
    expect(evaluateAnswer("sœur", "sœur").verdict).toBe("exact")
  })

  it("counts œ as one letter when it decides how many typos to forgive", () => {
    // œuf and œil are 3 letters, so no typos, though compared as "oeuf" and "oeil"
    expect(evaluateAnswer("œuf", "oeuv")).toEqual({ verdict: "wrong" })
    expect(evaluateAnswer("œil", "oel")).toEqual({ verdict: "wrong" })
    // sœur is 4 letters: 1 typo on top of the spelled-out œ
    expect(evaluateAnswer("sœur", "soeut")).toEqual({
      verdict: "near",
      matched: "sœur",
      reason: "typo",
      typos: 1,
      differences: [
        { kind: "accent", at: 1, expected: "œ", typedAt: 1, typed: "oe" },
        { kind: "letters", at: 3, expected: "r", typedAt: 4, typed: "t" },
      ],
    })
  })

  it("forgives a typo in a longer word", () => {
    expect(evaluateAnswer("manzana", "manzanna")).toEqual({
      verdict: "near",
      matched: "manzana",
      reason: "typo",
      typos: 1,
      differences: [
        { kind: "letters", at: 6, expected: "", typedAt: 6, typed: "n" },
      ],
    })
    expect(evaluateAnswer("gracias", "garcias")).toMatchObject({
      verdict: "near",
      typos: 1,
    })
  })

  it("counts typos after ignoring accents", () => {
    expect(evaluateAnswer("canción", "cancin")).toMatchObject({
      verdict: "near",
      reason: "typo",
      typos: 1,
    })
  })

  it("forgives nothing in a 1–3 letter word, where one letter is another word", () => {
    expect(evaluateAnswer("sol", "sal")).toEqual({ verdict: "wrong" })
  })

  it("scales the typos it forgives with length, up to the cap", () => {
    // 4–7 characters: 1 typo
    expect(evaluateAnswer("gato", "gaot").verdict).toBe("near")
    expect(evaluateAnswer("gato", "gtao").verdict).toBe("near")
    expect(evaluateAnswer("gato", "pata").verdict).toBe("wrong")
    // 8+ characters: 2 typos
    expect(evaluateAnswer("biblioteca", "bibloteka").verdict).toBe("near")
    // never more than 2
    expect(
      evaluateAnswer("internacionalización", "internasionalisasion").verdict
    ).toBe("wrong")
  })

  it("is wrong for a different word or a blank answer", () => {
    expect(evaluateAnswer("perro", "gato")).toEqual({ verdict: "wrong" })
    expect(evaluateAnswer("perro", "   ")).toEqual({ verdict: "wrong" })
    expect(evaluateAnswer("perro", "?!")).toEqual({ verdict: "wrong" })
  })

  it("picks the closest of several accepted answers", () => {
    const accepted = ["the car", "the automobile"]
    expect(evaluateAnswer(accepted, "the automobile")).toEqual({
      verdict: "exact",
      matched: "the automobile",
    })
    expect(evaluateAnswer(accepted, "the automobil")).toMatchObject({
      verdict: "near",
      matched: "the automobile",
    })
  })

  it("prefers an exact match over a near one, and accents over typos", () => {
    expect(evaluateAnswer(["cafe", "café"], "café")).toEqual({
      verdict: "exact",
      matched: "café",
    })
    expect(evaluateAnswer(["mañana", "manzana"], "manana")).toMatchObject({
      verdict: "near",
      matched: "mañana",
      reason: "accent",
    })
  })

  it("is near when the learner typed another word that is right for the prompt", () => {
    expect(evaluateAnswer("ser", "estar", { otherWords: ["estar"] })).toEqual({
      verdict: "near",
      matched: "estar",
      reason: "other-word",
      typos: 0,
      differences: [],
    })
    expect(
      evaluateAnswer("hora", "TIEMPO.", { otherWords: ["tiempo"] })
    ).toMatchObject({ reason: "other-word", matched: "tiempo" })
  })

  it("forgives wrong accents in another word, but no typos", () => {
    expect(
      evaluateAnswer("ser", "éstar", { otherWords: ["estar"] })
    ).toMatchObject({ reason: "other-word" })
    expect(evaluateAnswer("ser", "estra", { otherWords: ["estar"] })).toEqual({
      verdict: "wrong",
    })
  })

  it("prefers the card's own word, even with a typo, over another word", () => {
    expect(
      evaluateAnswer("amigo", "amigo", { otherWords: ["amigo"] })
    ).toMatchObject({ verdict: "exact" })
    expect(
      evaluateAnswer("trabajo", "trabajp", { otherWords: ["trabajp"] })
    ).toMatchObject({ reason: "typo", matched: "trabajo" })
  })

  it("is wrong for a blank answer whatever the other words", () => {
    expect(evaluateAnswer("ser", " ", { otherWords: ["", "estar"] })).toEqual({
      verdict: "wrong",
    })
  })

  it("rejects a card with no accepted answers", () => {
    expect(() => evaluateAnswer([], "hola")).toThrow(RangeError)
  })
})

describe("evaluateAnswer, strict (#147)", () => {
  const strict = { strictness: "strict" } as const

  it("is exact only as written, with invisible differences removed", () => {
    expect(evaluateAnswer("Canción", "Canción", strict)).toEqual({
      verdict: "exact",
      matched: "Canción",
    })
    expect(evaluateAnswer("año", " año ", strict).verdict).toBe("exact")
    expect(evaluateAnswer("a veces", "a  veces", strict).verdict).toBe("exact")
  })

  it("is near, for a capital, punctuation or a space the forgiving check ignores", () => {
    expect(evaluateAnswer("Canción", "canción", strict)).toEqual({
      verdict: "near",
      matched: "Canción",
      reason: "case",
      typos: 0,
      differences: [
        { kind: "case", at: 0, expected: "C", typedAt: 0, typed: "c" },
      ],
    })
    expect(evaluateAnswer("¿Qué?", "Qué", strict)).toMatchObject({
      verdict: "near",
      reason: "punctuation",
    })
    expect(evaluateAnswer("c'est", "c' est", strict)).toMatchObject({
      verdict: "near",
      reason: "spacing",
    })
    // The forgiving check already counts a missing space as a typo.
    expect(evaluateAnswer("a veces", "aveces", strict)).toMatchObject({
      reason: "typo",
      differences: [{ kind: "spacing" }],
    })
  })

  it("keeps the forgiving reason, and lists every slip", () => {
    expect(evaluateAnswer("Canción", "cancion", strict)).toMatchObject({
      verdict: "near",
      reason: "accent",
      differences: [
        { kind: "case", at: 0 },
        { kind: "accent", at: 5 },
      ],
    })
    expect(evaluateAnswer("manzana", "Manzanna", strict)).toMatchObject({
      verdict: "near",
      reason: "typo",
      typos: 1,
      differences: [{ kind: "case" }, { kind: "letters" }],
    })
    expect(evaluateAnswer("perro", "gato", strict)).toEqual({
      verdict: "wrong",
    })
  })

  it("lets capitals pass when they don't matter for the card", () => {
    expect(
      evaluateAnswer("Canción", "canción", { ...strict, caseMatters: false })
    ).toEqual({ verdict: "exact", matched: "Canción" })
    expect(
      evaluateAnswer("¿Qué?", "qué", { ...strict, caseMatters: false })
    ).toMatchObject({ reason: "punctuation" })
  })

  it("matches the accepted answer as written before a closer forgiving one", () => {
    expect(
      evaluateAnswer(["arc en ciel", "arc-en-ciel"], "arc-en-ciel", strict)
    ).toEqual({ verdict: "exact", matched: "arc-en-ciel" })
  })

  it("leaves another right word as it was", () => {
    expect(
      evaluateAnswer("ser", "Estar", { ...strict, otherWords: ["estar"] })
    ).toMatchObject({ verdict: "near", reason: "other-word", differences: [] })
  })

  it("holds what a language's policy forgives to how it is written (#135)", () => {
    // English drops apostrophes, so the forgiving check calls "oclock" exact.
    const english = { ...strict, language: "en" }
    expect(evaluateAnswer("o'clock", "oclock", english)).toMatchObject({
      verdict: "near",
      reason: "punctuation",
    })
    expect(evaluateAnswer("o'clock", "o'clock", english).verdict).toBe("exact")
  })

  it("leaves out the vowel points a language leaves out of everyday writing", () => {
    // Arabic's policy ignores them: strict holds the letters, never the points.
    const arabic = { ...strict, language: "ar" }
    expect(evaluateAnswer("مَرْحَبًا", "مرحبا", arabic)).toEqual({
      verdict: "exact",
      matched: "مَرْحَبًا",
    })
  })
})

describe("recallVerdict", () => {
  it("grades a slip only strict spelling sees as recalled", () => {
    const strict = { strictness: "strict" } as const
    expect(recallVerdict(evaluateAnswer("Canción", "canción", strict))).toBe(
      "exact"
    )
    expect(recallVerdict(evaluateAnswer("¿Qué?", "Qué", strict))).toBe("exact")
    expect(recallVerdict(evaluateAnswer("Canción", "Cancion", strict))).toBe(
      "near"
    )
    expect(recallVerdict(evaluateAnswer("Canción", "x", strict))).toBe("wrong")
  })
})

describe("spellingCheck", () => {
  it("lists each kind of slip once, strict or not", () => {
    expect(
      spellingCheck(
        evaluateAnswer("¿Qué tal?", "que tal", { strictness: "strict" }),
        "strict"
      )
    ).toEqual({ strict: true, errors: ["accent", "case", "punctuation"] })
    expect(spellingCheck(evaluateAnswer("año", "ano"), "assistive")).toEqual({
      strict: false,
      errors: ["accent"],
    })
    expect(spellingCheck(evaluateAnswer("año", "año"), "strict")).toEqual({
      strict: true,
      errors: [],
    })
  })

  it("says nothing about a word not recalled, another word, or nothing typed", () => {
    expect(spellingCheck(evaluateAnswer("año", "mes"), "strict")).toBeNull()
    expect(
      spellingCheck(
        evaluateAnswer("ser", "estar", { otherWords: ["estar"] }),
        "strict"
      )
    ).toBeNull()
    expect(spellingCheck(null, "strict")).toBeNull()
  })
})

describe("an infinitive without its opening word (#312)", () => {
  const english = { language: "en" }

  it('is exact with "to"', () => {
    expect(evaluateAnswer(["to eat"], "To eat", english)).toEqual({
      verdict: "exact",
      matched: "to eat",
    })
  })

  it("is near for the bare verb, and says which infinitive", () => {
    expect(evaluateAnswer(["to eat"], "eat", english)).toEqual({
      verdict: "near",
      matched: "to eat",
      reason: "infinitive",
      typos: 0,
      differences: [],
    })
    expect(
      evaluateAnswer(["to want", "to love"], " LOVE ", english)
    ).toMatchObject({ reason: "infinitive", matched: "to love" })
    expect(
      evaluateAnswer(["can", "to be able to"], "be able to", english)
    ).toMatchObject({ reason: "infinitive", matched: "to be able to" })
  })

  it('is a missing "to", not two typos, in a long verb', () => {
    expect(
      evaluateAnswer(["to understand"], "understand", english)
    ).toMatchObject({ reason: "infinitive", typos: 0 })
  })

  it("forgives the bare verb's typos as it would the infinitive's", () => {
    expect(evaluateAnswer(["to drink"], "drnk", english)).toMatchObject({
      reason: "infinitive",
      matched: "to drink",
      typos: 1,
    })
    expect(evaluateAnswer(["to go"], "do", english)).toEqual({
      verdict: "wrong",
    })
  })

  it("keeps a typo in the whole infinitive a typo", () => {
    expect(evaluateAnswer(["to drink"], "to drnk", english)).toMatchObject({
      reason: "typo",
    })
  })

  it('is wrong for another verb, or for "to" alone', () => {
    expect(evaluateAnswer(["to eat"], "drink", english)).toEqual({
      verdict: "wrong",
    })
    expect(evaluateAnswer(["to eat"], "to", english)).toEqual({
      verdict: "wrong",
    })
  })

  it('leaves an answer that doesn\'t open with "to" alone', () => {
    expect(evaluateAnswer(["today"], "day", english)).toEqual({
      verdict: "wrong",
    })
  })

  it("applies only where the language has such a word", () => {
    expect(evaluateAnswer(["to eat"], "eat")).toEqual({ verdict: "wrong" })
    expect(evaluateAnswer(["to eat"], "eat", { language: "es" })).toEqual({
      verdict: "wrong",
    })
  })

  it("is graded as recalled, and says nothing about spelling", () => {
    const bare = evaluateAnswer(["to eat"], "eat", {
      ...english,
      strictness: "strict",
    })
    expect(bare).toMatchObject({ reason: "infinitive", differences: [] })
    expect(recallVerdict(bare)).toBe("near")
    expect(spellingCheck(bare, "strict")).toBeNull()
  })
})

describe("a noun without its article, or with another (#311)", () => {
  const french = { language: "fr" }
  const strict = { ...french, strictness: "strict" } as const

  it("is near, and says which article", () => {
    const near = {
      verdict: "near",
      matched: "le fromage",
      reason: "article",
      typos: 0,
      differences: [],
    }
    expect(evaluateAnswer("le fromage", "fromage", french)).toEqual(near)
    expect(evaluateAnswer("le fromage", "la fromage", french)).toEqual(near)
  })

  it("is graded as a typo is, and says nothing about spelling", () => {
    const bare = evaluateAnswer("le fromage", "fromage", french)
    expect(recallVerdict(bare)).toBe("near")
    expect(spellingCheck(bare, "assistive")).toBeNull()
  })

  it("is a miss in strict spelling", () => {
    for (const typed of ["fromage", "la fromage", "un fromage"]) {
      const missed = evaluateAnswer("le fromage", typed, strict)
      expect(missed).toEqual({ verdict: "wrong" })
      expect(recallVerdict(missed)).toBe("wrong")
      expect(spellingCheck(missed, "strict")).toBeNull()
    }
  })

  it("leaves strict spelling's other slips as they were", () => {
    expect(evaluateAnswer("l'eau", "l'eau", strict).verdict).toBe("exact")
    // An iPhone types a curly apostrophe, which the learner didn't choose.
    expect(evaluateAnswer("l'eau", "l’eau", strict).verdict).toBe("exact")
    // The article is there; its apostrophe is written another way.
    expect(evaluateAnswer("l'eau", "l eau", strict)).toMatchObject({
      reason: "punctuation",
    })
    expect(evaluateAnswer("l'eau", "leau", strict)).toMatchObject({
      reason: "typo",
    })
    expect(evaluateAnswer("le café", "le cafe", strict)).toMatchObject({
      reason: "accent",
    })
  })

  it("counts another right word before a wrong article", () => {
    const spanish = { language: "es", otherWords: ["la amiga"] }
    for (const typed of ["la amiga", "amiga"]) {
      expect(evaluateAnswer("el amigo", typed, spanish)).toMatchObject({
        reason: "other-word",
        matched: "la amiga",
      })
    }
    expect(evaluateAnswer("el amigo", "amigo", spanish)).toMatchObject({
      reason: "article",
      matched: "el amigo",
    })
    expect(
      evaluateAnswer("el amigo", "la amiga", {
        ...spanish,
        strictness: "strict",
      })
    ).toMatchObject({ reason: "other-word" })
  })

  it("takes another right word without its article, but not in strict spelling", () => {
    const time = { language: "es", otherWords: ["la hora"] }
    expect(evaluateAnswer("el tiempo", "hora", time)).toMatchObject({
      reason: "other-word",
      matched: "la hora",
    })
    expect(
      evaluateAnswer("el tiempo", "hora", { ...time, strictness: "strict" })
    ).toEqual({ verdict: "wrong" })
  })

  it("applies only where the language has articles", () => {
    expect(evaluateAnswer("le fromage", "fromage")).toEqual({
      verdict: "wrong",
    })
  })

  it('marks a typo beside an extra "the" where it is in the typed answer', () => {
    expect(
      evaluateAnswer("cheese", "the cheesse", { language: "en" })
    ).toMatchObject({
      reason: "typo",
      differences: [{ kind: "letters", expected: "", typedAt: 9, typed: "s" }],
    })
  })
})
