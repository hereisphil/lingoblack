import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * Choice cards (#137): pick a word's meaning, or the word, from four. A pick is checked like
 * an answer, and saved like any review, with a right pick never "easy".
 */
const study = "/study/spanish-core-1000?mode=learn"
const review = "/study/spanish-core-1000?mode=review"

/** No voice, so no card is a listening card and the exercises offered are known. */
async function noVoices(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      value: Object.assign(new EventTarget(), {
        getVoices: () => [],
        speak() {},
        cancel() {},
      }),
    })
  })
}

/**
 * Every review card is a meaning-choice card: of meaning, term, (picture), then the two choices at half
 * weight, 0.8 lands on the first choice with a picture or without.
 */
async function pickMeaningChoice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0.8
  })
}

const card = (page: Page): Locator =>
  page.locator("section", { has: page.locator("#session-mode") })
const group = (page: Page): Locator =>
  page.getByRole("group", { name: "Answers to choose from" })
const options = (page: Page): Locator => group(page).getByRole("button")
/** By its name: the key hint beside it is hidden from it. */
const option = (page: Page, name: string): Locator =>
  group(page).getByRole("button", { name, exact: true })
const answer = (page: Page): Locator =>
  page.getByRole("region", { name: "Answer" })
const dock = (page: Page): Locator =>
  page.getByRole("group", { name: "Did you know it?" })
const defaultChoice = (page: Page): Locator =>
  page.locator('[aria-keyshortcuts^="Enter"]')

test.describe("choice card", () => {
  test("The word asks for its meaning from four, in English, and a digit picks one", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=choice`, { waitUntil: "networkidle" })

    await expect(card(page)).toContainText("What does this mean in English?")
    await expect(card(page)).toContainText("casa")
    await expect(options(page)).toHaveCount(4)
    for (const option of await options(page).all()) {
      await expect(option.locator("span[lang]")).toHaveAttribute("lang", "en")
    }
    const texts = await options(page).allInnerTexts()
    const house = texts.findIndex((text) => text.startsWith("house"))
    expect(house).toBeGreaterThanOrEqual(0)
    // Only the meaning the card shows: "home" is right too, so it is never a wrong option.
    expect(texts.some((text) => text.startsWith("home"))).toBe(false)

    await page.keyboard.press(String(house + 1))

    await expect(answer(page)).toContainText("Correct!")
    await expect(answer(page)).toContainText("You picked house")
    // A right pick could be a guess: never "easy".
    await expect(dock(page).getByRole("button")).toHaveText([
      /^No, I guessed/,
      /^Yes, I knew it/,
    ])
    await expect(defaultChoice(page)).toContainText("Yes, I knew it")
  })

  test("A wrong pick is missed, and the word comes back with its options where they were", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=choice`, { waitUntil: "networkidle" })
    await expect(options(page)).toHaveCount(4)
    const before = await options(page).allInnerTexts()

    await option(page, "water").click()

    await expect(answer(page)).toContainText("Not quite")
    await expect(answer(page)).toContainText("You picked water")
    await page.getByRole("button", { name: "Continue" }).click()

    await expect(card(page)).toContainText("casa")
    expect(await options(page).allInnerTexts()).toEqual(before)
  })

  test("The meaning asks for the word, with the options in Spanish", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=choice-term`, {
      waitUntil: "networkidle",
    })

    await expect(card(page)).toContainText("How do you say this in Spanish?")
    await expect(card(page)).not.toContainText("casa")
    // Hearing the word would give it away.
    await expect(
      page.getByRole("button", { name: "Play pronunciation" })
    ).toHaveCount(0)
    await expect(option(page, "casa")).toHaveCount(1)
    for (const option of await options(page).all()) {
      await expect(option.locator("span[lang]")).toHaveAttribute("lang", "es")
    }
  })
})

test.describe("choice card in a review session", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")
  test.use({ api: { reviewsDue: true, choices: true } })

  test("A slow right pick suggests a guess, and it saves as a meaning-choice review", async ({
    page,
    sentReviews,
  }) => {
    await page.clock.install()
    await noVoices(page)
    await pickMeaningChoice(page)
    await page.goto(review, { waitUntil: "networkidle" })

    await expect(card(page)).toContainText("gato")
    await expect(options(page)).toHaveCount(4)

    await page.clock.runFor(15_000)
    await option(page, "cat").click()
    await expect(answer(page)).toContainText("Correct!")
    await expect(defaultChoice(page)).toContainText("No, I guessed")
    // The learner knew it after all.
    await dock(page)
      .getByRole("button", { name: /^Yes, I knew it/ })
      .click()

    await expect.poll(() => sentReviews.length).toBe(1)
    expect(sentReviews[0]).toMatchObject({
      cardId: "es-gato",
      outcome: "got_it",
      exercise: "meaning-choice",
    })
    expect(sentReviews[0]?.durationMs).toBeGreaterThanOrEqual(15_000)
  })
})
