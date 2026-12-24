import type { Page } from "@playwright/test"
import { expect, test, type ApiStub } from "./api"
import { ANSWERS, firstWords, turnOnFirstWords } from "./first-words"
import { keepPracticeOrder, meetWords } from "./study"

/**
 * A visitor's first answers (#387): they wait in the browser, and a new account saves them once, in one
 * request, before its first session opens. An existing account never gets them.
 */
const STORAGE_KEY = "lingoblack.first-answers"
const COURSE_PATH = "/study/spanish-core-1000?mode=learn"
const CONFIRMED = `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
const inCourse = (url: URL): boolean =>
  `${url.pathname}${url.search}` === COURSE_PATH
const INVITE = "7K3QM9XW2HJ5RTV8BNCF4PZ6YD"
const FIRST_FIVE = ["es-gato", "es-casa", "es-comer", "es-rapido", "es-que-tal"]

/** A visitor who becomes a new learner: no courses yet, and ten words a day, so a second five can follow the first. */
const visitor: ApiStub = {
  signedOut: true,
  newLearner: true,
  moreWords: 5,
  wordsADay: 10,
}

type Kept = {
  courseId: string
  learnerId?: string
  answers: Record<string, unknown>[]
}

async function kept(page: Page): Promise<Kept | null> {
  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    STORAGE_KEY
  )
  return stored === null ? null : (JSON.parse(stored) as Kept)
}

/** Studies the first words as a visitor, to the summary: the first is typed, the rest revealed. */
async function studyFirstWords(page: Page): Promise<void> {
  await turnOnFirstWords(page)
  await keepPracticeOrder(page)
  await page.goto(firstWords, { waitUntil: "networkidle" })
  await meetWords(page)
  await page
    .getByRole("textbox", { name: "Your answer" })
    .fill(ANSWERS[0] ?? "")
  await page.keyboard.press("Enter")
  await page.getByRole("button", { name: /^Got it/ }).click()
  for (let word = 1; word < ANSWERS.length; word += 1) {
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await page.getByRole("button", { name: /^Yes, I knew it/ }).click()
  }
  await expect(
    page.getByRole("region", { name: "Save your words" })
  ).toBeVisible()
}

async function openSignUp(page: Page): Promise<void> {
  await page
    .getByRole("region", { name: "Save your words" })
    .getByRole("link", { name: "Create an account" })
    .click()
  await expect(page).toHaveURL(/\/signup\?/)
}

async function fillSignUp(page: Page): Promise<void> {
  await page.getByLabel("Invite code").fill(INVITE)
  await page.getByLabel("Display name").fill("Ana")
  await page.getByLabel("Email address").fill("ana@example.com")
  await page.getByLabel("Password").fill("Correct-horse-battery")
  await page.getByRole("checkbox", { name: /13 or older/ }).check()
}

async function signIn(page: Page): Promise<void> {
  await page.getByLabel("Email address").fill("ana@example.com")
  await page.getByLabel("Password").fill("Correct-horse-battery")
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

/** The learn session open on its first new word. */
async function expectFirstNewWord(page: Page, term: string): Promise<void> {
  await expect(page).toHaveURL(inCourse)
  await expect(
    page.getByRole("region", { name: "New word 1 of 5" })
  ).toContainText(term)
}

test.describe("a visitor's answers", () => {
  test.use({ api: visitor })

  test("wait in the browser with their ids, and never with what was typed", async ({
    page,
    sentReviews,
  }) => {
    await studyFirstWords(page)

    const waiting = await kept(page)
    expect(waiting?.courseId).toBe("spanish-core-1000")
    expect(waiting?.learnerId).toBeUndefined()
    expect(waiting?.answers.map((answer) => answer.cardId)).toEqual(FIRST_FIVE)
    for (const answer of waiting?.answers ?? []) {
      expect(Object.keys(answer).sort()).toEqual([
        "cardId",
        "durationMs",
        "exercise",
        "outcome",
        "reviewId",
        "reviewedAt",
      ])
      expect(answer.reviewId).toMatch(/^[0-9a-f-]{36}$/)
    }
    // The first word was typed. What was typed is nowhere in what waits.
    expect(JSON.stringify(waiting)).not.toContain(ANSWERS[0])
    expect(sentReviews).toEqual([])
  })

  test("are replaced by a new round's", async ({ page }) => {
    await studyFirstWords(page)
    const first = await kept(page)

    await page.goto(firstWords, { waitUntil: "networkidle" })
    await meetWords(page)
    // Nothing answered yet: the finished round still waits.
    expect(await kept(page)).toEqual(first)
    await page.getByRole("button", { name: "Reveal answer" }).click()
    await page.getByRole("button", { name: /^Yes, I knew it/ }).click()

    await expect.poll(async () => (await kept(page))?.answers.length).toBe(1)
    const second = await kept(page)
    expect(second?.answers[0]?.reviewId).not.toBe(first?.answers[0]?.reviewId)
  })
})

test.describe("a password sign-up", () => {
  test.use({ api: visitor })

  test("saves every answer in one request, then teaches words 6 to 10", async ({
    page,
    sentReviews,
    sentLearnerIds,
  }) => {
    await studyFirstWords(page)
    const waiting = await kept(page)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()

    // Not the same five: the session opens on the sixth word.
    await expectFirstNewWord(page, "agua")
    // One request, named for the new account, with the ids made as each answer settled.
    expect(sentLearnerIds).toEqual(["usr_e2e_01"])
    expect(sentReviews.map((review) => review.cardId)).toEqual(FIRST_FIVE)
    expect(sentReviews.map((review) => review.reviewId)).toEqual(
      waiting?.answers.map((answer) => answer.reviewId)
    )
    expect(sentReviews.map((review) => review.reviewedAt)).toEqual(
      waiting?.answers.map((answer) => answer.reviewedAt)
    )
    expect(await kept(page)).toBeNull()
  })

  test.describe("when the save fails", () => {
    test.use({ api: { ...visitor, reviewsFail: true } })

    test("keeps the answers for the account and lets the learner go on", async ({
      page,
    }) => {
      await studyFirstWords(page)
      await openSignUp(page)
      await fillSignUp(page)
      await page.getByRole("button", { name: "Create account" }).click()

      await expect(page).toHaveURL(inCourse)
      await expect(
        page.getByRole("button", { name: "Next", exact: true })
      ).toBeVisible()
      const waiting = await kept(page)
      expect(waiting?.learnerId).toBe("usr_e2e_01")
      expect(waiting?.answers).toHaveLength(5)
    })
  })

  test.describe("with a reload between sending and clearing", () => {
    test.use({ api: { ...visitor, reviewsUnansweredOnce: true } })

    test("sends the same ids again, so nothing is saved twice", async ({
      page,
      sentReviews,
      sentLearnerIds,
    }) => {
      await studyFirstWords(page)
      await openSignUp(page)
      await fillSignUp(page)
      await page.getByRole("button", { name: "Create account" }).click()
      // Sent and saved, and no answer has come back: the answers still wait.
      await expect.poll(() => sentReviews.length).toBe(5)
      expect((await kept(page))?.learnerId).toBe("usr_e2e_01")

      await page.reload()

      await expectFirstNewWord(page, "agua")
      expect(sentLearnerIds).toEqual(["usr_e2e_01", "usr_e2e_01"])
      expect(sentReviews.slice(5).map((review) => review.reviewId)).toEqual(
        sentReviews.slice(0, 5).map((review) => review.reviewId)
      )
      expect(await kept(page)).toBeNull()
    })
  })

  test("drops answers older than 3 hours, and teaches the first five", async ({
    page,
    sentReviews,
  }) => {
    await studyFirstWords(page)
    // The same answers, as they would read three hours and a minute later.
    await page.evaluate((key) => {
      const waiting = JSON.parse(window.localStorage.getItem(key) ?? "") as {
        answers: { reviewedAt: string }[]
      }
      for (const answer of waiting.answers) {
        answer.reviewedAt = new Date(
          Date.parse(answer.reviewedAt) - 181 * 60_000
        ).toISOString()
      }
      window.localStorage.setItem(key, JSON.stringify(waiting))
    }, STORAGE_KEY)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()

    await expectFirstNewWord(page, "gato")
    expect(sentReviews).toEqual([])
    expect(await kept(page)).toBeNull()
  })
})

test.describe("with account emails on", () => {
  test.use({ api: { ...visitor, accountEmails: true } })

  test("a confirmation link in a new tab saves them at the first sign-in", async ({
    page,
    context,
    sentReviews,
    sentLearnerIds,
  }) => {
    await studyFirstWords(page)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page).toHaveURL((url) => url.pathname === "/check-inbox")
    // No account is signed in yet: nothing is sent, and the answers wait.
    expect(sentReviews).toEqual([])
    expect((await kept(page))?.answers).toHaveLength(5)

    // The emailed link, opened by the mail app in a tab of its own.
    const tab = await context.newPage()
    await tab.goto(CONFIRMED, { waitUntil: "networkidle" })
    await expect(
      tab.getByRole("heading", { name: "Your email is confirmed!" })
    ).toBeVisible()
    await tab.getByRole("link", { name: "Sign in" }).click()
    await signIn(tab)

    await expectFirstNewWord(tab, "agua")
    expect(sentLearnerIds).toEqual(["usr_e2e_01"])
    expect(sentReviews.map((review) => review.cardId)).toEqual(FIRST_FIVE)
    expect(await kept(tab)).toBeNull()
  })
})

test.describe("a new Google account", () => {
  test.use({ api: { ...visitor, google: true, googleSignsIn: true } })

  test("saves them where Google sends a new learner back", async ({
    page,
    sentReviews,
    sentLearnerIds,
    sentAccountChanges,
  }) => {
    await studyFirstWords(page)
    await openSignUp(page)
    await page.getByLabel("Invite code").fill(INVITE)
    await page.getByRole("checkbox", { name: /13 or older/ }).check()
    await page.getByRole("button", { name: "Sign up with Google" }).click()
    await expect(page.getByRole("heading", { name: "Google" })).toBeVisible()
    const { newUserCallbackURL } = sentAccountChanges[0]?.body as {
      newUserCallbackURL: string
    }
    expect(newUserCallbackURL).toBe(CONFIRMED)

    // Google's way back, for an account it just made.
    await page.goto(newUserCallbackURL)

    await expectFirstNewWord(page, "agua")
    expect(sentLearnerIds).toEqual(["usr_e2e_01"])
    expect(sentReviews.map((review) => review.cardId)).toEqual(FIRST_FIVE)
    expect(await kept(page)).toBeNull()
  })
})

test.describe("an existing account", () => {
  // Not a new learner: this account has its courses already.
  test.use({ api: { signedOut: true, google: true, googleSignsIn: true } })

  test("signing in with a password drops them", async ({
    page,
    sentReviews,
  }) => {
    await studyFirstWords(page)
    await page.goto(`/signin?redirect=${encodeURIComponent(COURSE_PATH)}`, {
      waitUntil: "networkidle",
    })
    await signIn(page)

    await expect(page).toHaveURL(inCourse)
    await expect(
      page.getByRole("button", { name: "Next", exact: true })
    ).toBeVisible()
    expect(sentReviews).toEqual([])
    expect(await kept(page)).toBeNull()
  })

  test("signing in through the confirmed page drops them", async ({
    page,
    sentReviews,
  }) => {
    await studyFirstWords(page)
    await page.goto(`/signin?redirect=${encodeURIComponent(CONFIRMED)}`, {
      waitUntil: "networkidle",
    })
    await signIn(page)

    await expect(page).toHaveURL(inCourse)
    expect(sentReviews).toEqual([])
    expect(await kept(page)).toBeNull()
  })

  test("a Google account that already exists drops them", async ({
    page,
    sentReviews,
    sentAccountChanges,
  }) => {
    await studyFirstWords(page)
    await openSignUp(page)
    await page.getByLabel("Invite code").fill(INVITE)
    await page.getByRole("checkbox", { name: /13 or older/ }).check()
    await page.getByRole("button", { name: "Sign up with Google" }).click()
    await expect(page.getByRole("heading", { name: "Google" })).toBeVisible()
    const { callbackURL } = sentAccountChanges[0]?.body as {
      callbackURL: string
    }

    // Google's way back, for an account that was there before.
    await page.goto(callbackURL)

    await expect(page).toHaveURL(inCourse)
    await expect(
      page.getByRole("button", { name: "Next", exact: true })
    ).toBeVisible()
    expect(sentReviews).toEqual([])
    expect(await kept(page)).toBeNull()
  })
})
