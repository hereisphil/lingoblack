import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"
import {
  ANSWERS,
  course,
  firstWords,
  pictureTheFirstWord,
  turnOnFirstWords,
} from "./first-words"
import { keepPracticeOrder, meetWords } from "./study"

/**
 * The first words (#386): a visitor studies a course's first round with no account, and the summary
 * asks for one. One switch keeps it off until sign-up opens.
 */
const signUpReturn = "/study/spanish-core-1000?mode=learn"

function startLearning(page: Page): Locator {
  return page
    .locator("main")
    .getByRole("link", { name: "Start learning", exact: true })
}

function saveYourWords(page: Page): Locator {
  return page.getByRole("region", { name: "Save your words" })
}

/** Where a link to sign-up returns the new learner. */
async function returnPathOf(link: Locator): Promise<string | null> {
  const href = (await link.getAttribute("href")) ?? ""
  return new URL(href, "http://site.invalid").searchParams.get("redirect")
}

/** Practices every word: Reveal answer, then the dock's "Yes, I knew it". */
async function practiceWords(page: Page): Promise<void> {
  for (let word = 0; word < ANSWERS.length; word += 1) {
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await page.getByRole("button", { name: /^Yes, I knew it/ }).click()
  }
}

test.describe("with the switch off", () => {
  test.use({ api: { signedOut: true } })

  test("a visitor's Start learning still opens sign-up, and says so", async ({
    page,
  }) => {
    await page.goto(course, { waitUntil: "networkidle" })

    await expect(page.getByText("First, you'll make an account.")).toBeVisible()
    await expect(startLearning(page)).toHaveAttribute("href", /^\/signup\?/)
    expect(await returnPathOf(startLearning(page))).toBe(signUpReturn)
  })

  test("the first words' address is no page at all", async ({ page }) => {
    await page.goto(firstWords, { waitUntil: "networkidle" })

    await expect(
      page.getByRole("heading", { name: "Page not found" })
    ).toBeVisible()
    await expect(page.locator("#session-mode")).toHaveCount(0)
  })
})

