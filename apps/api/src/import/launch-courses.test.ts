/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"
import { evaluateAnswer } from "@workspace/core/answer/evaluate"
import {
  courseFileSchema,
  type CourseFile,
} from "@workspace/schemas/content/course-file"
import { describe, expect, it } from "vitest"

import { apiRoot, migratedDatabase, seed } from "../db/test-database"
import {
  importChecks,
  importStatements,
  planImport,
  type CheckRow,
} from "./course-import"

/**
 * The launch courses in apps/api/courses (#174): what a beginner meets first,
 * so mostly nouns and verbs they can use, never a word-frequency list.
 */

const coursesDir = join(apiRoot, "courses")
const files = readdirSync(coursesDir)
  .filter((name) => name.endsWith(".json"))
  .sort()

function read(name: string): CourseFile {
  return courseFileSchema.parse(
    JSON.parse(readFileSync(join(coursesDir, name), "utf8"))
  )
}

/** Where the web app serves meaning pictures from (#248). */
const meaningPictures = join(apiRoot, "../web/public/meaning-pictures")

/** Where the web app serves mnemonic pictures from. */
const mnemonicPictures = join(apiRoot, "../web/public/mnemonics")

/**
 * Nouns with a picture of their meaning (#248). Most of a starter course's nouns have a clear one;
 * words like "week" or "name" don't, and get no picture card.
 */
const MIN_PICTURED_NOUNS = 0.5

/**
 * A noun as a course writes it, by language and gender (#311). l' stands before a vowel sound, and Spanish says
 * "el" before a stressed a: el agua is feminine. A course in another language with articles adds its own line.
 */
const ARTICLES: Readonly<
  Record<string, { masculine: RegExp; feminine: RegExp } | undefined>
