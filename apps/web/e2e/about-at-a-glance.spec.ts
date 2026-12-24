import type { Page } from "@playwright/test"
import type { CatalogCourse } from "@workspace/schemas/api/catalog"
import { expect, test } from "./api"

/** "At a glance" on /about (#214): one set of facts as a real table, with the courses read from the catalog. */
const rowNames = [
  "What it is",
  "Price",
  "Where it runs",
  "Status",
  "Courses",
  "Method",
  "Not built yet",
  "Course content license",
  "Code license",
  "Who builds it",
  "Ads and tracking",
  "Last checked",
]

function course(
  courseId: string,
  title: string,
  wordCount: number
): CatalogCourse {
  return {
    courseId,
    title,
    learningLanguage: "fr",
    answerLanguage: "en",
    description: "A course.",
    wordCount,
    added: false,
    follows: null,
  }
}

function glance(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole("table", { name: "At a glance" })
}

function fact(page: Page, name: string): ReturnType<Page["getByRole"]> {
  return glance(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name, exact: true }) })
    .getByRole("cell")
}

test.describe("with the catalog", () => {
  test.use({
    api: {
      signedOut: true,
      catalog: [
        course("french-starter", "French Starter", 1234),
        course("one-word", "One Word", 1),
      ],
    },
  })

  test("is a table with every row, in order", async ({ page }) => {
    await page.goto("/about", { waitUntil: "networkidle" })

    await expect(
      page.getByRole("heading", { level: 2, name: "At a glance" })
    ).toBeVisible()
    await expect(glance(page).getByRole("rowheader")).toHaveText(rowNames)
    await expect(fact(page, "Price")).toHaveText("Free.")
    await expect(fact(page, "Not built yet")).toContainText("a mobile app")
    await expect(fact(page, "Last checked").locator("time")).toHaveAttribute(
      "datetime",
      /^\d{4}-\d{2}-\d{2}$/
    )
  })

  test("names each course with the catalog's word count", async ({ page }) => {
    await page.goto("/about", { waitUntil: "networkidle" })

    const courses = fact(page, "Courses")
    await expect(courses.getByRole("listitem")).toHaveText([
      "French Starter (1,234 words)",
      "One Word (1 word)",
    ])
    await expect(courses).toContainText("For English speakers.")
    await expect(
      courses.getByRole("link", { name: "French Starter" })
    ).toHaveAttribute("href", "/courses/french-starter")
  })

  test("has no em dash", async ({ page }) => {
    await page.goto("/about", { waitUntil: "networkidle" })
    await expect(fact(page, "Courses").getByRole("listitem")).toHaveCount(2)

    expect(await glance(page).innerText()).not.toMatch(/[\u2013\u2014]/)
  })

  for (const mode of ["long", "cjk", "rtl"] as const) {
    test(`${mode} text never scrolls sideways`, async ({ page, isMobile }) => {
      // A mobile browser zooms out to fit wide content, which hides overflow.
      test.skip(isMobile, "Runs once, in the desktop project.")

      for (const width of [320, 375, 1440]) {
        await page.setViewportSize({ width, height: 800 })
        await page.goto(`/about?pseudo=${mode}`, { waitUntil: "networkidle" })
        // Pseudo text renames the table, so find it by its tag.
        await expect(page.locator("main table li").first()).toBeVisible()

        const scrollWidth = await page.evaluate(
          () => document.documentElement.scrollWidth
        )
        expect(scrollWidth, `${width} px scrolls sideways`).toBeLessThanOrEqual(
          width
        )
      }
    })
  }
})

test.describe("when the catalog can't load", () => {
  test.use({ api: { signedOut: true, catalogFail: true } })

  test("keeps every other row and offers to try again", async ({ page }) => {
    await page.goto("/about")

    await expect(glance(page).getByRole("rowheader")).toHaveText(rowNames)
    await expect(fact(page, "Price")).toHaveText("Free.")
    const courses = fact(page, "Courses")
    // Three retries pass first, about 7 s.
    await expect(courses.getByRole("alert")).toContainText(
      "We couldn't load the courses.",
      { timeout: 20_000 }
    )
    await expect(
      courses.getByRole("button", { name: "Try again" })
    ).toBeVisible()
    await expect(courses.getByRole("listitem")).toHaveCount(0)
  })
})
