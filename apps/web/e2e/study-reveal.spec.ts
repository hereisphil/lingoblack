import type { Page } from "@playwright/test"
import { expect, test } from "./api"
import { openPractice } from "./study"

/**
 * A card opens with the cursor in its answer field (#239). After Reveal or Submit, the word and meaning sit clear of the header
 * and dock: a plain `focus()` once scrolled phones past it. From 1280 px the mnemonic is beside them, with no scrolling (#291).
 */
const path = "/study/spanish-core-1000?mode=learn"

/** Where the session has two columns: wider than 64rem, plus the page's padding. */
const WIDE_PX = 1280

async function expectWordAndMeaningInView(page: Page): Promise<void> {
  const answer = page.getByRole("region", { name: "Answer" })
  await expect(answer).toBeFocused()
  // Let the answer's fade-in settle before measuring.
  await page.waitForTimeout(400)

  const headerBottom = await page
    .locator("header")
    .evaluate((header) => header.getBoundingClientRect().bottom)
  // The dock's name is its question after a reveal, and its label after a typed answer.
  const dockTop = await page
    .getByRole("group", { name: /^(Did you know it\?|How did it go\?)$/ })
    .evaluate((dock) => dock.getBoundingClientRect().top)

  for (const text of [
    page.locator("main p", { hasText: /^gato$/ }),
    answer.getByRole("heading", { name: "Meaning" }),
    answer.locator("p", { hasText: /^cat$/ }),
  ]) {
    const box = await text.boundingBox()
    expect(box, "not rendered").not.toBeNull()
    expect(box?.y ?? 0, "hidden under the header").toBeGreaterThanOrEqual(
      headerBottom
    )
    expect(
      (box?.y ?? 0) + (box?.height ?? 0),
      "hidden under the outcome dock"
    ).toBeLessThanOrEqual(dockTop)
  }

  if ((page.viewportSize()?.width ?? 0) < WIDE_PX) return
  // Wide: the mnemonic is beside the answer, above the dock, and nothing scrolls.
  const mnemonic = await page
    .getByRole("region", { name: "Mnemonic", exact: true })
    .boundingBox()
  const meaning = await answer
    .getByRole("heading", { name: "Meaning" })
    .boundingBox()
  expect(mnemonic, "no mnemonic").not.toBeNull()
  expect(mnemonic?.x ?? 0, "not beside the answer").toBeGreaterThan(
    (meaning?.x ?? 0) + (meaning?.width ?? 0)
  )
  expect(
    (mnemonic?.y ?? 0) + (mnemonic?.height ?? 0),
    "mnemonic under the dock"
  ).toBeLessThanOrEqual(dockTop)
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight
  )
  expect(scrolls, "the page scrolls").toBe(false)
}

const sizes = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  // Tall enough for the dock's "Back in 5 days" lines, so its tallest layout is checked on a phone.
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  // Focus mode's full screen (#290).
  { width: 1920, height: 1080 },
] as const

test.describe("study session reveal", () => {
  // The sizes are set here, so one browser project is enough.
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const { width, height } of sizes) {
    test(`Reveal answer at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openPractice(page, path)
      await page.getByRole("button", { name: "Reveal answer" }).click()
      await expectWordAndMeaningInView(page)
    })

    test(`Submit at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openPractice(page, path)
      await page.getByRole("textbox").fill("dog")
      await page.getByRole("button", { name: "Submit" }).click()
      await expectWordAndMeaningInView(page)
    })

    test(`The answer field takes focus with the term in view at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await openPractice(page, path)
      const field = page.getByRole("textbox", { name: "Your answer" })
      await expect(field).toBeFocused()
      // Read with the question and the term, so focus landing here skips neither.
      await expect(field).toHaveAccessibleDescription(
        /What does this mean in English\?\s*gato/
      )
      await expect(
        page.locator("main p", { hasText: /^gato$/ })
      ).toBeInViewport()

      // Typing needs no click first.
      await page.keyboard.type("cat")
      await page.keyboard.press("Enter")
      await expectWordAndMeaningInView(page)
    })
  }

  test("on a wide screen the card slides from the center to its column", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, path)
    const card = page.locator("section", { has: page.locator("#session-mode") })
    const before = await card.boundingBox()
    await page.getByRole("button", { name: "Reveal answer" }).click()
    // Started where the card was, with the slide's first frame.
    const from = await card.evaluate((element) =>
      element.getAnimations().map((animation) => {
        const [first] = (animation.effect as KeyframeEffect).getKeyframes()
        return String(first?.transform ?? "")
      })
    )
    expect(from).toHaveLength(1)
    await expect(page.getByRole("region", { name: "Answer" })).toBeFocused()
    await page.waitForTimeout(400)
    const after = await card.boundingBox()
    // It moved toward the start, left in this language.
    expect(after?.x ?? 0).toBeLessThan((before?.x ?? 0) - 100)
    expect(from[0]).toMatch(/^translate\(\d+(\.\d+)?px, /)
  })

  test("with reduced motion the card moves without sliding", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, path)
    const card = page.locator("section", { has: page.locator("#session-mode") })
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await expect(page.getByRole("region", { name: "Answer" })).toBeFocused()
    expect(
      await card.evaluate((element) => element.getAnimations().length)
    ).toBe(0)
  })

  test("a phone keeps one column, so nothing slides", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await openPractice(page, path)
    const card = page.locator("section", { has: page.locator("#session-mode") })
    const before = await card.boundingBox()
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await expect(page.getByRole("region", { name: "Answer" })).toBeFocused()
    expect(
      await card.evaluate((element) => element.getAnimations().length)
    ).toBe(0)
    expect((await card.boundingBox())?.x).toBe(before?.x)
    // The mnemonic comes after the answer, under it.
    const meaning = await page
      .getByRole("heading", { name: "Meaning" })
      .boundingBox()
    const mnemonic = await page
      .getByRole("region", { name: "Mnemonic", exact: true })
      .boundingBox()
    expect(mnemonic?.y ?? 0).toBeGreaterThan(meaning?.y ?? 0)
  })

  test("Space types a space and never reveals the answer", async ({ page }) => {
    await openPractice(page, path)
    const field = page.getByRole("textbox", { name: "Your answer" })
    await page.keyboard.type("el gato")
    await expect(field).toHaveValue("el gato")

    // Not from the page either: Reveal answer is a button, one Tab away.
    await page.locator("header").click()
    await page.keyboard.press("Space")
    await expect(page.getByRole("region", { name: "Answer" })).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Reveal answer" })
    ).not.toHaveAttribute("aria-keyshortcuts")

    await field.focus()
    await page.keyboard.press("Tab")
    await expect(page.getByRole("button", { name: "Submit" })).toBeFocused()
    await page.keyboard.press("Tab")
    await expect(
      page.getByRole("button", { name: "Reveal answer" })
    ).toBeFocused()
  })
})
