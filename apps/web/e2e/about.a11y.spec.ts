import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { expect, test } from "./api"

/** /about with "At a glance" (#214): with its courses and without them, in both themes. */
async function expectNoViolations(page: Page): Promise<void> {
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

for (const theme of ["light", "dark"] as const) {
  test.describe(`/about axe (WCAG 2.2 AA), ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((nextTheme) => {
        window.localStorage.setItem("theme", nextTheme)
      }, theme)
    })

    test.describe("with the catalog", () => {
      test.use({ api: { signedOut: true } })

      test("has no violations", async ({ page }) => {
        await page.goto("/about", { waitUntil: "networkidle" })
        const table = page.getByRole("table", { name: "At a glance" })
        await expect(table.getByRole("listitem").first()).toBeVisible()
        await expectNoViolations(page)
      })
    })

    test.describe("when the catalog can't load", () => {
      test.use({ api: { signedOut: true, catalogFail: true } })

      test("has no violations", async ({ page }) => {
        await page.goto("/about")
        // Three retries pass first, about 7 s.
        await expect(
          page.getByRole("button", { name: "Try again" })
        ).toBeVisible({ timeout: 20_000 })
        await expectNoViolations(page)
      })
    })
  })
}
