import type { Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * Most words have no mnemonic or picture yet. The answer says where each one will go (#240),
 * in the same size and place, so nothing jumps when content arrives.
 */
const study = "/study/spanish-core-1000?mode=learn"
const storyComingSoon = "A memory story for this word is coming soon."
const pictureComingSoon = "Picture coming soon"

async function openMnemonic(page: Page, preview: string): Promise<void> {
  await page.goto(`${study}&preview=${preview}`, { waitUntil: "networkidle" })
  await expect(
    page.getByRole("region", { name: "Mnemonic", exact: true })
  ).toBeVisible()
}

function mnemonic(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole("region", { name: "Mnemonic", exact: true })
}

test.describe("mnemonic placeholders", () => {
  test("A word with no mnemonic says a story and a picture are coming", async ({
    page,
  }) => {
    await openMnemonic(page, "mnemonic-none")
    await expect(mnemonic(page)).toContainText(storyComingSoon)
    await expect(mnemonic(page)).toContainText(pictureComingSoon)
    // The icon is decoration; the words are what a screen reader hears.
    await expect(mnemonic(page).locator("svg:not([aria-hidden])")).toHaveCount(
      0
    )
  })

  test("A story without a picture keeps the story and says the picture is coming", async ({
    page,
  }) => {
    await openMnemonic(page, "mnemonic-no-image")
    await expect(mnemonic(page)).toContainText(pictureComingSoon)
    await expect(mnemonic(page)).toContainText("dan.learns")
    await expect(mnemonic(page)).not.toContainText(storyComingSoon)
  })

  test("A story with a picture shows no placeholder", async ({ page }) => {
    await openMnemonic(page, "mnemonic-image")
    await expect(mnemonic(page)).not.toContainText(pictureComingSoon)
    await expect(mnemonic(page)).not.toContainText(storyComingSoon)
  })

  test("The placeholders take the size of the real mnemonic", async ({
    page,
  }) => {
    const sizes: Record<string, { width: number; height: number }> = {}
    for (const preview of ["mnemonic-image", "mnemonic-none"]) {
      await openMnemonic(page, preview)
      const picture = mnemonic(page).locator("[data-slot=mnemonic-picture]")
      const box = await picture.boundingBox()
      if (box === null) throw new Error(`No picture frame on ${preview}`)
      sizes[preview] = { width: box.width, height: box.height }
    }
    expect(sizes["mnemonic-none"]).toEqual(sizes["mnemonic-image"])
  })
})
