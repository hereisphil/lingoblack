import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { expect, test } from "./api"
import { studyPreviewNames } from "../src/routes/_session/-components/study-previews"

type Theme = "light" | "dark"

const themes: Theme[] = ["light", "dark"]

/** A study session plus every `?preview=` snapshot from #49: prompts, verdicts, and the session lifecycle. */
const base = "/study/spanish-core-1000?mode=learn"
const paths = [
  base,
  ...studyPreviewNames.map((name) => `${base}&preview=${name}`),
]

async function openSession(
  page: Page,
  path: string,
  theme: Theme
): Promise<void> {
  await page.addInitScript((nextTheme) => {
    window.localStorage.setItem("theme", nextTheme)
  }, theme)
  await page.goto(path, { waitUntil: "load" })
  await expect(page.locator("main")).toBeVisible()
}

/**
 * Waits until the screen stops moving, so axe reads the colors a learner ends up with.
 * A loading pulse never finishes, and ends cancelled when its picture arrives: it is skipped.
 */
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
    // Again after each wait: a picture that just arrived starts its own fade.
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

/** Study states with two columns on a wide screen (#291). The desktop project's 1280 px already has them; this is full screen. */
const wide = [
  "meet",
  "revealed",
  "wrong",
  "mnemonic-image",
  "mnemonic-none",
  "focus-mode",
]

test.describe("study session axe (WCAG 2.2 AA)", () => {
  test.describe("full screen, 1920 x 1080", () => {
    test.skip(({ isMobile }) => isMobile, "A desktop size.")

    for (const theme of themes) {
      for (const name of wide) {
        test(`${theme} ${name}`, async ({ page }) => {
          await page.setViewportSize({ width: 1920, height: 1080 })
          await openSession(page, `${base}&preview=${name}`, theme)
          await expectNoViolations(page)
        })
      }
    }
  })

  test.describe("desktop", () => {
    test.skip(
      ({ isMobile }) => isMobile,
      "Phone coverage is the smoke path below."
    )

    for (const theme of themes) {
      for (const path of paths) {
        test(`${theme} ${path}`, async ({ page }) => {
          await openSession(page, path, theme)
          await expectNoViolations(page)
        })
      }
    }
  })

  test.describe("the Sound off notice (#313)", () => {
    test.skip(({ isMobile }) => isMobile, "Keys are for a keyboard.")
    for (const theme of themes) {
      test(theme, async ({ page }) => {
        await openSession(page, base, theme)
        await page.getByRole("button", { name: "Sound" }).click()
        await page.keyboard.press("Alt+KeyR")
        await expect(page.getByText("Sound is off.")).toBeVisible()
        await expectNoViolations(page)
      })
    }
  })

  test.describe("phone smoke", () => {
    test.skip(({ isMobile }) => !isMobile, "Desktop covers the full matrix.")

    test("light default session", async ({ page }) => {
      await openSession(page, base, "light")
      await expectNoViolations(page)
    })
  })
})
