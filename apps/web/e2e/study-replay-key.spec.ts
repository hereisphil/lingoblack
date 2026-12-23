import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import { openPractice } from "./study"

/**
 * R plays the card's word again (#313), and Alt+R does from the answer field, where R is a letter.
 * With Sound off the key plays nothing and says why. Paused, it does nothing at all.
 */
const study = "/study/spanish-core-1000?mode=learn"

declare global {
  interface Window {
    replayed: string[]
  }
}

/** Swaps the browser's speech for a recorder before the app loads. */
async function recordSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.replayed = []
    Object.defineProperty(window, "speechSynthesis", {
      value: Object.assign(new EventTarget(), {
        getVoices: () => [{ lang: "es-ES" }],
        speak(utterance: SpeechSynthesisUtterance) {
          window.replayed.push(utterance.text)
          utterance.dispatchEvent(new Event("start"))
        },
        cancel() {},
      }),
    })
  })
}

const heard = (page: Page): Promise<string[]> =>
  page.evaluate(() => window.replayed)
const speaker = (page: Page): Locator =>
  page.getByRole("button", { name: "Play pronunciation" })
const answerField = (page: Page): Locator =>
  page.getByRole("textbox", { name: "Your answer" })

/** The button ignores presses while its spinner shows, at least a second. */
async function ready(button: Locator): Promise<void> {
  await expect(button).toHaveAttribute("aria-busy", "false")
}

/** A practice card for gato, its word played once on its own. Returns how many words have played. */
async function openGato(page: Page): Promise<number> {
  await recordSpeech(page)
  await openPractice(page, study)
  await expect(answerField(page)).toBeFocused()
  await expect.poll(async () => (await heard(page)).at(-1)).toBe("gato")
  return (await heard(page)).length
}

