import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * The production card (#247): see the meaning, type the word in Spanish or French, with an accent
 * bar for the letters an English keyboard lacks. Speech is faked, so the test hears what plays.
 */
const study = "/study/spanish-core-1000?mode=review"

type Spoken = { text: string; lang: string }

declare global {
  interface Window {
    spoken: Spoken[]
  }
}

async function recordSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.spoken = []
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak(utterance: SpeechSynthesisUtterance) {
          window.spoken.push({ text: utterance.text, lang: utterance.lang })
          utterance.dispatchEvent(new Event("start"))
        },
        cancel() {},
      },
    })
  })
}

function spoken(page: Page): Promise<Spoken[]> {
  return page.evaluate(() => window.spoken)
}

function answerField(page: Page): Locator {
  return page.getByRole("textbox", { name: "Your answer" })
}

/** Counts the times `locator` loses focus from now on. A blur would close a phone's keyboard. */
async function countBlurs(locator: Locator): Promise<() => Promise<number>> {
  await locator.evaluate((element) => {
    element.dataset.blurs = "0"
    element.addEventListener("blur", () => {
      element.dataset.blurs = String(Number(element.dataset.blurs) + 1)
    })
  })
  return () => locator.evaluate((element) => Number(element.dataset.blurs))
}

test.describe("production card", () => {
  test("shows the meaning and asks for the word, never showing the word first", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    const prompt = page.locator("section", {
      has: page.locator("#session-mode"),
    })

    await expect(prompt).toContainText("How do you say this in Spanish?")
    await expect(prompt.getByText("house", { exact: true })).toHaveAttribute(
      "lang",
      "en"
    )
    // The gender would give the article away, so it waits for the answer (#311).
    await expect(prompt).toContainText("Noun")
    await expect(prompt).not.toContainText("Feminine")
    await expect(prompt).not.toContainText("casa")
    // Only a word another word shares gets a hint.
    await expect(prompt).not.toContainText("Hint:")
    await expect(
      page.getByRole("button", { name: "Play pronunciation" })
    ).toHaveCount(0)
    await expect(answerField(page)).toHaveAttribute("lang", "es")
    await expect(answerField(page)).toHaveAttribute(
      "placeholder",
      "Type in Spanish…"
    )

    await answerField(page).fill("casa")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(
      "Correct!"
    )
    await expect(prompt).toContainText("Noun · Feminine")
    // Revealed, the card shows the word in Spanish, with its speaker.
    await expect(prompt.getByText("casa", { exact: true })).toHaveAttribute(
      "lang",
      "es"
    )
    await expect(
      prompt.getByRole("button", { name: "Play pronunciation" })
    ).toBeVisible()
  })

  test("shows the gender first when another word shares the meaning (#311)", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-gender`, {
      waitUntil: "networkidle",
    })
    // "friend" is l'ami or l'amie: only the gender says which.
    await expect(
      page.locator("section", { has: page.locator("#session-mode") })
    ).toContainText("Noun · Masculine")
  })

  test("plays a noun with its article (#311)", async ({ page, isMobile }) => {
    test.skip(isMobile, "Runs once, in the desktop project.")
    await recordSpeech(page)
    await page.goto(`${study}&preview=production-gender`, {
      waitUntil: "networkidle",
    })
    await answerField(page).fill("l’ami")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(
      "Correct!"
    )
    await expect
      .poll(() => spoken(page))
      .toEqual([{ text: "l'ami", lang: "fr" }])
  })

  test("plays the word on the answer side only, even when a missed word comes back", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Runs once, in the desktop project.")
    await recordSpeech(page)
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })

    // Typing counts as using the page, so sound is allowed from here on.
    await answerField(page).fill("perro")
    expect(await spoken(page)).toEqual([])
    await page.keyboard.press("Enter")
    await expect
      .poll(() => spoken(page))
      .toEqual([{ text: "casa", lang: "es" }])

    // Missed, the word comes straight back, and its front stays quiet.
    await page.getByRole("button", { name: /Continue/ }).click()
    await expect(answerField(page)).toBeFocused()
    await page.waitForTimeout(200)
    expect(await spoken(page)).toHaveLength(1)

    await answerField(page).fill("casa")
    await page.keyboard.press("Enter")
    await expect.poll(async () => (await spoken(page)).length).toBe(2)
  })

  test("the accent bar types at the caret and leaves focus in the field", async ({
    page,
    isMobile,
  }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    const field = answerField(page)
    const bar = page.getByRole("group", { name: "Accented letters" })

    await expect(bar.getByRole("button")).toHaveText([
      "á",
      "é",
      "í",
      "ó",
      "ú",
      "ü",
      "ñ",
      "¿",
      "¡",
    ])
    // Every key is named in the UI language.
    expect(
      await bar
        .getByRole("button")
        .evaluateAll((keys) =>
          keys.map((key) => key.getAttribute("aria-label"))
        )
    ).toEqual([
      "a with acute accent",
      "e with acute accent",
      "i with acute accent",
      "o with acute accent",
      "u with acute accent",
      "u with diaeresis",
      "n with tilde",
      "inverted question mark",
      "inverted exclamation mark",
    ])

    await field.pressSequentially("ma")
    const blurs = await countBlurs(field)
    const tilde = bar.getByRole("button", { name: "n with tilde" })
    // A phone taps, so the OS keyboard must stay up: focus never leaves the field.
    await (isMobile ? tilde.tap() : tilde.click())
    expect(await blurs()).toBe(0)
    await field.pressSequentially("ana")
    await expect(field).toHaveValue("mañana")

    // At the caret, not the end.
    await field.evaluate((input: HTMLInputElement) => {
      input.setSelectionRange(0, 0)
    })
    const question = bar.getByRole("button", { name: "inverted question mark" })
    await (isMobile ? question.tap() : question.click())
    await expect(field).toHaveValue("¿mañana")
    expect(await blurs()).toBe(0)

    // A key reached with Tab types too, then hands focus back to the field.
    await bar.getByRole("button", { name: "inverted exclamation mark" }).focus()
    await page.keyboard.press("Enter")
    await expect(field).toHaveValue("¿¡mañana")
    if (!isMobile) await expect(field).toBeFocused()
  })

  test("French gets its own accent bar", async ({ page }) => {
    await page.goto(`${study}&preview=production-french`, {
      waitUntil: "networkidle",
    })
    await expect(
      page.getByRole("group", { name: "Accented letters" }).getByRole("button")
    ).toHaveText([
      "à",
      "â",
      "ç",
      "é",
      "è",
      "ê",
      "ë",
      "î",
      "ï",
      "ô",
      "ù",
      "û",
      "ü",
      "ÿ",
      "œ",
      "«",
      "»",
    ])
    await expect(answerField(page)).toHaveAttribute("lang", "fr")
  })

  test("a regional course gets its language's bar, and a placeholder that fits", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-portuguese`, {
      waitUntil: "networkidle",
    })
    await expect(
      page.getByRole("group", { name: "Accented letters" }).getByRole("button")
    ).toHaveCount(12)
    await expect(answerField(page)).toHaveAttribute("lang", "pt-BR")
    // The question names the region; on a phone, the field has room for the language alone.
    await expect(
      page.getByText("How do you say this in Brazilian Portuguese?")
    ).toBeVisible()
    await expect(answerField(page)).toHaveAttribute(
      "placeholder",
      "Type in Portuguese…"
    )
  })

  test("oeuf for œuf counts as the word, with the œ shown (#288)", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-ligature`, {
      waitUntil: "networkidle",
    })
    await answerField(page).fill("oeuf")
    await page.keyboard.press("Enter")
    const answer = page.getByRole("region", { name: "Answer" })
    await expect(answer).toContainText("Almost! Check the accents.")
    await expect(answer).not.toContainText("Not quite")
    await expect(
      page
        .locator("section", { has: page.locator("#session-mode") })
        .getByText("œuf", { exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: /Yes, just the accents/ })
    ).toBeVisible()
  })

  test("œ from the accent bar is a plain correct answer", async ({ page }) => {
    await page.goto(`${study}&preview=production-ligature`, {
      waitUntil: "networkidle",
    })
    await page
      .getByRole("group", { name: "Accented letters" })
      .getByRole("button", { name: "o e ligature" })
      .click()
    // A phone waits for a tap before its keyboard comes up.
    await answerField(page).click()
    await page.keyboard.type("uf")
    await expect(answerField(page)).toHaveValue("œuf")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(
      "Correct!"
    )
  })

  test("a card asked its meaning has no accent bar", async ({ page }) => {
    await page.goto(`${study}&preview=typo`, { waitUntil: "networkidle" })
    await expect(page.getByRole("region", { name: "Answer" })).toBeVisible()
    await page.goto(
      `/study/spanish-core-1000?mode=learn&preview=practice-first`,
      {
        waitUntil: "networkidle",
      }
    )
    await expect(answerField(page)).toBeVisible()
    await expect(
      page.getByRole("group", { name: "Accented letters" })
    ).toHaveCount(0)
  })

  test("estar on ser's card is near, never wrong", async ({ page }) => {
    await page.goto(`${study}&preview=production-hint`, {
      waitUntil: "networkidle",
    })
    // ser and estar both mean "to be": the example's translation tells them apart.
    await expect(page.getByText("Hint:")).toBeVisible()
    await expect(page.getByText("I'm from Mexico.")).toHaveAttribute(
      "lang",
      "en"
    )

    await answerField(page).fill("estar")
    await page.keyboard.press("Enter")
    const answer = page.getByRole("region", { name: "Answer" })
    await expect(answer).toContainText(
      "That works too! This card asks for another word."
    )
    await expect(answer).not.toContainText("Not quite")
    await expect(answer.getByText("estar", { exact: true })).toHaveAttribute(
      "lang",
      "es"
    )
    await expect(
      page
        .locator("section", { has: page.locator("#session-mode") })
        .getByText("ser", { exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: /Yes, I knew this one too/ })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: /No, not this word/ })
    ).toBeVisible()
  })
})
