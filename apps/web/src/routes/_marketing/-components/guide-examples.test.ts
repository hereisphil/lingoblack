import { describe, expect, it } from "vitest"

import frenchCourse from "../../../../../api/courses/french-starter.json?raw"
import spanishCourse from "../../../../../api/courses/spanish-starter.json?raw"
import type { ArticleExample } from "./ArticlePage"
import { frenchExamples, spanishExamples } from "./guide-examples"

type CourseFile = {
  cards: readonly {
    cardId: string
    term: string
    phonetic: string
    answers: readonly string[]
    mnemonics?: readonly { story: ArticleExample["story"] }[]
  }[]
}

const guides = [
  ["Spanish", spanishExamples, spanishCourse],
  ["French", frenchExamples, frenchCourse],
] as const

describe.each(guides)(
  "the %s guide's worked examples",
  (_name, examples, raw) => {
    const course = JSON.parse(raw) as CourseFile
    const all: ArticleExample[] = Object.values(examples)

    it("has five", () => {
      expect(all).toHaveLength(5)
    })

    it.each(all.map((example) => [example.term, example] as const))(
      "%s is the course's own word and story",
      (_term, example) => {
        const card = course.cards.find((each) => each.cardId === example.cardId)

        expect(card).toBeDefined()
        expect(example.term).toBe(card?.term)
        expect(example.phonetic).toBe(card?.phonetic)
        expect(example.meaning).toBe(card?.answers[0])
        expect(example.story).toEqual(card?.mnemonics?.[0]?.story)
      }
    )
  }
)
