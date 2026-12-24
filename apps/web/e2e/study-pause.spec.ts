import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import { openPractice } from "./study"

/**
 * Pause (#134): the card hides and the clock stops until the learner resumes, in any session.
 * Classroom mode pauses on its own when the learner leaves the window.
 */
const study = "/study/spanish-core-1000?mode=learn"

function pauseButton(page: Page): Locator {
  return page.getByRole("button", { name: "Pause", exact: true })
}

function resumeButtons(page: Page): Locator {
  return page.getByRole("button", { name: "Resume", exact: true })
}

function pausedPanel(page: Page): Locator {
  return page.getByRole("region", { name: "Paused" })
}

/** The card and its answer field, which go inert while paused. */
function card(page: Page): Locator {
  return page.getByRole("region", { name: "Practice" })
}

function answerField(page: Page): Locator {
  return page.getByRole("textbox", { name: "Your answer" })
}

async function setTabHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => value,
    })
    document.dispatchEvent(new Event("visibilitychange"))
  }, hidden)
}

async function expectPaused(page: Page): Promise<void> {
  await expect(pausedPanel(page)).toBeVisible()
  // Inert: browsers leave it out of the accessibility tree and focus order. Playwright's roles still see it.
  await expect(card(page).locator("xpath=ancestor::*[@inert]")).toHaveCount(1)
  await expect(answerField(page)).not.toBeFocused()
}

async function expectStudying(page: Page): Promise<void> {
  await expect(pausedPanel(page)).toHaveCount(0)
  await expect(card(page)).toBeVisible()
  await expect(card(page).locator("xpath=ancestor::*[@inert]")).toHaveCount(0)
}

test.describe("pausing a session", () => {
  test("Pause hides the card, and Resume brings it back with the answer half typed", async ({
    page,
    isMobile,
  }) => {
    await openPractice(page, study)
    await answerField(page).fill("ca")

    await pauseButton(page).click()
    await expectPaused(page)
    await expect(pausedPanel(page)).toContainText(
      "The card is hidden and the clock is stopped. Take all the time you need."
    )
    // Everyday mode never pauses on its own, so there is no note on why.
    await expect(pausedPanel(page)).not.toContainText("whenever you leave")

    // Resume, in the panel, has focus: Space or Enter brings the card back.
    await expect(resumeButtons(page).last()).toBeFocused()
    await page.keyboard.press("Enter")

    await expectStudying(page)
    await expect(answerField(page)).toHaveValue("ca")
    // On a phone, focus from code would bring the keyboard up over the field.
    if (isMobile) await expect(card(page)).toBeFocused()
    else await expect(answerField(page)).toBeFocused()
    await expect(pauseButton(page)).toBeVisible()
  })

  test("P pauses and resumes, but types a p in the answer field", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Keys are for a keyboard: runs in the desktop project.")
    await openPractice(page, study)
    await answerField(page).pressSequentially("hip")
    await expect(answerField(page)).toHaveValue("hip")
    await expectStudying(page)

    // Off the field, to Submit: there P is the shortcut.
    await page.keyboard.press("Tab")
    await page.keyboard.press("p")
    await expectPaused(page)

    await page.keyboard.press("p")
    await expectStudying(page)
    await expect(answerField(page)).toHaveValue("hip")
  })

  test("no dock while a turned-over card is paused, and it comes back on Resume", async ({
    page,
  }) => {
    await openPractice(page, study)
    await answerField(page).fill("cat")
    await page.getByRole("button", { name: "Submit" }).click()
    const dock = page.getByRole("group", { name: "How did it go?" })
    await expect(dock).toBeVisible()

    await pauseButton(page).click()
    await expect(pausedPanel(page)).toBeVisible()
    await expect(dock).toHaveCount(0)

    await resumeButtons(page).last().click()
    await expect(dock).toBeVisible()
  })

  test("the clock stops while paused, so a pause never makes an answer look slow", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Runs once, in the desktop project.")
    await page.clock.install()
    await openPractice(page, study)
    // gato first, then casa, whose typo "hous" is quick under 3.5 s (study-timing.spec.ts).
    await answerField(page).fill("cat")
    await page.getByRole("button", { name: "Submit" }).click()
    await page.keyboard.press("Enter")
    await expect(card(page)).toContainText("casa")

    await page.clock.runFor(1_000)
    await pauseButton(page).click()
    await expectPaused(page)
    await page.clock.runFor(5 * 60_000)
    await resumeButtons(page).last().click()

    await answerField(page).fill("hous")
    await page.getByRole("button", { name: "Submit" }).click()
    await expect(
      page
        .getByRole("group", { name: "Did you know it?" })
        .getByRole("button", { name: "Yes, just a typo" })
    ).toHaveAttribute("aria-keyshortcuts", "Enter 2")
  })

  test("leaving the tab only stops the clock in an everyday session", async ({
    page,
  }) => {
    await openPractice(page, study)
    await setTabHidden(page, true)
    await setTabHidden(page, false)

    await expectStudying(page)
  })

  test("nothing to pause on the summary", async ({ page }) => {
    await page.goto(`${study}&preview=complete`, { waitUntil: "networkidle" })
    await expect(
      page.getByRole("button", { name: "Study these words again" })
    ).toBeVisible()
    await expect(pauseButton(page)).toHaveCount(0)
  })
})

test.describe("Classroom mode", () => {
  test.use({ api: { settings: { classroomMode: true } } })

  test("leaving the window pauses the session and hides the card", async ({
    page,
  }) => {
    await openPractice(page, study)
    await answerField(page).fill("ca")

    await page.evaluate(() => window.dispatchEvent(new Event("blur")))
    await expectPaused(page)
    await expect(pausedPanel(page)).toContainText(
      "Classroom mode pauses whenever you leave this window."
    )

    await resumeButtons(page).last().click()
    await expectStudying(page)
    await expect(answerField(page)).toHaveValue("ca")
  })

  test("leaving the tab pauses it too", async ({ page }) => {
    await openPractice(page, study)
    await setTabHidden(page, true)
    await setTabHidden(page, false)

    await expectPaused(page)
  })
})