test.describe("the key that plays the word again", () => {
  test.skip(
    ({ isMobile }) => isMobile,
    "Keys are for a keyboard: runs in the desktop project."
  )

  test("R plays the word being met, and the button says so", async ({
    page,
  }) => {
    await recordSpeech(page)
    await page.goto(study, { waitUntil: "networkidle" })
    await expect(
      page.getByRole("region", { name: "New word 1 of 5" })
    ).toContainText("gato")
    await expect(speaker(page)).toHaveAttribute("aria-keyshortcuts", "R Alt+R")
    expect(await heard(page)).toEqual([])

    await page.keyboard.press("r")
    await expect.poll(() => heard(page)).toEqual(["gato"])
    // Caps Lock sends a capital, and the key is still R.
    await ready(speaker(page))
    await page.keyboard.press("R")
    await expect.poll(() => heard(page)).toEqual(["gato", "gato"])
  })

  test("In the answer field R is a letter, and Alt+R plays without typing", async ({
    page,
  }) => {
    const played = await openGato(page)

    await page.keyboard.press("r")
    await expect(answerField(page)).toHaveValue("r")
    expect(await heard(page)).toHaveLength(played)

    await page.keyboard.press("Alt+KeyR")
    await expect.poll(() => heard(page)).toHaveLength(played + 1)
    expect((await heard(page)).at(-1)).toBe("gato")
    await expect(answerField(page)).toHaveValue("r")
    await expect(answerField(page)).toBeFocused()
  })

  test("R plays a turned-over card's word", async ({ page }) => {
    const played = await openGato(page)
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await expect(page.getByRole("region", { name: "Answer" })).toBeVisible()
    expect(await heard(page)).toHaveLength(played)

    await page.keyboard.press("r")
    await expect.poll(() => heard(page)).toHaveLength(played + 1)
    await ready(speaker(page))
    await page.keyboard.press("Alt+KeyR")
    await expect.poll(() => heard(page)).toHaveLength(played + 2)
    expect((await heard(page)).slice(-2)).toEqual(["gato", "gato"])
  })

  test("R plays a listening card's word, and doesn't turn it over", async ({
    page,
  }) => {
    await recordSpeech(page)
    await page.goto(`${study}&preview=listening`, { waitUntil: "networkidle" })
    const listen = page.getByRole("button", { name: "Play the word" })
    await expect(listen).toHaveAttribute("aria-keyshortcuts", "R Alt+R")

    await page.keyboard.press("r")
    await expect.poll(() => heard(page)).toEqual(["casa"])
    await expect(
      page.getByRole("button", { name: "Show answer" })
    ).toBeVisible()
  })

  test("With Sound off the key plays nothing and says why, once", async ({
    page,
  }) => {
    const played = await openGato(page)
    const sound = page.getByRole("button", { name: "Sound" })
    const notice = page.getByRole("status").filter({ hasText: "Sound is off" })
    await sound.click()
    await expect(sound).toHaveAttribute("aria-pressed", "false")
    await expect(notice).toHaveCount(0)

    // From the answer field: nothing plays, nothing is typed, and focus stays.
    await answerField(page).focus()
    await page.keyboard.press("Alt+KeyR")
    await expect(notice).toHaveText(
      "Sound is off. Turn on Sound to play words with Alt+R."
    )
    await expect(answerField(page)).toHaveValue("")
    await expect(answerField(page)).toBeFocused()

    // Again, off the field: still one notice, and still quiet.
    await page.keyboard.press("Tab")
    await page.keyboard.press("r")
    await page.keyboard.press("Alt+KeyR")
    await expect(page.getByText("Sound is off.")).toHaveCount(1)
    expect(await heard(page)).toHaveLength(played)
    await expect(sound).toHaveAttribute("aria-pressed", "false")

    // A press on the speaker still plays (#269).
    await speaker(page).click()
    await expect.poll(() => heard(page)).toHaveLength(played + 1)

    // Sound back on: the notice goes, and the key plays.
    await sound.click()
    await expect(notice).toHaveCount(0)
    await expect.poll(() => heard(page)).toHaveLength(played + 2)
    await ready(speaker(page))
    await page.keyboard.press("r")
    await expect.poll(() => heard(page)).toHaveLength(played + 3)
  })

  test("The Sound off notice doesn't follow to the next card", async ({
    page,
  }) => {
    await openGato(page)
    await page.getByRole("button", { name: "Sound" }).click()
    await page.keyboard.press("Alt+KeyR")
    await expect(page.getByText("Sound is off.")).toBeVisible()

    // Turned over, the answer field is gone, and the notice names the key that works now.
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await expect(page.getByText("Sound is off.")).toHaveText(
      "Sound is off. Turn on Sound to play words with R."
    )
    await page.keyboard.press("3")
    await expect(
      page.getByRole("button", { name: "Reveal answer" })
    ).toBeVisible()
    await expect(page.getByText("Sound is off.")).toHaveCount(0)
  })

  test("Off a typing card, the Sound off notice names R", async ({ page }) => {
    await recordSpeech(page)
    const notice = page.getByText("Sound is off.")
    const sound = page.getByRole("button", { name: "Sound" })
    // A word being met.
    await page.goto(study, { waitUntil: "networkidle" })
    await sound.click()
    await page.keyboard.press("r")
    await expect(notice).toHaveText(
      "Sound is off. Turn on Sound to play words with R."
    )
    // A choice card (#137): it shows the word, but has no field to type R in.
    await page.goto(`${study}&preview=choice`, { waitUntil: "networkidle" })
    await sound.click()
    await page.keyboard.press("r")
    await expect(notice).toHaveText(
      "Sound is off. Turn on Sound to play words with R."
    )
    // A listening card.
    await page.goto(`${study}&preview=listening`, { waitUntil: "networkidle" })
    await sound.click()
    await page.keyboard.press("Alt+KeyR")
    await expect(notice).toHaveText(
      "Sound is off. Turn on Sound to play words with R."
    )
    expect(await heard(page)).toEqual([])
  })

  test("Paused, neither key plays, and R plays again after Resume", async ({
    page,
  }) => {
    const played = await openGato(page)
    await page.getByRole("button", { name: "Pause", exact: true }).click()
    const paused = page.getByRole("region", { name: "Paused" })
    await expect(paused).toBeVisible()

    await page.keyboard.press("r")
    await page.keyboard.press("Alt+KeyR")
    await expect(paused).toBeVisible()
    expect(await heard(page)).toHaveLength(played)

    await paused.getByRole("button", { name: "Resume", exact: true }).click()
    await expect(paused).toHaveCount(0)
    await page.keyboard.press("Alt+KeyR")
    await expect.poll(() => heard(page)).toHaveLength(played + 1)
  })

  test("Paused with Sound off, the key doesn't even say why", async ({
    page,
  }) => {
    const played = await openGato(page)
    await page.getByRole("button", { name: "Sound" }).click()
    await page.getByRole("button", { name: "Pause", exact: true }).click()
    const paused = page.getByRole("region", { name: "Paused" })
    await expect(paused).toBeVisible()

    await page.keyboard.press("r")
    await page.keyboard.press("Alt+KeyR")
    await paused.getByRole("button", { name: "Resume", exact: true }).click()
    await expect(paused).toHaveCount(0)
    await expect(page.getByText("Sound is off.")).toHaveCount(0)
    expect(await heard(page)).toHaveLength(played)
  })

  test("A card that asks for the word has no key to give it away", async ({
    page,
  }) => {
    await recordSpeech(page)
    await page.goto(
      "/study/spanish-core-1000?mode=review&preview=production-russian",
      { waitUntil: "networkidle" }
    )
    await expect(answerField(page)).toBeVisible()
    await expect(speaker(page)).toHaveCount(0)

    await page.keyboard.press("Alt+KeyR")
    await page.getByRole("region", { name: "Review" }).click()
    await page.keyboard.press("r")
    expect(await heard(page)).toEqual([])
  })
})