test.describe("with the switch on, a visitor", () => {
  test.use({ api: { signedOut: true } })

  test.beforeEach(async ({ page }) => {
    await turnOnFirstWords(page)
  })

  test("starts from the course page and finishes the round with no account", async ({
    page,
    sentReviews,
  }) => {
    await keepPracticeOrder(page)
    await page.goto(course, { waitUntil: "networkidle" })
    // No account comes first any more.
    await expect(page.getByText("First, you'll make an account.")).toHaveCount(
      0
    )
    await startLearning(page).click()
    await expect(page).toHaveURL(/\/first-words\/spanish-core-1000$/)

    // The real learn session: five words met with their stories, then practiced.
    await expect(
      page.getByRole("region", { name: "New word 1 of 5" })
    ).toContainText("gato")
    await expect(
      page.getByRole("region", { name: "Mnemonic", exact: true })
    ).toContainText("Gala\u2011cat")
    await meetWords(page)
    await practiceWords(page)

    await expect(page.getByRole("region", { name: "All done!" })).toBeFocused()
    await expect(
      page.getByRole("list", { name: "Session results" })
    ).toContainText("5words studied")
    const create = saveYourWords(page).getByRole("link", {
      name: "Create an account",
    })
    await expect(create).toBeVisible()
    expect(await returnPathOf(create)).toBe(signUpReturn)

    // Nothing was sent: there is no account to save an answer to.
    expect(sentReviews).toEqual([])

    await create.click()
    await expect(page).toHaveURL(/\/signup\?/)
  })

  test("sees nothing that needs an account, in the session or on its summary", async ({
    page,
  }) => {
    await keepPracticeOrder(page)
    await page.goto(firstWords, { waitUntil: "networkidle" })
    const header = page.getByRole("banner")

    await expect(header.getByRole("button", { name: "Feedback" })).toHaveCount(
      0
    )
    // The same ask as the summary's, quietly.
    const quiet = header.getByRole("link", { name: "Create an account" })
    await expect(quiet).toBeVisible()
    expect(await returnPathOf(quiet)).toBe(signUpReturn)
    // No votes: the public catalog sends a story without them.
    await expect(
      page.getByRole("region", { name: "Mnemonic", exact: true })
    ).not.toContainText("upvote")

    await meetWords(page)
    await practiceWords(page)

    await expect(saveYourWords(page)).toBeVisible()
    await expect(page.getByRole("link", { name: /dashboard/i })).toHaveCount(0)
    await expect(
      page.getByRole("link", { name: "Settings for this course" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Study these words again" })
    ).toHaveCount(0)
    await expect(page.getByText(/your next review/i)).toHaveCount(0)
    await expect(page.getByText(/trial/i)).toHaveCount(0)

    await page.getByRole("link", { name: "Back to the course" }).click()
    await expect(page).toHaveURL(/\/courses\/spanish-core-1000$/)
  })

  test("leaves by Exit for the course page, with no prompt", async ({
    page,
  }) => {
    let prompts = 0
    page.on("dialog", (dialog) => {
      prompts += 1
      void dialog.dismiss()
    })
    await page.goto(firstWords, { waitUntil: "networkidle" })
    await page.getByRole("button", { name: "Next", exact: true }).click()

    await page.getByRole("banner").getByRole("link", { name: "Exit" }).click()
    await expect(page).toHaveURL(/\/courses\/spanish-core-1000$/)

    // Closing the tab asks nothing either.
    await page.goto(firstWords, { waitUntil: "networkidle" })
    await page.getByRole("button", { name: "Next", exact: true }).click()
    await page.close({ runBeforeUnload: true })
    expect(prompts).toBe(0)
  })

  test("is told when the course isn't there", async ({ page }) => {
    await page.goto("/first-words/no-such-course", { waitUntil: "networkidle" })

    await expect(
      page.getByRole("heading", { name: "We couldn't find that course" })
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Browse courses" })
    ).toHaveAttribute("href", "/courses")
  })

  test("still needs a session for /study/$courseId", async ({ page }) => {
    await page.goto(signUpReturn, { waitUntil: "networkidle" })

    await expect(page).toHaveURL(/\/signin\?/)
  })

  test("is never indexed", async ({ page }) => {
    await page.goto(firstWords, { waitUntil: "networkidle" })

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex"
    )
  })
})

test.describe("with the switch on, on a short phone", () => {
  test.skip(({ isMobile }) => !isMobile, "The phone project's test.")
  // An iPhone SE's screen. A phone with the browser's bars showing has little more: a Redmi Note 14 gave 406 by 701.
  test.use({ api: { signedOut: true }, viewport: { width: 375, height: 667 } })

  test("the summary's Create an account is on the first screen", async ({
    page,
  }) => {
    await turnOnFirstWords(page)
    await pictureTheFirstWord(page)
    await keepPracticeOrder(page)
    await page.goto(firstWords, { waitUntil: "networkidle" })
    await meetWords(page)
    await practiceWords(page)

    await expect(page.getByRole("region", { name: "All done!" })).toBeFocused()
    // The tallest summary: the one that opens with a word's picture.
    await expect(
      page.getByRole("region", { name: "All done!" }).getByRole("img")
    ).toBeVisible()
    await expect(
      saveYourWords(page).getByRole("link", { name: "Create an account" })
    ).toBeInViewport({ ratio: 1 })
  })
})

test.describe("with the switch on, by keyboard alone", () => {
  test.skip(({ isMobile }) => isMobile, "A phone has no keyboard to walk.")
  test.use({ api: { signedOut: true } })

  test("a visitor finishes the round and reaches sign-up", async ({ page }) => {
    await turnOnFirstWords(page)
    await keepPracticeOrder(page)
    await page.goto(course, { waitUntil: "networkidle" })

    // Tab to Start learning, wherever the page puts it.
    for (let tabs = 0; tabs < 40; tabs += 1) {
      await page.keyboard.press("Tab")
      const name = await page.evaluate(
        () => document.activeElement?.textContent ?? ""
      )
      if (name.trim() === "Start learning") break
    }
    await expect(startLearning(page)).toBeFocused()
    await page.keyboard.press("Enter")

    // Enter moves on from each word met.
    for (let word = 1; word <= ANSWERS.length; word += 1) {
      await expect(
        page.getByRole("region", { name: `New word ${String(word)} of 5` })
      ).toBeVisible()
      await page.keyboard.press("Enter")
    }
    // Each practice card's answer field has focus: type, check, then take the dock's main choice.
    for (const answer of ANSWERS) {
      await expect(
        page.getByRole("textbox", { name: "Your answer" })
      ).toBeFocused()
      await page.keyboard.type(answer)
      await page.keyboard.press("Enter")
      await expect(page.getByRole("region", { name: "Answer" })).toContainText(
        "Correct!"
      )
      await page.keyboard.press("Enter")
    }

    await expect(page.getByRole("region", { name: "All done!" })).toBeFocused()
    await expect(
      page.getByRole("list", { name: "Session results" })
    ).toContainText("100%remembered the first time")
    // The main action is the next stop, and Enter takes it from anywhere.
    await page.keyboard.press("Tab")
    await expect(
      saveYourWords(page).getByRole("link", { name: "Create an account" })
    ).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/signup\?/)
  })
})

test.describe("with the switch on, a learner", () => {
  test("keeps their own buttons, and the first words send them to the course page", async ({
    page,
  }) => {
    await turnOnFirstWords(page)
    await page.goto("/courses/japanese-kana", { waitUntil: "networkidle" })
    const main = page.locator("main")
    // A learner's Start learning adds the course and studies it: a button, never the visitor's link.
    await expect(
      main.getByRole("button", { name: "Start learning", exact: true })
    ).toBeVisible()
    await expect(main.locator('a[href^="/first-words/"]')).toHaveCount(0)

    await page.goto(firstWords, { waitUntil: "networkidle" })
    await expect(page).toHaveURL(/\/courses\/spanish-core-1000$/)
  })
})
