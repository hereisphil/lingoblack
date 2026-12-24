import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

/**
 * The on-screen keyboard (#147): a full keyboard for Russian, Korean and Greek, keys that
 * never take focus from the answer field, and a held desktop key that offers its accents.
 */
const study = "/study/spanish-core-1000?mode=review"

function answerField(page: Page): Locator {
  return page.getByRole("textbox", { name: "Your answer" })
}

function keyboard(page: Page, language: string): Locator {
  return page.getByRole("group", { name: `${language} keyboard` })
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

async function press(keys: Locator, ...names: string[]): Promise<void> {
  for (const name of names) {
    await keys.getByRole("button", { name, exact: true }).click()
  }
}

test.describe("on-screen keyboard", () => {
  test("Russian is typed on its own keyboard, without the field losing focus", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const keys = keyboard(page, "Russian")
    await expect(keys).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Russian keyboard" })
    ).toHaveAttribute("aria-expanded", "true")
    // One keyboard at a time: a phone keeps its own away while these keys show.
    await expect(answerField(page)).toHaveAttribute("inputmode", "none")
    // Each key is named by its letter, read in Russian.
    await expect(
      keys.getByRole("button", { name: "к" }).locator("span")
    ).toHaveAttribute("lang", "ru")

    const blurs = await countBlurs(answerField(page))
    await press(keys, "к", "о", "ш", "к", "а")
    await expect(answerField(page)).toHaveValue("кошка")
    await expect(answerField(page)).toBeFocused()
    expect(await blurs()).toBe(0)

    await press(keys, "Delete")
    await expect(answerField(page)).toHaveValue("кошк")
    await press(keys, "а")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(
      "Correct!"
    )
  })

  test("Shift gives one capital, then lets go", async ({ page }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const keys = keyboard(page, "Russian")
    await press(keys, "Shift")
    await expect(keys.getByRole("button", { name: "Shift" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    await press(keys, "К", "о")
    await expect(answerField(page)).toHaveValue("Ко")
    await expect(keys.getByRole("button", { name: "Shift" })).toHaveAttribute(
      "aria-pressed",
      "false"
    )
  })

  test("a key goes in at the caret, not at the end", async ({ page }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    await answerField(page).fill("кшка")
    await answerField(page).evaluate((input: HTMLInputElement) => {
      input.setSelectionRange(1, 1)
    })
    await press(keyboard(page, "Russian"), "о")
    await expect(answerField(page)).toHaveValue("кошка")
    expect(
      await answerField(page).evaluate(
        (input: HTMLInputElement) => input.selectionStart
      )
    ).toBe(2)
  })

  test("hidden, the phone's own keyboard comes back", async ({ page }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    await page.getByRole("button", { name: "Russian keyboard" }).click()
    await expect(keyboard(page, "Russian")).toHaveCount(0)
    await expect(answerField(page)).not.toHaveAttribute("inputmode", "none")
    await expect(answerField(page)).toBeFocused()
  })

  test("the toggle sits above the field, and closing the keyboard puts focus in the field", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const toggle = page.getByRole("button", { name: "Russian keyboard" })
    // Under the field, iOS Safari's address pill covered it while the phone's keyboard was up.
    const toggleBox = await toggle.boundingBox()
    const fieldBox = await answerField(page).boundingBox()
    if (toggleBox === null || fieldBox === null) throw new Error("Not laid out")
    expect(toggleBox.y + toggleBox.height).toBeLessThanOrEqual(fieldBox.y)

    // A phone's Done key leaves the field. iOS shows its keyboard only for a focus made in a tap.
    await answerField(page).blur()
    await toggle.click()
    await expect(keyboard(page, "Russian")).toHaveCount(0)
    await expect(answerField(page)).toBeFocused()
  })

  test("the keyboard eases shut and open, and jumps for reduced motion", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const toggle = page.getByRole("button", { name: "Russian keyboard" })
    // Shut, it stays on the page for the way back, so find it by its label, not its role.
    const keys = page.locator('[aria-label="Russian keyboard"]')
    const shell = keys.locator("xpath=../..")
    await expect(shell).toHaveCSS("transition-duration", "0.2s")

    /** Toggles, and resolves once the shell's height has eased: a jump ends no transition. */
    async function eased(): Promise<void> {
      const ended = shell.evaluate(
        (element) =>
          new Promise<void>((resolve) => {
            element.addEventListener("transitionend", (event) => {
              if (event.propertyName === "grid-template-rows") resolve()
            })
          })
      )
      await toggle.click()
      await ended
    }

    await eased()
    await expect(keys).toBeHidden()
    await expect(shell).toHaveJSProperty("offsetHeight", 0)
    // Hidden keys take no focus: Tab goes from the field straight to Submit.
    await page.keyboard.press("Tab")
    await page.keyboard.press("Tab")
    await expect(keys.locator(":focus")).toHaveCount(0)

    await eased()
    await expect(keys).toBeVisible()

    await page.emulateMedia({ reducedMotion: "reduce" })
    await expect(shell).toHaveCSS("transition-property", "none")
    await toggle.click()
    await expect(keys).toBeHidden()
  })

  test("Korean jamo join into syllables, and Delete takes back one jamo", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-korean`, {
      waitUntil: "networkidle",
    })
    const keys = keyboard(page, "Korean")
    await press(keys, "ㄱ", "ㅗ", "ㅇ", "ㅑ", "ㅇ", "ㅇ", "ㅣ")
    await expect(answerField(page)).toHaveValue("고양이")
    await press(keys, "Delete")
    await expect(answerField(page)).toHaveValue("고양ㅇ")
    await press(keys, "ㅣ")
    await page.keyboard.press("Enter")
    await expect(page.getByRole("region", { name: "Answer" })).toContainText(
      "Correct!"
    )
  })

  test("Greek has its accented vowels", async ({ page }) => {
    await page.goto(`${study}&preview=production-greek`, {
      waitUntil: "networkidle",
    })
    await press(keyboard(page, "Greek"), "γ", "ά", "τ", "α")
    await expect(answerField(page)).toHaveValue("γάτα")
  })

  test("a Latin language keeps its accent bar, with no full keyboard", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    await expect(
      page.getByRole("group", { name: "Accented letters" })
    ).toBeVisible()
    await expect(page.getByRole("button", { name: /keyboard$/ })).toHaveCount(0)
    await expect(answerField(page)).not.toHaveAttribute("inputmode", "none")
  })
})

test.describe("a held key (desktop)", () => {
  test("offers its accents: a number picks one, in place of the key", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    await answerField(page).focus()
    await page.keyboard.type("canci")
    // Held down, the key repeats: the repeat opens its accents instead of typing again.
    await page.keyboard.down("o")
    await page.keyboard.down("o")
    await page.keyboard.up("o")
    await expect(answerField(page)).toHaveValue("cancio")
    await expect(page.getByRole("status").filter({ hasText: "ó" })).toHaveText(
      "ó. Press a number to choose. Esc closes."
    )

    await page.keyboard.press("1")
    await expect(answerField(page)).toHaveValue("canció")
    await page.keyboard.type("n")
    await expect(answerField(page)).toHaveValue("canción")
  })

  test("Esc closes the accents and keeps the session", async ({ page }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    await answerField(page).focus()
    await page.keyboard.down("n")
    await page.keyboard.down("n")
    await page.keyboard.up("n")
    const pick = page.getByRole("button", { name: "ñ" }).last()
    await expect(pick).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByText("Press a number to choose.")).toHaveCount(0)
    await expect(answerField(page)).toHaveValue("n")
    await expect(answerField(page)).toBeFocused()
  })

  test("a click on an accent picks it too", async ({ page }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    await answerField(page).focus()
    await page.keyboard.type("cas")
    await page.keyboard.down("a")
    await page.keyboard.down("a")
    await page.keyboard.up("a")
    await page
      .getByText("Press a number to choose.")
      .locator("..")
      .getByRole("button", { name: "á" })
      .click()
    await expect(answerField(page)).toHaveValue("casá")
    await expect(answerField(page)).toBeFocused()
  })
})

/** A stand-in visual viewport: a phone's keyboard ends it early. `openKeyboard` on the window opens one. */
async function standInViewport(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const viewport = new EventTarget()
    const state = { keyboard: 0 }
    Object.defineProperties(viewport, {
      height: {
        get: () => document.documentElement.clientHeight - state.keyboard,
      },
      offsetTop: { value: 0 },
      scale: { value: 1 },
    })
    Object.defineProperty(window, "visualViewport", { value: viewport })
    Object.defineProperty(window, "openKeyboard", {
      value: (height: number) => {
        state.keyboard = height
        viewport.dispatchEvent(new Event("resize"))
      },
    })
  })
}

test.describe("on a phone with its keyboard up", () => {
  test("the field and accent bar come into sight above the keyboard", async ({
    page,
  }) => {
    await standInViewport(page)
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    await answerField(page).click()
    // As a tap on a field low on the page brings up a 300 px keyboard over it. A phone
    // moves its view past the page's end, above its keyboard: padding stands in for that.
    const keyboardTop = await page.evaluate(() => {
      document.body.style.paddingBlockEnd = "300px"
      window.scrollTo(0, 0)
      ;(
        window as unknown as { openKeyboard: (px: number) => void }
      ).openKeyboard(300)
      return document.documentElement.clientHeight - 300
    })
    const bar = page.getByRole("group", { name: "Accented letters" })
    await expect
      .poll(async () => {
        const box = await bar.boundingBox()
        return box === null ? Infinity : box.y + box.height
      })
      .toBeLessThanOrEqual(keyboardTop)
    const field = await answerField(page).boundingBox()
    expect(field?.y).toBeGreaterThanOrEqual(0)

    await bar.getByRole("button", { name: "n with tilde" }).click()
    await expect(answerField(page)).toHaveValue("ñ")
    await expect(answerField(page)).toBeFocused()
  })

  test("a page with nothing left to scroll moves its view to the field instead", async ({
    page,
  }) => {
    await standInViewport(page)
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    // The keyboard button's focus comes from code, so the browser doesn't move the view for it.
    await page.getByRole("button", { name: "Russian keyboard" }).click()
    await expect(answerField(page)).toBeFocused()
    await answerField(page).evaluate((input) => {
      input.scrollIntoView = () => {
        input.dataset.broughtIntoView = "true"
      }
      // Most of the screen, so the field is under it at any size.
      ;(
        window as unknown as { openKeyboard: (px: number) => void }
      ).openKeyboard(document.documentElement.clientHeight - 100)
    })
    await expect(answerField(page)).toHaveAttribute(
      "data-brought-into-view",
      "true"
    )
  })
})

test.describe("on the narrowest phone", () => {
  test.use({ viewport: { width: 320, height: 640 } })

  // WCAG 2.2 target size: each key at least 24 px, and no scroll sideways. A desktop's
  // scrollbar takes 15 px a phone doesn't, so only the phone run checks the width.
  for (const [preview, language] of [
    ["production-russian", "Russian"],
    ["production-korean", "Korean"],
    ["production-greek", "Greek"],
  ] as const) {
    test(`every ${language} key is at least 24 px wide`, async ({
      page,
      isMobile,
    }) => {
      await page.goto(`${study}&preview=${preview}`, {
        waitUntil: "networkidle",
      })
      const keys = keyboard(page, language).getByRole("button")
      // Network idle can come before the session renders: evaluateAll doesn't wait.
      await expect(keys.first()).toBeVisible()
      const widths = await keys.evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().width)
      )
      expect(widths.length).toBeGreaterThan(20)
      if (isMobile) expect(Math.min(...widths)).toBeGreaterThanOrEqual(24)
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})

test.describe("on a touch screen", () => {
  // A phone's taps come as touches; the desktop project has none.
  test.skip(({ isMobile }) => !isMobile, "touch only")

  /** Thumbs rolling over two keys: the second lands before the first lifts. */
  async function rollOver(
    page: Page,
    first: Locator,
    second: Locator
  ): Promise<void> {
    type Point = { x: number; y: number; id: number }
    const at = async (key: Locator, id: number): Promise<Point> => {
      // Raw touches land where they're sent, so the key must be on screen.
      await key.scrollIntoViewIfNeeded()
      const box = await key.boundingBox()
      if (box === null) throw new Error("key not on screen")
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
    }
    const one = await at(first, 0)
    const two = await at(second, 1)
    const cdp = await page.context().newCDPSession(page)
    const touch = async (type: string, touchPoints: Point[]): Promise<void> => {
      await cdp.send("Input.dispatchTouchEvent", { type, touchPoints })
    }
    await touch("touchStart", [one])
    await touch("touchStart", [one, two])
    // A touchEnd names the finger that lifts: the first, then the second.
    await touch("touchEnd", [one])
    await touch("touchEnd", [two])
  }

  test("a tap types its key once, and the field keeps focus", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const keys = keyboard(page, "Russian")
    await keys.getByRole("button", { name: "к", exact: true }).tap()
    await keys.getByRole("button", { name: "о", exact: true }).tap()
    await expect(answerField(page)).toHaveValue("ко")
    await expect(answerField(page)).toBeFocused()
  })

  // iOS merges overlapping touches into one click between them: н, for к and о.
  test("a key pressed before the last one lifts still types", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production-russian`, {
      waitUntil: "networkidle",
    })
    const keys = keyboard(page, "Russian")
    await rollOver(
      page,
      keys.getByRole("button", { name: "к", exact: true }),
      keys.getByRole("button", { name: "о", exact: true })
    )
    await expect(answerField(page)).toHaveValue("ко")
  })

  test("the accent bar types once per tap too, and opens no keyboard by itself", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=production`, { waitUntil: "networkidle" })
    const bar = page.getByRole("group", { name: "Accented letters" })
    await bar.getByRole("button", { name: "n with tilde" }).tap()
    await expect(answerField(page)).toHaveValue("ñ")
    await expect(answerField(page)).not.toBeFocused()

    // Once the learner taps the field, a key leaves focus there and the keyboard up.
    await answerField(page).tap()
    await bar.getByRole("button", { name: "a with acute accent" }).tap()
    await expect(answerField(page)).toHaveValue("ñá")
    await expect(answerField(page)).toBeFocused()
  })

  // Focused from code, a phone's keyboard covers the field; from a tap, it doesn't.
  test("a typing card waits for a tap before the keyboard comes up", async ({
    page,
  }) => {
    await page.goto(`${study}&preview=missed-word`, {
      waitUntil: "networkidle",
    })
    const card = page.getByRole("region", { name: "Review" })
    await expect(card).toContainText("casa")
    await expect(answerField(page)).not.toBeFocused()

    // The next card, from a tap: its word takes focus, for a screen reader.
    await page.getByRole("button", { name: "Reveal answer" }).tap()
    await page.getByRole("button", { name: /No, I didn't/ }).tap()
    await expect(answerField(page)).toBeVisible()
    await expect(card).toBeFocused()

    await answerField(page).tap()
    await expect(answerField(page)).toBeFocused()
  })
})
