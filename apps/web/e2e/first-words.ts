import type { Page } from "@playwright/test"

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
