import type { Page } from "@playwright/test"
import { expect, test } from "./api"

// A link to a section of the home page goes there on every click, not only the first.

/** The header's link: in the bar on a wide screen, in the menu on a phone. */
async function clickHeaderLink(page: Page, name: string): Promise<void> {
  const menu = page.getByRole("button", { name: "Navigation menu" })
  if (await menu.isVisible()) {
    await expect(menu).toHaveAttribute("aria-expanded", "false")
    await menu.click()
    await expect(menu).toHaveAttribute("aria-expanded", "true")
  }
  await page
    .getByRole("link", { name, exact: true })
    .filter({ visible: true })
    .first()
    .click()
}

async function scrollAway(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
}

/** The section's top is near the top of the screen, below the header. */
async function expectAtSection(page: Page, id: string): Promise<void> {
  await expect
    .poll(() =>
      page
        .locator(`#${id}`)
        .evaluate((section) => Math.abs(section.getBoundingClientRect().top))
    )
    .toBeLessThan(300)
}

for (const { name, id } of [
  { name: "Why Mnemonics?", id: "why-mnemonics" },
  { name: "Features", id: "features" },
]) {
  test(`${name} in the header scrolls to its section again`, async ({
    page,
  }) => {
    await page.goto("/")
    await clickHeaderLink(page, name)
    await expect(page).toHaveURL(`/#${id}`)
    await expectAtSection(page, id)

    await scrollAway(page)
    await clickHeaderLink(page, name)
    await expectAtSection(page, id)
    await expect(page).toHaveURL(`/#${id}`)
  })
}

test("the hero's link scrolls to its section again", async ({ page }) => {
  await page.goto("/")
  const link = page.getByRole("link", { name: "See how it works" })
  await link.click()
  await expectAtSection(page, "why-mnemonics")

  await scrollAway(page)
  await link.click()
  await expectAtSection(page, "why-mnemonics")
})
