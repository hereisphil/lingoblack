import type { Page } from "@playwright/test"
import { expect, test } from "./api"
import { holdSession } from "./home"

/**
 * #330: the marketing header keeps its place while the page loads. The session's
 * answer is held back, and the links, Theme and Sign in sit where they end up.
 */

const widths = [375, 1100, 1440] as const
const links = ["Home", "Courses", "Features", "Blog"]

/** `src/lib/session-hint.ts` keeps the last visit's answer under this key. */
async function lastVisitSignedIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("lingoblack.signed-in", "1")
  })
}

type Places = Record<string, { left: number; right: number }>

/** Where each link and button the header shows sits, by its name. */
async function places(page: Page): Promise<Places> {
  return page.getByRole("banner").evaluate((header) => {
    const found: Places = {}
    for (const element of header.querySelectorAll("a, button")) {
      if (element.getClientRects().length === 0) continue
      if (getComputedStyle(element).visibility === "hidden") continue
      const name =
        element.getAttribute("aria-label") ?? element.textContent.trim()
      const box = element.getBoundingClientRect()
      found[name] = { left: box.left, right: box.right }
    }
    return found
  })
}

/** Opens "/" at `width` with the session held, and reads the header once its own font is in. */
async function openHeld(
  page: Page,
  width: number
): Promise<{ before: Places; release: () => void }> {
  // No entrance: this measures the session's effect, not a fade.
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width, height: 800 })
  const release = await holdSession(page)
  await page.goto("/")
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Theme" })
  ).toBeVisible()
  // The font has its own checks below. Here Inter is in before the first reading.
  await page.evaluate(async () => {
    await document.fonts.load('500 14px "Inter Variable"')
    await document.fonts.ready
  })
  return { before: await places(page), release }
}

/** Every part read before the answer is still there, where it was. */
function expectUnmoved(before: Places, after: Places): void {
  for (const [name, place] of Object.entries(before)) {
    expect(after[name], name).toEqual(place)
  }
}

const account = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("banner").getByRole("button", { name: /^Account menu/ })

// A width belongs to the project whose header it shows: the phone bar, or the desktop row.
const skipOtherProject = (width: number): void => {
  test.skip(
    ({ isMobile }) => isMobile !== width < 1024,
    "The other project has this width."
  )
}

for (const width of widths) {
  test.describe(`at ${width} px`, () => {
    skipOtherProject(width)

    test.describe("a visitor", () => {
      test.use({ api: { signedOut: true } })

      test("has Sign in from the first paint, and nothing moves", async ({
        page,
      }) => {
        const { before, release } = await openHeld(page, width)
        expect(Object.keys(before)).toEqual(
          expect.arrayContaining(["Theme", "Sign in"])
        )
        if (width >= 1024) {
          expect(Object.keys(before)).toEqual(expect.arrayContaining(links))
        }

        const answered = page.waitForResponse(/\/api\/auth\/get-session$/)
        release()
        await answered
        // The hero's button shows once the page knows who is here.
        await expect(
          page.getByRole("link", { name: "Pick your first course" }).first()
        ).toBeVisible()
        expectUnmoved(before, await places(page))
      })

      test("who was signed in last time gets Sign in back, and the links stay", async ({
        page,
      }) => {
        await lastVisitSignedIn(page)
        const { before, release } = await openHeld(page, width)
        // The guess was a learner: a space, no Sign in yet.
        expect(before["Sign in"]).toBeUndefined()

        release()
        await expect(
          page.getByRole("banner").getByRole("link", { name: "Sign in" })
        ).toBeVisible()
        const after = await places(page)
        for (const name of links.filter((link) => link in before)) {
          expect(after[name], name).toEqual(before[name])
        }
        // And the next visit guesses right.
        expect(
          await page.evaluate(() =>
            window.localStorage.getItem("lingoblack.signed-in")
          )
        ).toBeNull()
      })
    })

    test.describe("a learner", () => {
      test("has the avatar's space from the first paint, and nothing moves", async ({
        page,
      }) => {
        await lastVisitSignedIn(page)
        const { before, release } = await openHeld(page, width)
        expect(before["Sign in"]).toBeUndefined()
        expect(before.Theme).toBeDefined()

        release()
        await expect(account(page)).toBeVisible()
        const after = await places(page)
        expectUnmoved(before, after)
        // The avatar took the space held for it, right after Theme.
        const avatar = await account(page).boundingBox()
        expect(avatar?.width).toBe(44)
        expect(avatar?.x).toBe((before.Theme?.right ?? 0) + 4)
      })

      test("on a device that never saw them signed in, the links stay", async ({
        page,
      }) => {
        const { before, release } = await openHeld(page, width)
        // The guess was a visitor.
        expect(before["Sign in"]).toBeDefined()

        release()
        await expect(account(page)).toBeVisible()
        const after = await places(page)
        for (const name of links.filter((link) => link in before)) {
          expect(after[name], name).toEqual(before[name])
        }
        expect(
          await page.evaluate(() =>
            window.localStorage.getItem("lingoblack.signed-in")
          )
        ).toBe("1")
      })
    })
  })
}

