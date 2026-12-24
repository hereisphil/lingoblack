import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { expect, test } from "./api"
import { ANSWERS, course, firstWords, turnOnFirstWords } from "./first-words"
import { keepPracticeOrder, meetWords } from "./study"

/** The first words (#386), walked as a visitor on a computer and a phone, in both themes. */
type Theme = "light" | "dark"

const themes: Theme[] = ["light", "dark"]

/** Waits until the screen stops moving, so axe reads the colors a visitor ends up with. */
async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.images).every((image) => image.complete)
  )
  await page.evaluate(async () => {
    const running = (): Animation[] =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState !== "finished" &&
            animation.effect?.getComputedTiming().iterations !== Infinity
        )
    for (let left = running(); left.length > 0; left = running()) {
      await Promise.allSettled(left.map((animation) => animation.finished))
    }
  })
}

async function expectNoViolations(page: Page): Promise<void> {
  await settle(page)

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()

  expect(
    results.violations,
    results.violations
      .map(
        (violation) =>
          `${violation.id} (${violation.impact}): ${violation.help}\n` +
          violation.nodes
            .map((node) => `  - ${node.target.join(" ")}`)
            .join("\n")
      )
      .join("\n")
  ).toEqual([])
}

test.describe("first words axe (WCAG 2.2 AA)", () => {
  test.use({ api: { signedOut: true } })

  for (const theme of themes) {
    test(`${theme}: the course page, a word met, a prompt, an answer and the summary`, async ({
      page,
    }) => {
      await turnOnFirstWords(page)
      await keepPracticeOrder(page)
      await page.addInitScript((nextTheme) => {
        window.localStorage.setItem("theme", nextTheme)
      }, theme)

      await page.goto(course, { waitUntil: "load" })
      await expect(
        page.locator("main").getByRole("link", { name: "Start learning" })
      ).toBeVisible()
      await expectNoViolations(page)

      await page.goto(firstWords, { waitUntil: "load" })
      await expect(
        page.getByRole("region", { name: "New word 1 of 5" })
      ).toBeVisible()
      await expectNoViolations(page)

      await meetWords(page)
      await expectNoViolations(page)

      await page.getByRole("button", { name: "Reveal answer" }).click()
      await expect(
        page.getByRole("group", { name: "Did you know it?" })
      ).toBeVisible()
      await expectNoViolations(page)

      await page.getByRole("button", { name: /^Yes, I knew it/ }).click()
      for (let word = 1; word < ANSWERS.length; word += 1) {
        await page.getByRole("button", { name: "Reveal answer" }).click()
        await page.getByRole("button", { name: /^Yes, I knew it/ }).click()
      }
      await expect(
        page.getByRole("region", { name: "Save your words" })
      ).toBeVisible()
      await expectNoViolations(page)
    })
  }

  test("the course that isn't there", async ({ page }) => {
    await turnOnFirstWords(page)
    await page.goto("/first-words/no-such-course", { waitUntil: "load" })
    await expect(
      page.getByRole("heading", { name: "We couldn't find that course" })
    ).toBeVisible()
    await expectNoViolations(page)
  })
})
