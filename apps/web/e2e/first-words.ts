import type { Page } from "@playwright/test"
import { overviewPreviews } from "../src/routes/_catalog/-components/overview-previews"

/** A course's page, and its first words (#386). */
export const course = "/courses/spanish-core-1000"
export const firstWords = "/first-words/spanish-core-1000"

/** The catalog stand-in's five sample words, by their first meaning, in course order. */
export const ANSWERS = ["cat", "house", "to eat", "fast", "how are you?"]

/** Turns the first words on for this page, as `VITE_FIRST_WORDS=1` does for a whole build (`lib/first-words.ts`). */
export async function turnOnFirstWords(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__FIRST_WORDS__ = true
  })
}

/** Gives the course's first word a picture, as most real first words have: the summary opens with it, and is taller for it. */
export async function pictureTheFirstWord(page: Page): Promise<void> {
  const { course } = overviewPreviews.visitor
  const [first, ...rest] = course.sampleWords
  if (first === undefined || first.mnemonic === null) {
    throw new Error("The first word has no story.")
  }
  const image = { src: "/mnemonics/hola.svg", alt: "A friend waves." }
  const pictured = { ...first, mnemonic: { ...first.mnemonic, image } }
  await page.route("**/api/catalog/spanish-core-1000", (route) =>
    route.fulfill({ json: { ...course, sampleWords: [pictured, ...rest] } })
  )
}
