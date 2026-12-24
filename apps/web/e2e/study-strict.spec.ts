import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * Strict spelling (#147): in a language the learner chose, a typed word must be written exactly.
 * What differed is highlighted, a recalled word still counts, and its spelling is logged.
 */
const review = "/study/spanish-core-1000?mode=review"

function answerField(page: Page): Locator {
  return page.getByRole("textbox", { name: "Your answer" })
}

function verdict(page: Page): Locator {
  return page.getByRole("region", { name: "Answer" })
}

/** What a screen reader hears of the accepted answer: the word, then what to check. */
function spoken(page: Page): Locator {
  return verdict(page)
    .locator("p", { hasText: "It's written" })
    .locator(".sr-only")
}

test.describe("strict spelling", () => {
  test.describe("on for Spanish", () => {
    test.use({
      api: { settings: { strictSpelling: ["es"] }, reviewsDue: true },
    })

    test("asks for each word due in Spanish, its spelling not yet practiced", async ({
      page,
    }) => {
      await page.goto(review, { waitUntil: "networkidle" })
      await expect(
        page.getByText("How do you say this in Spanish?")
      ).toBeVisible()
      await expect(answerField(page)).toHaveAttribute("lang", "es")
    })

    test("a missing capital is highlighted, the word still recalled and logged", async ({
      page,
      sentReviews,
    }) => {
      await page.goto(review, { waitUntil: "networkidle" })
      // The first card due is gato.
      await answerField(page).fill("Gato")
      await page.keyboard.press("Enter")

      await expect(verdict(page)).toContainText("Almost! Check the capitals.")
      const slip = verdict(page).locator("mark")
      await expect(slip).toHaveText("g")
      await expect(slip).toHaveAttribute("class", /bg-warning/)
      // A screen reader hears the whole word, then what to check.
      await expect(spoken(page)).toHaveText("gato (check the capitals: g)")

      // Recalled: the choices are a correct answer's.
      await page.getByRole("button", { name: /^Got it/ }).click()
      await expect
        .poll(() => sentReviews.map((r) => [r.outcome, r.spelling]))
        .toEqual([["got_it", { strict: true, errors: ["case"] }]])
    })

    test("written exactly, it is correct and logged as spelled right", async ({
      page,
      sentReviews,
    }) => {
      await page.goto(review, { waitUntil: "networkidle" })
      await answerField(page).fill("gato")
      await page.keyboard.press("Enter")

      await expect(verdict(page)).toContainText("Correct!")
      await expect(verdict(page).locator("mark")).toHaveCount(0)
      await page.getByRole("button", { name: /^Got it/ }).click()
      await expect
        .poll(() => sentReviews.map((r) => r.spelling))
        .toEqual([{ strict: true, errors: [] }])
    })
  })

  test.describe("off", () => {
    test.use({ api: { reviewsDue: true } })

    test("a missing accent is still highlighted, as a near answer", async ({
      page,
    }) => {
      await page.goto(`${review}&preview=production-accent`, {
        waitUntil: "networkidle",
      })
      await expect(verdict(page)).toContainText("Almost! Check the accents.")
      await expect(verdict(page).locator("mark")).toHaveText("é")
      await expect(spoken(page)).toHaveText("café (check the accent: é)")
    })
  })

  test("the previews show each slip, highlighted", async ({ page }) => {
    await page.goto(`${review}&preview=strict-punctuation`, {
      waitUntil: "networkidle",
    })
    await expect(verdict(page)).toContainText("Almost! Check the accents.")
    await expect(verdict(page).locator("mark")).toHaveText(["¿", "Q", "é", "?"])
    await expect(spoken(page)).toHaveText(
      "¿Qué tal? (check the punctuation: ¿, check the capitals: Q, check the accent: é, check the punctuation: ?)"
    )
  })

  test("a wrong article is a miss, and the word comes back (#311)", async ({
    page,
    isMobile,
  }) => {
    await page.goto(`${review}&preview=strict-article`, {
      waitUntil: "networkidle",
    })
    await expect(verdict(page)).toContainText("Not quite")
    await page.getByRole("button", { name: /Continue/ }).click()
    await expect(answerField(page)).toBeVisible()
    // A phone waits for a tap.
    if (!isMobile) await expect(answerField(page)).toBeFocused()
  })

  test("something added is highlighted where it was typed, never a right letter", async ({
    page,
  }) => {
    await page.goto(`${review}&preview=strict-extra`, {
      waitUntil: "networkidle",
    })
    await expect(
      verdict(page).locator("p", { hasText: "You answered" }).locator("mark")
    ).toHaveText(["."])
    await expect(
      verdict(page).locator("p", { hasText: "It's written" }).locator("mark")
    ).toHaveText(["c"])
    await expect(spoken(page)).toHaveText(
      "café (check the capitals: c, remove the extra punctuation: .)"
    )
  })
})
