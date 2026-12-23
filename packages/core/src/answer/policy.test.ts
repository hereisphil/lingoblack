import { describe, expect, it } from "vitest"
import { evaluateAnswer } from "./evaluate"
import { letters, normalizeAnswer, removeAccents } from "./normalize"
import {
  answerPolicy,
  DEFAULT_POLICY,
  typosAllowed,
  type AnswerPolicy,
} from "./policy"

describe("answerPolicy", () => {
  it("reads the primary language subtag, in any case", () => {
    expect(answerPolicy("en-US")).toEqual(answerPolicy("en"))
    expect(answerPolicy("EN_gb").ignoredPunctuation).toContain("'")
    expect(answerPolicy("zh-Hant").spaces).toBe("ignored")
  })

  it("is the default for a language with no rules, or none", () => {
    expect(answerPolicy("pt-BR")).toEqual(DEFAULT_POLICY)
    expect(answerPolicy("sv")).toEqual(DEFAULT_POLICY)
    expect(answerPolicy()).toEqual(DEFAULT_POLICY)
    expect(answerPolicy("")).toEqual(DEFAULT_POLICY)
  })
})

describe("articles (#311)", () => {
  it("names them where a noun is learned with one, and nowhere else", () => {
    expect(answerPolicy("fr-CA").articles).toContain("l'")
    expect(answerPolicy("es-419").articles).toContain("los")
    expect(answerPolicy("en").articles).toEqual([])
    expect(DEFAULT_POLICY.articles).toEqual([])
  })
})

describe("typosAllowed", () => {
  it("forgives none for 1–3 letters, 1 for 4–7, and 2 from 8", () => {
    const forgiven = [1, 2, 3, 4, 7, 8, 20].map((length) =>
      typosAllowed(length, DEFAULT_POLICY)
    )
    expect(forgiven).toEqual([0, 0, 0, 1, 1, 2, 2])
  })

  it("follows the policy's steps, in any order", () => {
    const policy: AnswerPolicy = {
      ...DEFAULT_POLICY,
      typos: [
        { letters: 10, typos: 3 },
        { letters: 2, typos: 1 },
      ],
    }
    expect(typosAllowed(1, policy)).toBe(0)
    expect(typosAllowed(2, policy)).toBe(1)
    expect(typosAllowed(12, policy)).toBe(3)
  })

  it("forgives none when the policy has no steps", () => {
    expect(typosAllowed(30, { ...DEFAULT_POLICY, typos: [] })).toBe(0)
  })
})

describe("letters", () => {
  it("counts a letter and its accents once, even decomposed", () => {
    expect(letters("café")).toHaveLength(4)
  })

  it("splits Hangul syllables into jamo", () => {
    expect(letters("사과")).toHaveLength(4)
    expect(letters("닭")).toHaveLength(3)
  })
})

describe("removeAccents", () => {
  it("keeps the vowel signs of Indic and Thai scripts", () => {
    expect(removeAccents("किताब")).toBe("किताब")
    expect(removeAccents("สวัสดี")).toBe("สวัสดี")
  })

  it("removes Arabic and Hebrew vowel points", () => {
    expect(removeAccents("مَرْحَبًا")).toBe("مرحبا")
    expect(removeAccents("שָׁלוֹם")).toBe("שלום")
  })
})

describe("normalizeAnswer with a policy", () => {
  it("drops the policy's ignored punctuation without breaking the word", () => {
    expect(normalizeAnswer("o'clock", answerPolicy("en"))).toBe("oclock")
    expect(normalizeAnswer("o'clock")).toBe("o clock")
  })

  it("drops spaces and punctuation where the language ignores spaces", () => {
    expect(normalizeAnswer("おはよう、 ございます。", answerPolicy("ja"))).toBe(
      "おはようございます"
    )
  })
})

describe("evaluateAnswer with a policy", () => {
  const strictSpelling: AnswerPolicy = {
    ...DEFAULT_POLICY,
    accentMiss: "typo",
  }

  it("counts each wrong accent as a typo when accentMiss is typo", () => {
    expect(evaluateAnswer("año", "ano", { policy: strictSpelling })).toEqual({
      verdict: "wrong",
    })
    expect(
      evaluateAnswer("canción", "cancion", { policy: strictSpelling })
    ).toEqual({
      verdict: "near",
      matched: "canción",
      reason: "typo",
      typos: 1,
      differences: [
        { kind: "accent", at: 5, expected: "ó", typedAt: 5, typed: "o" },
      ],
    })
    expect(
      evaluateAnswer("canción", "canción", { policy: strictSpelling }).verdict
    ).toBe("exact")
  })

  it("forgives no typos when the policy has no steps", () => {
    const noTypos: AnswerPolicy = { ...DEFAULT_POLICY, typos: [] }
    expect(evaluateAnswer("manzana", "manzanna", { policy: noTypos })).toEqual({
      verdict: "wrong",
    })
    expect(evaluateAnswer("año", "ano", { policy: noTypos })).toMatchObject({
      reason: "accent",
    })
  })

  it("takes the policy over the language's", () => {
    expect(
      evaluateAnswer("o'clock", "oclock", {
        language: "en",
        policy: DEFAULT_POLICY,
      }).verdict
    ).toBe("near")
  })

  it("spells letters out in another word too", () => {
    expect(
      evaluateAnswer("Junge", "Maedchen", {
        language: "de",
        otherWords: ["Mädchen"],
      })
    ).toMatchObject({ reason: "other-word", matched: "Mädchen" })
  })
})
