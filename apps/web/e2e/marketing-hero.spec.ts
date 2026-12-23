import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import { holdSession } from "./home"

/**
 * #238: the home hero's amber button. A visitor picks a first course; a
 * signed-in learner goes back to their dashboard. `/` never redirects.
 */

const hint = "See every course first. No account needed."
/** The hero, the page's first section. The closing band repeats its button and hint (#292). */
const hero = (page: Page): Locator => page.locator("main section").first()
const howItWorks = (page: Page): Locator =>
  page.getByRole("link", { name: "See how it works" })

test.describe("a visitor", () => {
  test.use({ api: { signedOut: true } })

  test("picks a first course, as before", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    const button = hero(page).getByRole("link", {
      name: "Pick your first course",
    })
    await expect(button).toBeVisible()
    await expect(button).toHaveAttribute("href", "/courses")
    await expect(button).toHaveAccessibleDescription(hint)
    await expect(hero(page).getByText(hint)).toBeVisible()
    await expect(
      hero(page).getByRole("link", { name: "Go to your dashboard" })
    ).toHaveCount(0)

    await button.click()
    await expect(page).toHaveURL(/\/courses$/)
  })

  test("nothing moves while the session loads", async ({ page }) => {
    // No entrance (#292): this measures the session's effect, not the hero sliding in.
    await page.emulateMedia({ reducedMotion: "reduce" })
    const release = await holdSession(page)
    await page.goto("/")
    await expect(howItWorks(page)).toBeVisible()
    // Inter replacing the fallback font is no session's doing.
    await page.evaluate(() => document.fonts.ready)
    const before = await howItWorks(page).boundingBox()
    // Held unseen: no button to press before the page knows who's here.
    await expect(
      hero(page).getByRole("link", { name: "Pick your first course" })
    ).toBeHidden()

    release()
    await expect(
      hero(page).getByRole("link", { name: "Pick your first course" })
    ).toBeVisible()
    expect(await howItWorks(page).boundingBox()).toEqual(before)
  })
})

test.describe("a signed-in learner", () => {
  test("goes back to their dashboard, with no hint", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    // The session doesn't redirect: the marketing page stays.
    await expect(page).toHaveURL(/\/$/)
    const button = hero(page).getByRole("link", {
      name: "Go to your dashboard",
    })
    await expect(button).toBeVisible()
    await expect(button).toHaveAttribute("href", "/dashboard")
    await expect(hero(page).getByText(hint)).toBeHidden()
    await expect(
      hero(page).getByRole("link", { name: "Pick your first course" })
    ).toHaveCount(0)

    await button.click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test("nothing moves while the session loads", async ({ page }) => {
    // No entrance (#292): this measures the session's effect, not the hero sliding in.
    await page.emulateMedia({ reducedMotion: "reduce" })
    const release = await holdSession(page)
    await page.goto("/")
    await expect(howItWorks(page)).toBeVisible()
    // Inter replacing the fallback font is no session's doing.
    await page.evaluate(() => document.fonts.ready)
    const before = await howItWorks(page).boundingBox()

    release()
    await expect(
      hero(page).getByRole("link", { name: "Go to your dashboard" })
    ).toBeVisible()
    expect(await howItWorks(page).boundingBox()).toEqual(before)
  })
})

test.describe("the closing band (#292)", () => {
  test.use({ api: { signedOut: true } })

  test("repeats the hero's button and hint for a visitor", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    const band = page.getByRole("region", { name: /Your first word/ })
    const button = band.getByRole("link", { name: "Pick your first course" })
    await button.scrollIntoViewIfNeeded()
    await expect(button).toHaveAttribute("href", "/courses")
    await expect(button).toHaveAccessibleDescription(hint)
  })
})

test.describe("the first paint (#292)", () => {
  test.use({ api: { signedOut: true } })

  test("the largest paint is the headline, which never fades in", async ({
    page,
  }) => {
    // Recorded from the start, so a busy machine can't read the list before the headline joins it.
    await page.addInitScript(() => {
      const record = window as unknown as { largestPaint?: string }
      new PerformanceObserver((list) => {
        const element = (
          list.getEntries().at(-1) as
            (PerformanceEntry & { element: Element | null }) | undefined
        )?.element
        const heading = element?.closest("h1") ?? element
        record.largestPaint = heading
          ? `${heading.tagName} ${getComputedStyle(heading).opacity}`
          : "none"
      }).observe({ type: "largest-contentful-paint", buffered: true })
    })
    await page.goto("/", { waitUntil: "networkidle" })
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { largestPaint?: string }).largestPaint
        )
      )
      .toBe("H1 1")
    await expect(page.locator("h1")).not.toHaveClass(/animate-in/)
  })
})
