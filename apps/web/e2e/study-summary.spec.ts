import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import { openPractice } from "./study"

/**
 * The session summary (#51): what a real session added up to, focus on the
 * result, the main action on a phone's first screen, and studying again.
 */
const study = "/study/spanish-core-1000?mode=learn"
const WORDS = 5

/** Reveal shows the word on screen; a digit picks a dock choice by position. */
async function revealAndPick(page: Page, key: string): Promise<void> {
  await page.getByRole("button", { name: "Reveal answer" }).click()
  await expect(
    page.getByRole("group", { name: "Did you know it?" })
  ).toBeVisible()
  await page.keyboard.press(key)
}

function summary(page: Page): Locator {
  return page.getByRole("region", { name: "All done!" })
}

test.describe("study session summary", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  test("A session knew every word: all remembered, focus on the result", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await openPractice(page, study)
    for (let word = 0; word < WORDS; word += 1) {
      await revealAndPick(page, "3") // "Yes, I knew it"
    }

    await expect(summary(page)).toBeFocused()
    const stats = page.getByRole("list", { name: "Session results" })
    await expect(stats).toContainText("5words studied")
    await expect(stats).toContainText("100%remembered the first time")
    await expect(summary(page)).toContainText("You finished all 5 words")

    // The main action is on the first screen of a small phone.
    const back = page.getByRole("link", { name: "Back to dashboard" })
    const box = await back.boundingBox()
    expect(
      (box?.y ?? Infinity) + (box?.height ?? 0),
      "below the first screen"
    ).toBeLessThanOrEqual(667)
  })

  test("A missed word counts once, but not as remembered", async ({ page }) => {
    await openPractice(page, study)
    await revealAndPick(page, "1") // "No, I didn't": back at the end of the queue
    for (let word = 0; word < WORDS; word += 1) {
      await revealAndPick(page, "3")
    }

    const stats = page.getByRole("list", { name: "Session results" })
    await expect(stats).toContainText("5words studied")
    await expect(stats).toContainText("80%remembered the first time")
  })

  test("Each round counts only its own minutes", async ({ page }) => {
    await page.clock.install()
    await openPractice(page, study)
    const stats = page.getByRole("list", { name: "Session results" })

    await page.clock.runFor(3 * 60_000)
    for (let word = 0; word < WORDS; word += 1) {
      await revealAndPick(page, "3")
    }
    await expect(stats).toContainText("3minutes studied")

    await page.getByRole("button", { name: "Study these words again" }).click()
    await page.clock.runFor(60_000)
    for (let word = 0; word < WORDS; word += 1) {
      await revealAndPick(page, "3")
    }
    // Not 4: the first round's minutes stay with the first summary.
    await expect(stats).toContainText("1minute studied")
  })

  test("Studying again starts from the first word", async ({ page }) => {
    await page.goto(`${study}&preview=complete`, { waitUntil: "networkidle" })
    await page.getByRole("button", { name: "Study these words again" }).click()

    await expect(
      page.getByRole("textbox", { name: "Your answer" })
    ).toBeFocused()
    await expect(page.getByRole("region", { name: "Practice" })).toContainText(
      "gato"
    )
    await expect(page.getByText("5 words left")).toBeVisible()
  })

  test("Enter goes back to the dashboard", async ({ page }) => {
    await page.goto(`${study}&preview=complete`, { waitUntil: "networkidle" })
    await expect(summary(page)).toBeFocused()
    const back = page.getByRole("link", { name: "Back to dashboard" })
    await expect(back).toHaveAttribute("aria-keyshortcuts", "Enter")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test("Enter held down from the last card stays on the summary", async ({
    page,
  }) => {
    await openPractice(page, study)
    for (let word = 0; word < WORDS - 1; word += 1) {
      await revealAndPick(page, "3")
    }
    // A right answer, so the dock's Enter settles the last word ("Got it").
    await page.keyboard.type("how are you")
    await page.keyboard.press("Enter")
    await expect(
      page.getByRole("group", { name: "How did it go?" })
    ).toBeVisible()
    // The keys that repeat while Enter is held must not go on past the summary.
    await page.keyboard.down("Enter")
    await expect(summary(page)).toBeFocused()
    await page.keyboard.down("Enter")
    await page.keyboard.down("Enter")
    await page.keyboard.up("Enter")
    await expect(summary(page)).toBeVisible()
    await expect(page).toHaveURL(/\/study\//)
  })

  test("Enter on Study these words again still starts over", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=complete`, { waitUntil: "networkidle" })
    await page.getByRole("button", { name: "Study these words again" }).focus()
    await page.keyboard.press("Enter")
    await expect(
      page.getByRole("textbox", { name: "Your answer" })
    ).toBeFocused()
    await expect(page).toHaveURL(/\/study\//)
  })
})
