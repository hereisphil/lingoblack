import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { evaluateAnswer, type Evaluation, type NearReason } from "./evaluate"

/** What a fixture expects: a verdict, and for `near` its reason and typos. */
type Expected =
  "exact" | "wrong" | Exclude<NearReason, "typo"> | { readonly typo: number }

type Fixture = readonly [expected: string, typed: string, outcome: Expected]

function summary(evaluation: Evaluation): Expected {
  if (evaluation.verdict !== "near") return evaluation.verdict
  return evaluation.reason === "typo"
    ? { typo: evaluation.typos }
    : evaluation.reason
}

/** Each language's answers, checked with that language's policy (#135). */
const FIXTURES: Readonly<Record<string, readonly Fixture[]>> = {
  es: [
    ["¡Hola!", "hola", "exact"],
    ["¿Dónde está?", "  DÓNDE   está ", "exact"],
    ["el libro", "el libro.", "exact"],
    ["hola", "ＨＯＬＡ", "exact"], // full-width letters
    ["¿Dónde está?", "donde esta", "accent"],
    ["año", "ano", "accent"], // 3 letters: an accent miss is still near
    ["niño", "nino", "accent"],
    ["pingüino", "pinguino", "accent"],
    ["mañana", "manaña", "accent"], // the tilde on the wrong n
    ["perro", "pero", { typo: 1 }],
    ["biblioteca", "biblioteka", { typo: 1 }],
    ["canción", "cancin", { typo: 1 }], // the accent costs nothing
    ["sol", "sal", "wrong"],
    ["perro", "gato", "wrong"],
    // Articles (#311): a missing or different one is near.
    ["el libro", "libro", "article"],
    ["el libro", "la libro", "article"],
    ["el libro", "un libro", "article"],
    ["la mano", "el mano", "article"],
    ["la mano", "MANO.", "article"],
    ["los zapatos", "las zapatos", "article"],
    ["los zapatos", "zapatos", "article"],
    ["las manos", "los manos", "article"],
    ["las manos", "la manos", "article"],
    ["el agua", "la agua", "article"], // feminine, and still el
    ["el agua", "agua", "article"],
    ["el teléfono", "telefono", "article"], // an accent beside it costs nothing
    ["el libro", "el libri", { typo: 1 }],
    ["el libro", "le libro", { typo: 1 }], // no Spanish article: a slip of the keys
    ["la manzana", "manzanna", "article"], // room for both slips in a long answer
    ["el gato", "gatto", "wrong"], // two slips are one too many in a short one
    ["el hermano", "la hermana", "wrong"], // another word, not two slips
    ["el sol", "el sal", "wrong"], // the article gives a short noun no typos
    ["el sol", "sal", "wrong"],
    ["el sol", "elsol", { typo: 1 }],
    ["el sol", "el", "wrong"],
    ["comer", "el comer", "wrong"], // an article on a word that has none
    ["grande", "la grande", "wrong"],
  ],
  fr: [
    ["le fromage", "fromage", "article"],
    ["le fromage", "la fromage", "article"],
    ["le fromage", "un fromage", "article"],
    ["la plage", "le plage", "article"],
    ["la plage", "plage", "article"],
    ["les toilettes", "toilettes", "article"],
    ["les toilettes", "la toilettes", "article"],
    ["l'eau", "eau", "article"],
    ["l'eau", "la eau", "article"],
    ["l'eau", "de l'eau", "article"],
    ["l'œuf", "oeuf", "article"],
    ["l'œuf", "l'oeuf", "accent"],
    ["l'eau", "leau", { typo: 1 }], // the apostrophe is the slip
    ["l'eau", "l'eua", "wrong"], // eau is 3 letters: no typos
    ["le fromage", "le fromge", { typo: 1 }],
    ["le fromage", "ke fromage", { typo: 1 }],
    ["le fromage", "la fromge", "wrong"],
    ["le lit", "le riz", "wrong"],
    ["manger", "le manger", "wrong"],
    ["bonjour", "le bonjour", "wrong"],
    ["l'eau", "l eau", "exact"],
    ["l'eau", "l’eau", "exact"], // curly apostrophe
    ["arc-en-ciel", "arc en ciel", "exact"],
    ["bonjour", "bon­jour", "exact"], // soft hyphen
    ["œuf", "oeuf", "accent"],
    ["être", "etre", "accent"],
    ["garçon", "garcon", "accent"],
    ["à bientôt", "a bientot", "accent"],
    ["aujourd'hui", "aujourdhui", { typo: 1 }], // French keeps its apostrophes
    ["s'il vous plaît", "sil vous plait", { typo: 1 }],
    ["Mädchen", "Maedchen", { typo: 1 }], // ä as "ae" is German's rule, not French's
    ["œil", "oel", "wrong"],
  ],
  en: [
    ["o'clock", "oclock", "exact"], // English drops apostrophes
    ["I'm sorry", "im sorry", "exact"],
    ["I'm sorry", "I’m sorry", "exact"],
    ["fish", "ﬁsh", "exact"], // the fi ligature
    ["naïve", "naive", "accent"],
    ["the cheese", "the chese", { typo: 1 }],
    ["to eat", "to aet", { typo: 1 }],
    ["cheese", "the cheese", "exact"], // what le fromage says (#311)
    ["cheese", "The chese", { typo: 1 }],
    ["to eat", "the to eat", "wrong"],
    ["the bill", "the bill", "exact"],
    ["theater", "ater", "wrong"],
    ["cat", "cut", "wrong"],
  ],
  de: [
    ["Mädchen", "Maedchen", "accent"],
    ["Mädchen", "Madchen", "accent"],
    ["Brötchen", "Broetchen", "accent"],
    ["über", "ueber", "accent"],
    ["Straße", "Strasse", "accent"],
    ["Schmetterling", "Schmeterlink", { typo: 2 }],
    ["Mädchen", "Maedchn", { typo: 1 }],
  ],
  ko: [
    ["사과", "사과", "exact"],
    ["안녕하세요", "안녕하세요.", "exact"],
    ["사과", "사가", { typo: 1 }], // one jamo: 사과 is ㅅ ㅏ ㄱ ㅘ, 4 letters
    ["감사합니다", "감사함니다", { typo: 1 }], // final ㅂ typed as ㅁ
    ["안녕하세요", "안녕 하세요", { typo: 1 }], // a space where Korean has none
    ["물", "말", "wrong"], // 3 jamo: a slip makes another word
    ["고양이", "고양", "wrong"], // a whole syllable is two typos
    ["사과", "바나나", "wrong"],
  ],
  ja: [
    ["ありがとう", "ありがとう。", "exact"],
    ["コーヒー", "ｺｰﾋｰ", "exact"], // half-width katakana
    ["おはようございます", "おはよう ございます", "exact"], // no spaces in Japanese
    ["がっこう", "かっこう", "accent"], // a voicing mark is an accent
    ["ありがとう", "ありがとお", { typo: 1 }],
    ["猫", "犬", "wrong"],
  ],
  zh: [
    ["谢谢", "谢谢！", "exact"],
    ["你好", "你 好", "exact"],
    ["图书馆", "图书管", "wrong"], // a wrong character is another word
  ],
  ar: [
    ["مرحبا", "مَرْحَبًا", "exact"], // vowel points are left out of everyday writing
    ["مَرْحَبًا", "مرحبا", "exact"],
    ["أهلا", "اهلا", "exact"], // the hamza's seat
    ["مرحبا", "مرحـــبا", "exact"], // tatweel stretches a word, nothing more
    ["مرحبا", "‏مرحبا", "exact"], // a right-to-left mark
    ["كتاب", "كتب", { typo: 1 }],
    ["قلم", "علم", "wrong"],
  ],
  he: [
    ["שָׁלוֹם", "שלום", "exact"],
    ["תודה", "תודא", { typo: 1 }],
  ],
  hi: [
    ["नमस्ते", "नमस्ते।", "exact"], // the danda is punctuation
    ["किताब", "कताब", "wrong"], // a vowel sign is part of the letter, not an accent
    ["की", "का", "wrong"],
  ],
  pl: [
    ["łódź", "lodz", "accent"],
    ["żółw", "zolw", "accent"],
  ],
  da: [
    ["København", "Kobenhavn", "accent"],
    ["København", "Koebenhavn", "accent"],
    ["smørrebrød", "smoerrebroed", "accent"],
    ["på", "paa", "accent"],
  ],
  tr: [["kapı", "kapi", "accent"]],
}

describe.each(Object.entries(FIXTURES))("answers in %s", (language, rows) => {
  it.each(rows)("%j typed as %j", (expected, typed, outcome) => {
    expect(summary(evaluateAnswer(expected, typed, { language }))).toEqual(
      outcome
    )
  })
})

// Some engines lack Intl.Segmenter: letters are then code points, the same after NFC except in Indic scripts.
describe("without Intl.Segmenter", () => {
  let evaluate: typeof evaluateAnswer = evaluateAnswer
  beforeAll(async () => {
    vi.resetModules()
    vi.stubGlobal("Intl", {})
    evaluate = (await import("./evaluate")).evaluateAnswer
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  const sameVerdicts = Object.entries(FIXTURES).filter(
    ([language]) => language !== "hi"
  )
  describe.each(sameVerdicts)("answers in %s", (language, rows) => {
    it.each(rows)("%j typed as %j", (expected, typed, outcome) => {
      expect(summary(evaluate(expected, typed, { language }))).toEqual(outcome)
    })
  })

  it("counts a Hindi word by code point, but a vowel sign is still never an accent", () => {
    expect(evaluate("किताब", "कताब", { language: "hi" })).toMatchObject({
      verdict: "near",
      reason: "typo",
    })
  })
})
