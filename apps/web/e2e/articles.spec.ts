import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "./api"

/** The written pages (#212, and /contact since #333): readable by a visitor, linkable by section, sourced, no overflow. */
const articles = [
  "/about",
  "/contact",
  "/alternatives/memrise",
  "/alternatives/anki",
  "/blog/how-to-remember-spanish-words",
  "/blog/how-to-remember-french-words",
  "/blog/fsrs-explained",
]
const paths = [...articles, "/blog"]

test.use({ api: { signedOut: true } })

for (const path of paths) {
  test.describe(path, () => {
    test("may be listed in a search", async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await expect(page.locator("main h1")).toBeVisible()

      await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://lingoblack.com${path}`
      )
    })

    for (const theme of ["light", "dark"] as const) {
      test(`axe (WCAG 2.2 AA), ${theme}`, async ({ page }) => {
        await page.addInitScript((nextTheme) => {
          window.localStorage.setItem("theme", nextTheme)
        }, theme)
        await page.goto(path, { waitUntil: "networkidle" })
        await expect(page.locator("main h1")).toBeVisible()

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze()
        expect(
          results.violations.map(
            (violation) => `${violation.id}: ${violation.help}`
          )
        ).toEqual([])
      })
    }

    for (const mode of ["long", "cjk", "rtl"] as const) {
      test(`${mode} text never scrolls sideways`, async ({
        page,
        isMobile,
      }) => {
        // A mobile browser zooms out to fit wide content, which hides overflow.
        test.skip(isMobile, "Runs once, in the desktop project.")

        for (const width of [320, 375, 1440]) {
          await page.setViewportSize({ width, height: 800 })
          await page.goto(`${path}?pseudo=${mode}`, {
            waitUntil: "networkidle",
          })
          await expect(page.locator("main h1")).toBeVisible()

          const scrollWidth = await page.evaluate(
            () => document.documentElement.scrollWidth
          )
          expect(
            scrollWidth,
            `${width} px scrolls sideways`
          ).toBeLessThanOrEqual(width)
        }
      })
    }
  })
}

for (const path of articles) {
  test.describe(path, () => {
    test("every contents link lands on its section", async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await expect(page.locator("main h1")).toBeVisible()

      const links = page.locator('main nav a[href^="#"]')
      expect(await links.count()).toBeGreaterThan(0)
      for (const href of await links.evaluateAll((all) =>
        all.map((link) => link.getAttribute("href") ?? "")
      )) {
        await expect(page.locator(`main h2${href}`)).toHaveCount(1)
      }
    })

    test("has no em dash, and no text left as a template", async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await expect(page.locator("main h1")).toBeVisible()

      const text = await page.locator("main").innerText()
      expect(text).not.toContain("—")
      // A `{name}` or a `<tag>` on screen is a value or a link that was never filled in.
      expect(text).not.toMatch(/\{\w+\}|<\/?\w+>/)
    })
  })
}

// Every claim about a competitor or about research carries its source (docs/aeo.md, "Pages that answer").
// /about and /contact make no such claim.
const unsourced = new Set(["/about", "/contact"])
for (const path of articles.filter((article) => !unsourced.has(article))) {
  test(`${path} ends on its sources, each a link to another site`, async ({
    page,
  }) => {
    await page.goto(path, { waitUntil: "networkidle" })

    const sources = page.locator('main section[aria-labelledby="sources"] li')
    expect(await sources.count()).toBeGreaterThan(2)
    for (const source of await sources.all()) {
      await expect(source.locator('a[href^="https://"]').first()).toBeVisible()
    }
  })
}

test.describe("a guide and its course", () => {
  for (const [guide, course, name] of [
    ["/blog/how-to-remember-spanish-words", "spanish-starter", "Spanish"],
    ["/blog/how-to-remember-french-words", "french-starter", "French"],
  ] as const) {
    test(`${guide} shows five of the course's stories and links the course`, async ({
      page,
    }) => {
      await page.goto(guide, { waitUntil: "networkidle" })

      await expect(page.locator("main figure")).toHaveCount(5)
      await expect(page.locator("main figure mark").first()).toBeVisible()
      await expect(
        page.locator(`main a[href="/courses/${course}"]`).first()
      ).toHaveText(new RegExp(`${name} Starter`))
    })
  }

  test("a Spanish course's page links the Spanish guide", async ({ page }) => {
    await page.goto("/courses/spanish-core-1000", { waitUntil: "networkidle" })

    const guide = page.getByRole("link", {
      name: "how to remember Spanish words",
    })
    await expect(guide).toHaveAttribute(
      "href",
      "/blog/how-to-remember-spanish-words"
    )
  })
})
