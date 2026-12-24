import type { Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * Each button's key shows all the time with a mouse or trackpad, and never on touch (#314).
 * Keys at rest must not cover a label, leave their button or squeeze the header.
 */
const study = "/study/spanish-core-1000?mode=learn"

/** The session's states, and every key each one shows, in reading order. */
const states = [
  { name: "meet", preview: "meet", keys: ["Esc", "P", "F", "R", "Enter"] },
  // R types in the answer field, so the speaker names the key that works there (#313).
  {
    name: "prompt",
    preview: "practice-first",
    keys: ["Esc", "P", "F", "Alt+R"],
  },
  {
    name: "choice",
    preview: "choice-long",
    keys: ["Esc", "P", "F", "R", "1", "2", "3", "4"],
  },
  {
    name: "listening",
    preview: "listening",
    keys: ["Esc", "P", "F", "R", "Enter"],
  },
  // Four outcomes; Enter picks the amber one.
  {
    name: "revealed",
    preview: "revealed",
    keys: ["Esc", "P", "F", "R", "Enter", "2", "3", "4"],
  },
  { name: "summary", preview: "complete", keys: ["Esc", "F", "Enter"] },
] as const

async function open(page: Page, preview: string, query = ""): Promise<void> {
  await page.goto(`${study}&preview=${preview}${query}`, {
    waitUntil: "networkidle",
  })
  await expect(page.locator("main")).toBeVisible()
  await page.mouse.move(0, 0)
}

/** The keys on screen, as text. */
const shownKeys = (page: Page): Promise<string[]> =>
  page.locator("kbd:visible").allTextContents()

/** Every key that covers text, is cut off, or hangs out of its button. */
function misplacedKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = []
    for (const key of document.querySelectorAll("kbd")) {
      const box = key.getBoundingClientRect()
      if (box.width === 0) continue
      const name = key.textContent
      // The speaker's key sits beside its button; the others are inside theirs.
      const button = key.closest("a, button")
      const area = key.closest("header, [role=group], section") ?? button
      if (area === null) {
        problems.push(`${name} is on no button or card`)
        continue
      }
      const outer = (button ?? area).getBoundingClientRect()
      if (
        box.left < outer.left ||
        box.right > outer.right ||
        box.top < outer.top ||
        box.bottom > outer.bottom
      ) {
        problems.push(`${name} hangs out of its ${button ? "button" : "card"}`)
      }
      if (key.scrollWidth > key.clientWidth) problems.push(`${name} is cut off`)

      const texts = document.createTreeWalker(area, NodeFilter.SHOW_TEXT)
      while (texts.nextNode()) {
        const text = texts.currentNode
        if (key.contains(text) || text.parentElement?.closest(".sr-only")) {
          continue
        }
        const range = document.createRange()
        range.selectNodeContents(text)
        // A long title ends in "…": the text past its box isn't drawn.
        const title = text.parentElement?.closest(".truncate")
        const clip = title?.getBoundingClientRect() ?? {
          left: -Infinity,
          right: Infinity,
        }
        for (const rect of range.getClientRects()) {
          const right = Math.min(rect.right, clip.right)
          const left = Math.max(rect.left, clip.left)
          const covers =
            Math.min(box.right, right) - Math.max(box.left, left) > 1 &&
            Math.min(box.bottom, rect.bottom) - Math.max(box.top, rect.top) > 1
          if (covers) problems.push(`${name} covers "${text.textContent}"`)
        }
      }
    }
    return problems
  })
}