> = {
  fr: {
    masculine: /^(?:l'[aeiouyhàâéèêëîïôûœ]|le [^aeiouyàâéèêëîïôûœ]|les )/,
    feminine: /^(?:l'[aeiouyhàâéèêëîïôûœ]|la [^aeiouyàâéèêëîïôûœ]|les )/,
  },
  es: { masculine: /^(?:el|los) /, feminine: /^(?:las? |el h?[aá])/ },
}

/** A beginner's first words should be things and actions, not grammar. */
const MIN_NOUNS_AND_VERBS = 0.75

/**
 * Words at the start of each course that must have a starter story (#242). A
 * tester meets 10 new words a day, so this many cover their first week.
 */
const WORDS_WITH_STORIES = 70

/**
 * Words at the start of each course whose story must have a picture (#389): the
 * first round a visitor studies before signing up. The plan is one on every word.
 */
const WORDS_WITH_PICTURES = 5

it("has at least two launch courses", () => {
  expect(files.length).toBeGreaterThanOrEqual(2)
})

describe.each(files)("%s", (name) => {
  const file = read(name)
  const { course, cards } = file

  it("is named after its course", () => {
    expect(basename(name, ".json")).toBe(course.courseId)
  })

  it("is published under an open license, with credit", () => {
    expect(course.published).toBe(true)
    expect(course.license).toBe("CC BY 4.0")
    expect(course.attribution).toContain(course.title)
  })

  it("has enough words for a week or more of study", () => {
    expect(cards.length).toBeGreaterThanOrEqual(100)
  })

  it("is mostly nouns and verbs, not grammar words", () => {
    const useful = cards.filter(
      (card) => card.partOfSpeech === "noun" || card.partOfSpeech === "verb"
    )
    expect(useful.length / cards.length).toBeGreaterThanOrEqual(
      MIN_NOUNS_AND_VERBS
    )
  })

  it("teaches each word once", () => {
    const terms = cards.map((card) => card.term.toLocaleLowerCase())
    expect(
      terms.filter((term, index) => terms.indexOf(term) !== index)
    ).toEqual([])
  })

  it("names each card after its course and language", () => {
    const prefix = `${course.learningLanguage}-${course.courseId.split("-").at(-1) ?? ""}-`
    expect(cards.filter((card) => !card.cardId.startsWith(prefix))).toEqual([])
  })

  it("gives every noun a gender, and nothing else one", () => {
    const wrong = cards.filter(
      (card) => (card.partOfSpeech === "noun") !== (card.gender !== undefined)
    )
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("writes every noun with its article (#311)", () => {
    const articles = ARTICLES[course.learningLanguage]
    if (articles === undefined) return
    const wrong = cards.filter(
      (card) =>
        card.partOfSpeech === "noun" &&
        !(
          card.gender === "feminine" ? articles.feminine : articles.masculine
        ).test(card.term)
    )
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("asks for the article when a noun is typed, as the Evaluator reads it (#311)", () => {
    if (ARTICLES[course.learningLanguage] === undefined) return
    const language = course.learningLanguage
    const strict = { language, strictness: "strict" } as const
    const nouns = cards.filter((card) => card.partOfSpeech === "noun")
    const graded = nouns.map(({ term }) => {
      const bare = term.replace(/^(?:\p{L}+ |l')/u, "")
      return {
        term,
        bare,
        whole: evaluateAnswer(term, term, strict).verdict,
        lenient: evaluateAnswer(term, bare, { language }),
        strict: evaluateAnswer(term, bare, strict).verdict,
      }
    })
    expect(graded.filter(({ term, bare }) => bare === term)).toEqual([])
    expect(
      graded.filter(
        (noun) =>
          noun.whole !== "exact" ||
          noun.lenient.verdict !== "near" ||
          noun.lenient.reason !== "article" ||
          noun.strict !== "wrong"
      )
    ).toEqual([])
  })

  it("writes each pronunciation in IPA slashes", () => {
    const wrong = cards.filter((card) => !/^\/[^/]+\/$/.test(card.phonetic))
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("puts the word itself in each starter story", () => {
    const wrong = cards.filter((card) =>
      (card.mnemonics ?? []).some(
        (mnemonic) =>
          !mnemonic.story.some(
            (part) => part.kind === "term" && part.text === card.term
          )
      )
    )
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("gives each starter story a keyword that sounds like the word", () => {
    const wrong = cards.filter((card) =>
      (card.mnemonics ?? []).some(
        (mnemonic) => !mnemonic.story.some((part) => part.kind === "keyword")
      )
    )
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("gives most nouns a picture of their meaning, and only nouns (#248)", () => {
    const nouns = cards.filter((card) => card.partOfSpeech === "noun")
    const pictured = cards.filter((card) => card.meaningImage !== undefined)
    expect(pictured.filter((card) => card.partOfSpeech !== "noun")).toEqual([])
    expect(pictured.length / nouns.length).toBeGreaterThanOrEqual(
      MIN_PICTURED_NOUNS
    )
  })

  it("only points at meaning pictures the web app serves", () => {
    const missing = cards
      .flatMap((card) => card.meaningImage?.src ?? [])
      .filter((src) => !existsSync(join(meaningPictures, basename(src))))
    expect(missing).toEqual([])
  })

  it("names what each meaning picture shows, in the answer language", () => {
    // The file is named for the meaning, so its description says it: "A loaf of bread".
    const wrong = cards.filter((card) => {
      const image = card.meaningImage
      return (
        image !== undefined &&
        !image.alt.toLocaleLowerCase().includes(basename(image.src, ".svg"))
      )
    })
    expect(wrong.map((card) => card.term)).toEqual([])
  })

  it("starts with starter stories, so a tester's first week has one on every word", () => {
    const missing = cards
      .slice(0, WORDS_WITH_STORIES)
      .filter((card) => !card.mnemonics?.length)
    expect(missing.map((card) => card.term)).toEqual([])
  })

  it("starts with pictures, so the first round shows each story (#389)", () => {
    const missing = cards
      .slice(0, WORDS_WITH_PICTURES)
      .filter((card) => card.mnemonics?.[0]?.image === undefined)
    expect(missing.map((card) => card.term)).toEqual([])
  })

  it("only points at mnemonic pictures the web app serves", () => {
    const missing = cards
      .flatMap((card) => card.mnemonics ?? [])
      .flatMap((mnemonic) => mnemonic.image?.src ?? [])
      .filter((src) => !existsSync(join(mnemonicPictures, basename(src))))
    expect(missing).toEqual([])
  })
})

describe("all launch courses together", () => {
  it("use every meaning picture shipped, so none is served for nothing", () => {
    const used = new Set(
      files.flatMap((name) =>
        read(name).cards.flatMap((card) =>
          card.meaningImage === undefined
            ? []
            : [basename(card.meaningImage.src)]
        )
      )
    )
    const unused = readdirSync(meaningPictures).filter(
      (file) => file.endsWith(".svg") && !used.has(file)
    )
    expect(unused).toEqual([])
  })

  it("use ids no other course has, and import cleanly beside the seed", () => {
    const db = migratedDatabase()
    seed(db)
    const now = new Date("2026-11-18T12:00:00.000Z")

    for (const name of files) {
      const file = read(name)
      const rows = importChecks(file).flatMap(
        (query) => db.prepare(query).all() as CheckRow[]
      )
      expect(planImport(file, rows), name).toEqual({
        removedCards: [],
        takenCardIds: [],
        takenMnemonicIds: [],
        authorEmailHeldBy: [],
      })
      for (const statement of importStatements(file, {
        now,
        removeMissing: false,
      })) {
        db.exec(statement)
      }
    }

    const counts = db
      .prepare(
        "SELECT course_id, count(*) AS words FROM cards WHERE course_id LIKE '%-starter' GROUP BY course_id ORDER BY course_id"
      )
      .all()
      .map((row) => ({ ...row }))
    expect(counts).toEqual(
      files.map((name) => ({
        course_id: basename(name, ".json"),
        words: read(name).cards.length,
      }))
    )
  })
})
