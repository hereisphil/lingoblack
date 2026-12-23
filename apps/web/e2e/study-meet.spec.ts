import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import { keepPracticeOrder, meetWords } from "./study"

/** A learn session meets each new word before it tests it (#241). */
const study = "/study/spanish-core-1000?mode=learn"

/** The card, named by where the learner is: "New word 2 of 5", "Practice". */
function card(page: Page, label: string): Locator {
  return page.getByRole("region", { name: label })
}

function mnemonic(page: Page): Locator {
  return page.getByRole("region", { name: "Mnemonic", exact: true })
}

test.describe("meeting new words", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  test("the story showing when the learner moves on is shown first on later reveals", async ({
    page,
  }) => {
    await keepPracticeOrder(page)
    await page.goto(study, { waitUntil: "networkidle" })
    await expect(mnemonic(page)).toContainText("lucia_m")
    await page.getByRole("button", { name: "Next mnemonic" }).click()
    await expect(mnemonic(page)).toContainText("kenji.k")

    await meetWords(page)
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await expect(mnemonic(page)).toContainText("kenji.k")

    // And in the next session, too.
    await page.reload({ waitUntil: "networkidle" })
    await expect(card(page, "New word 1 of 5")).toContainText("gato")
    await expect(mnemonic(page)).toContainText("kenji.k")
  })

  test("the label says where the learner is, and the bar counts words settled", async ({
    page,
  }) => {
    await keepPracticeOrder(page)
    await page.goto(study, { waitUntil: "networkidle" })
    const bar = page.getByRole("progressbar", { name: "Session progress" })
    for (const [n, term] of ["gato", "casa", "comer", "rápido"].entries()) {
      await expect(card(page, `New word ${String(n + 1)} of 5`)).toContainText(
        term
      )
      // Meeting a word settles nothing.
      await expect(bar).toHaveAttribute("aria-valuenow", "0")
      await page.getByRole("button", { name: "Next", exact: true }).click()
    }
    await expect(card(page, "New word 5 of 5")).toBeVisible()
    await page.getByRole("button", { name: "Next", exact: true }).click()

    await expect(card(page, "Practice")).toContainText("gato")
    await expect(page.getByText("5 words left")).toBeVisible()
    await page.getByRole("textbox", { name: "Your answer" }).fill("cat")
    await page.keyboard.press("Enter")
    await page.keyboard.press("Enter")
    await expect(card(page, "Practice")).toContainText("casa")
    await expect(bar).toHaveAttribute("aria-valuenow", "1")
    await expect(page.getByText("4 words left")).toBeVisible()
  })

  test("Enter moves on, with its hint on hover only", async ({ page }) => {
    await page.goto(study, { waitUntil: "networkidle" })
    const next = page.getByRole("button", { name: "Next", exact: true })
    await expect(next).toHaveAttribute("aria-keyshortcuts", "Enter")
    const hint = next.locator("kbd")
    await expect(hint).toHaveCSS("opacity", "0")
    await next.hover()
    await expect(hint).toHaveCSS("opacity", "1")

    await page.mouse.move(0, 0)
    await page.keyboard.press("Enter")
    await expect(card(page, "New word 2 of 5")).toBeFocused()
  })

  test("Enter held down moves on one word, not more", async ({ page }) => {
    await page.goto(study, { waitUntil: "networkidle" })
    // The session waits up to a second for voices, after the network is idle.
    await expect(card(page, "New word 1 of 5")).toBeVisible()
    await page.keyboard.down("Enter")
    await expect(card(page, "New word 2 of 5")).toBeVisible()
    // The keys that repeat while Enter is held must not skip the word.
    await page.keyboard.down("Enter")
    await page.keyboard.down("Enter")
    await page.keyboard.up("Enter")
    await expect(card(page, "New word 2 of 5")).toBeVisible()

    // The same with the Next button focused.
    await page.getByRole("button", { name: "Next", exact: true }).focus()
    await page.keyboard.down("Enter")
    await expect(card(page, "New word 3 of 5")).toBeVisible()
    await page.keyboard.down("Enter")
    await page.keyboard.down("Enter")
    await page.keyboard.up("Enter")
    await expect(card(page, "New word 3 of 5")).toBeVisible()
  })
})

test.describe("meeting new words on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "Runs once, in the phone project.")
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 375, height: 667 },
    { width: 375, height: 812 },
  ]) {
    test(`Next stays on the first screen with the mnemonic showing at ${String(viewport.width)}x${String(viewport.height)}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await page.goto(study, { waitUntil: "networkidle" })
      const next = page.getByRole("button", { name: "Next", exact: true })
      const known = page.getByRole("button", { name: "I already know it" })
      await expect(next).toBeInViewport()
      // One line each, side by side.
      const [nextBox, knownBox] = await Promise.all([
        next.boundingBox(),
        known.boundingBox(),
      ])
      // A wrapped label would make it 68 px or more.
      expect(knownBox?.height).toBeLessThanOrEqual(44)
      const middle = (box: typeof nextBox): number =>
        box === null ? Number.NaN : box.y + box.height / 2
      expect(Math.abs(middle(knownBox) - middle(nextBox))).toBeLessThan(1)

      await mnemonic(page).scrollIntoViewIfNeeded()
      await expect(mnemonic(page)).toBeInViewport()
      await expect(next).toBeInViewport({ ratio: 1 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(viewport.width)
    })
  }
})

/** A new word, its meaning, its example and its mnemonic on one screen, side by side (#291). */
test.describe("meeting new words on a wide screen", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`all of it shows with no scrolling at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await keepPracticeOrder(page)
      await page.goto(study, { waitUntil: "networkidle" })
      const word = card(page, "New word 1 of 5")
      const about = page.getByRole("region", { name: "About this word" })
      const dockTop = await page
        .getByRole("button", { name: "Next", exact: true })
        .evaluate(
          (next) =>
            next.closest("[role=group]")?.getBoundingClientRect().top ?? 0
        )

      for (const part of [
        word,
        about.getByRole("heading", { name: "Meaning" }),
        about.getByRole("heading", { name: "Example" }),
        mnemonic(page),
      ]) {
        const box = await part.boundingBox()
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(dockTop)
      }
      // Word first, mnemonic beside it at the end of the line.
      const wordBox = await word.boundingBox()
      const storyBox = await mnemonic(page).boundingBox()
      expect(storyBox?.x ?? 0).toBeGreaterThan(
        (wordBox?.x ?? 0) + (wordBox?.width ?? 0)
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollHeight > window.innerHeight
        )
      ).toBe(false)
    })
  }

  test("right to left, the word is on the right and the mnemonic on the left", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${study}&preview=meet&pseudo=rtl`, {
      waitUntil: "networkidle",
    })
    const word = await page
      .locator("section", { has: page.locator("#session-mode") })
      .boundingBox()
    const story = await page
      .locator("main section[aria-labelledby]")
      .last()
      .boundingBox()
    expect((story?.x ?? 0) + (story?.width ?? 0)).toBeLessThan(word?.x ?? 0)
  })
})