test.describe("keys with a mouse or trackpad", () => {
  test.skip(({ isMobile }) => isMobile, "Runs in the desktop project.")

  for (const { name, preview, keys } of states) {
    test(`${name}: every key shows at rest`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await open(page, preview)
      expect(await shownKeys(page)).toEqual([...keys])
      for (const key of await page.locator("kbd:visible").all()) {
        await expect(key).toHaveCSS("opacity", "1")
        await expect(key).toHaveAttribute("aria-hidden", "true")
      }
    })

    for (const pseudo of ["", "&pseudo=long", "&pseudo=rtl"]) {
      test(`${name}: no key covers a label ${pseudo}`, async ({ page }) => {
        // 360 px with a mouse: a narrow window, or 1280 px zoomed in.
        for (const width of [360, 768, 1024, 1280]) {
          await page.setViewportSize({ width, height: 800 })
          await open(page, preview, pseudo)
          expect(await misplacedKeys(page), `at ${String(width)} px`).toEqual(
            []
          )
        }
      })
    }
  }

  test("paused: Resume shows P, in the header and on the panel", async ({
    page,
  }) => {
    await open(page, "meet")
    await page.keyboard.press("p")
    const resume = page.getByRole("button", { name: "Resume" })
    await expect(resume).toHaveCount(2)
    for (const button of await resume.all()) {
      await expect(button.locator("kbd")).toBeVisible()
    }
  })

  // Linux draws text a little wider than a Mac. A due time that wraps makes the dock taller, and the page scrolls.
  test("outcomes keep their height when text is drawn wider", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await open(page, "revealed")
    const dock = page.locator("main ~ [role=group]")
    const height = (await dock.boundingBox())?.height
    await page.addStyleTag({ content: "* { letter-spacing: 0.04em }" })
    expect((await dock.boundingBox())?.height).toBe(height)
  })

  test("a label stays where it is on hover", async ({ page }) => {
    await open(page, "meet")
    const exit = page.getByRole("link", { name: "Exit" })
    const width = (await exit.boundingBox())?.width
    await exit.hover()
    expect((await exit.boundingBox())?.width).toBe(width)
  })

  test("a key takes its button's label color", async ({ page }) => {
    await open(page, "revealed")
    for (const key of await page.locator(":is(a, button) kbd:visible").all()) {
      const same = await key.evaluate(
        (element) =>
          getComputedStyle(element).color ===
          getComputedStyle(element.closest("a, button") ?? element).color
      )
      expect(same).toBe(true)
    }
  })

  test("the header keeps the course title whole on a small laptop", async ({
    page,
  }) => {
    for (const width of [768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await open(page, "revealed")
      const cut = await page
        .getByRole("heading", { level: 1 })
        .evaluate((title) => title.scrollWidth - title.clientWidth)
      expect(cut, `at ${String(width)} px`).toBe(0)
    }
  })
})

// Two rows would leave a phone held sideways almost no height for the word.
test.describe("a phone held sideways", () => {
  const sizes = [
    { width: 667, height: 375 },
    { width: 813, height: 251 },
    { width: 932, height: 430 },
  ]

  for (const { width, height } of sizes) {
    test(`the header is one row at ${String(width)}x${String(height)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      for (const pseudo of ["", "&pseudo=long", "&pseudo=rtl"]) {
        await open(page, "meet", pseudo)
        const exit = await page.locator("header a").first().boundingBox()
        const title = page.getByRole("heading", { level: 1 })
        const titleBox = await title.boundingBox()
        // Beside Exit, not below it.
        expect(titleBox?.y, pseudo).toBeLessThan(
          (exit?.y ?? 0) + (exit?.height ?? 0) / 2
        )
        expect(await misplacedKeys(page), pseudo).toEqual([])
        const count = await page.locator("header h1 + p").boundingBox()
        const pause = await page
          .locator("header button[aria-keyshortcuts=P]:visible")
          .boundingBox()
        if (count === null || pause === null) throw new Error("Not on screen")
        const apart =
          count.x + count.width <= pause.x || pause.x + pause.width <= count.x
        expect(apart, `the count is clear of Pause ${pseudo}`).toBe(true)
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        )
        expect(overflow, pseudo).toBeLessThanOrEqual(0)
      }
      await open(page, "meet")
      const cut = await page
        .getByRole("heading", { level: 1 })
        .evaluate((title) => title.scrollWidth - title.clientWidth)
      // The smallest phones may shorten a long title.
      if (width > 700) expect(cut).toBe(0)
      await expect(page.getByRole("link", { name: "Exit" })).toBeVisible()
      await expect(page.getByRole("button", { name: "Pause" })).toBeVisible()
    })
  }

  test("an upright tablet keeps two rows", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await open(page, "meet")
    const exit = await page.getByRole("link", { name: "Exit" }).boundingBox()
    const title = await page.getByRole("heading", { level: 1 }).boundingBox()
    expect(title?.y).toBeGreaterThan((exit?.y ?? 0) + (exit?.height ?? 0))
  })
})

test.describe("keys on a touch screen", () => {
  test.skip(({ isMobile }) => !isMobile, "Runs in the phone project.")

  for (const { name, preview } of states) {
    test(`${name}: no key shows`, async ({ page }) => {
      await open(page, preview)
      // They are in the page, so this fails if they start to show.
      expect(await page.locator("kbd").count()).toBeGreaterThan(0)
      expect(await shownKeys(page)).toEqual([])
    })
  }
})