test.describe("Browse courses, on a desktop", () => {
  test.use({ api: { signedOut: true } })
  skipOtherProject(1440)

  test("leaves no gap at the top, and moves nothing when it comes", async ({
    page,
  }) => {
    const { release } = await openHeld(page, 1440)
    release()
    await expect(
      page.getByRole("link", { name: "Pick your first course" }).first()
    ).toBeVisible()
    const top = await places(page)
    // Sign in ends the row: the row's 24 px padding, and no space held past it.
    const row = await page.locator("header nav").first().boundingBox()
    expect(top["Sign in"]?.right).toBe((row?.x ?? 0) + (row?.width ?? 0) - 24)

    await page.locator("#features").scrollIntoViewIfNeeded()
    const button = page
      .getByRole("banner")
      .getByRole("link", { name: "Browse courses" })
    await expect(button).toBeVisible()
    const scrolled = await places(page)
    expectUnmoved(top, scrolled)
    // It fits between the links and Theme.
    expect(scrolled["Browse courses"]?.left).toBeGreaterThan(
      scrolled.Blog?.right ?? Infinity
    )
    expect(scrolled["Browse courses"]?.right).toBeLessThan(
      scrolled.Theme?.left ?? 0
    )
  })
})

test.describe("the catalog's header", () => {
  test.use({ api: { signedOut: true } })

  test("is drawn once, after the session answers", async ({ page }) => {
    const release = await holdSession(page)
    await page.goto("/courses")
    // The catalog picks its frame from the session, so it waits for it (`_catalog.tsx`).
    await expect(page.getByRole("banner")).toHaveCount(0)

    release()
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Sign in" })
    ).toBeVisible()
  })
})

test.describe("the font", () => {
  test.use({ api: { signedOut: true } })

  test("Inter's Latin file is preloaded, and it is the file the page uses", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    const preload = page.locator('link[rel="preload"][as="font"]')
    await expect(preload).toHaveCount(1)
    const href = await preload.evaluate((link: HTMLLinkElement) => link.href)
    expect(href).toMatch(/inter-latin-wght-normal[^/]*\.woff2$/)
    // Fetched once: a preload the stylesheet doesn't match would load the font twice.
    const fetched = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => name.includes("inter-latin-wght-normal"))
    )
    expect(fetched).toEqual([href])
  })

  test("the fallback is sized like Inter, so the swap keeps every width", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    const fallback = await page.evaluate(() => {
      const face = [...document.fonts].find(
        (font) => font.family.replaceAll('"', "") === "Inter Fallback"
      )
      return {
        sizeAdjust: face?.sizeAdjust,
        body: getComputedStyle(document.body).fontFamily,
      }
    })
    expect(fallback.sizeAdjust).toBe("107.12%")
    expect(fallback.body).toMatch(/^"Inter Variable", "Inter Fallback"/)
  })
})
