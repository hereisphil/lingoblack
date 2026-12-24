import type { Page } from "@playwright/test"
import {
  recordAnalytics,
  sentEvents,
  type Sent,
  type SentEvent,
} from "./analytics"
import { expect, test, type ApiStub } from "./api"
import { ANSWERS, firstWords, turnOnFirstWords } from "./first-words"
import { keepPracticeOrder, meetWords } from "./study"

/**
 * #388: the events that count a visitor's first words and the sign-up that follows. Each new property is one of
 * a few fixed words, and a new account is counted once. The stand-in in `./analytics` keeps it all from PostHog.
 */
const COURSE_ID = "spanish-core-1000"
const COURSE_PATH = `/study/${COURSE_ID}?mode=learn`
const CONFIRMED = `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
const INVITE = "7K3QM9XW2HJ5RTV8BNCF4PZ6YD"
const EMAIL = "ana@example.com"
const PASSWORD = "Correct-horse-battery"

/** A visitor who becomes a new learner, with a second five words to learn after the first. */
const visitor: ApiStub = {
  signedOut: true,
  newLearner: true,
  moreWords: 5,
  wordsADay: 10,
}

/** Every property the app's own events may carry (`docs/analytics.md`, "Events"), and what each may hold. */
const ALLOWED: Record<string, Record<string, (value: unknown) => boolean>> = {
  session_started: {
    course_id: (value) => value === COURSE_ID,
    studied_as: (value) => value === "visitor" || value === "learner",
  },
  session_completed: {
    course_id: (value) => value === COURSE_ID,
    cards_reviewed: (value) => Number.isInteger(value),
    studied_as: (value) => value === "visitor" || value === "learner",
  },
  signup_completed: {
    course_id: (value) => value === COURSE_ID,
    after_first_words: (value) => value === true || value === false,
  },
  course_added: { course_id: (value) => value === COURSE_ID },
}

/** What the SDK adds to every event by itself: the project and the cookieless stand-in for a visitor. */
const SDK_KEYS = ["token", "distinct_id"]

/** A property the app set: not one of the SDK's own, which start with `$`. */
const ownProperties = (event: SentEvent): [string, unknown][] =>
  Object.entries(event.properties).filter(
    ([key]) => !key.startsWith("$") && !SDK_KEYS.includes(key)
  )

const named = (events: SentEvent[], name: string): SentEvent[] =>
  events.filter(({ event }) => event === name)

/** What an event carries of the app's own, for a readable comparison. */
const carried = (events: SentEvent[], name: string): unknown[] =>
  named(events, name).map((event) => Object.fromEntries(ownProperties(event)))

/**
 * Has the SDK send what it holds, as a page being left does. Playwright reports no request from a
 * page that unloads, so this goes before every full page load, and before the events are read.
 */
async function flush(page: Page, sent: Sent[]): Promise<void> {
  const leaves = (): number => named(sentEvents(sent), "$pageleave").length
  const before = leaves()
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
  await expect.poll(leaves, { timeout: 15_000 }).toBeGreaterThan(before)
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
  await page.getByLabel("Email address").fill(EMAIL)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("checkbox", { name: /13 or older/ }).check()
}

async function signIn(page: Page): Promise<void> {
  await page.getByLabel("Email address").fill(EMAIL)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

/** The learner's own session, open on a new word: its `session_started` is out. */
async function expectLearnSession(page: Page): Promise<void> {
  await expect(page).toHaveURL(
    (url) => `${url.pathname}${url.search}` === COURSE_PATH
  )
  await expect(
    page.getByRole("region", { name: /^New word 1 of/ })
  ).toBeVisible()
}

/** Counts full loads of `/email-confirmed`: a second one would run its sign-up step again. */
function confirmedLoads(page: Page): { count: number } {
  const loads = { count: 0 }
  page.on("request", (request) => {
    if (
      request.isNavigationRequest() &&
      new URL(request.url()).pathname === "/email-confirmed"
    ) {
      loads.count += 1
    }
  })
  return loads
}

test.skip(({ isMobile }) => isMobile, "The events don't change by width.")

test.describe("a visitor who studies the first words, then signs up", () => {
  test.use({ api: visitor })

  test("is counted as a visitor, then once as a sign-up that followed them, with no id, email or typed text", async ({
    page,
  }) => {
    const sent = await recordAnalytics(page)
    await studyFirstWords(page)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()
    await expectLearnSession(page)
    await flush(page, sent)

    const events = sentEvents(sent)
    expect(carried(events, "session_started")).toEqual([
      { course_id: COURSE_ID, studied_as: "visitor" },
      { course_id: COURSE_ID, studied_as: "learner" },
    ])
    expect(carried(events, "session_completed")).toEqual([
      { course_id: COURSE_ID, cards_reviewed: 5, studied_as: "visitor" },
    ])
    expect(carried(events, "signup_completed")).toEqual([
      { course_id: COURSE_ID, after_first_words: true },
    ])

    // Strict: an event of the app's carries only the properties listed, each holding one of its few values.
    for (const event of events.filter(({ event }) => !event.startsWith("$"))) {
      const allowed = ALLOWED[event.event]
      expect(allowed, event.event).toBeDefined()
      for (const [key, value] of ownProperties(event)) {
        expect(allowed?.[key]?.(value), `${event.event}.${key}`).toBe(true)
      }
    }
    // The stand-in for a visitor is PostHog's cookieless one, never an id of ours.
    for (const event of events) {
      expect(event.properties.distinct_id).toBe("$posthog_cookieless")
    }
    // Nothing that names the learner, and nothing they typed into the sign-up form.
    for (const { url, body } of sent) {
      for (const secret of [EMAIL, PASSWORD, INVITE, "usr_e2e_01"]) {
        expect(url).not.toContain(secret)
        expect(body).not.toContain(secret)
      }
    }
    // Privacy rule 1: counting who studied put nothing on the device.
    expect(
      await page.evaluate(() =>
        [
          ...Object.keys(window.localStorage),
          ...Object.keys(window.sessionStorage),
        ].filter((key) => /posthog|^ph_|analytics/i.test(key))
      )
    ).toEqual([])
  })
})

test.describe("a sign-up that never saw the first words", () => {
  test.use({ api: visitor })

  test("says so", async ({ page }) => {
    const sent = await recordAnalytics(page)
    await page.goto(`/signup?redirect=${encodeURIComponent(COURSE_PATH)}`, {
      waitUntil: "networkidle",
    })
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()
    await expectLearnSession(page)
    await flush(page, sent)

    const events = sentEvents(sent)
    expect(carried(events, "signup_completed")).toEqual([
      { course_id: COURSE_ID, after_first_words: false },
    ])
    expect(carried(events, "session_started")).toEqual([
      { course_id: COURSE_ID, studied_as: "learner" },
    ])
  })
})

test.describe("with account emails on", () => {
  test.use({ api: { ...visitor, accountEmails: true } })

  test("the sign-in after the confirmation link counts the sign-up once, on one load of the page", async ({
    page,
  }) => {
    const sent = await recordAnalytics(page)
    const loads = confirmedLoads(page)
    await studyFirstWords(page)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page).toHaveURL((url) => url.pathname === "/check-inbox")
    await flush(page, sent)
    // No session yet, so no sign-up to count.
    expect(named(sentEvents(sent), "signup_completed")).toEqual([])

    // The emailed link. It opens no session (#393): the page asks for a sign-in.
    await page.goto(CONFIRMED, { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Sign in" }).click()
    await signIn(page)
    await expectLearnSession(page)
    // Long enough for a second load of the page, as Better Auth's own redirect used to make.
    await page.waitForTimeout(1_000)
    await expectLearnSession(page)
    await flush(page, sent)

    expect(carried(sentEvents(sent), "signup_completed")).toEqual([
      { course_id: COURSE_ID, after_first_words: true },
    ])
    // The link itself, and nothing after it: the app went on from the sign-in by itself.
    expect(loads.count).toBe(1)
  })
})

test.describe("a new Google account", () => {
  test.use({ api: { ...visitor, google: true, googleSignsIn: true } })

  test("is counted once, where Google sends it back", async ({
    page,
    sentAccountChanges,
  }) => {
    const sent = await recordAnalytics(page)
    await studyFirstWords(page)
    await openSignUp(page)
    await page.getByLabel("Invite code").fill(INVITE)
    await page.getByRole("checkbox", { name: /13 or older/ }).check()
    await flush(page, sent)
    await page.getByRole("button", { name: "Sign up with Google" }).click()
    await expect(page.getByRole("heading", { name: "Google" })).toBeVisible()
    const { newUserCallbackURL } = sentAccountChanges[0]?.body as {
      newUserCallbackURL: string
    }

    // Google's way back, for an account it just made.
    await page.goto(newUserCallbackURL)
    await expectLearnSession(page)
    await flush(page, sent)

    expect(carried(sentEvents(sent), "signup_completed")).toEqual([
      { course_id: COURSE_ID, after_first_words: true },
    ])
  })
})

test.describe("an account from before", () => {
  test.use({ api: { signedOut: true } })

  test("is not counted as a sign-up when it signs in, and its session is a learner's", async ({
    page,
  }) => {
    const sent = await recordAnalytics(page)
    const loads = confirmedLoads(page)
    await page.goto(`/signin?redirect=${encodeURIComponent(COURSE_PATH)}`, {
      waitUntil: "networkidle",
    })
    await signIn(page)
    await expect(page).toHaveURL(
      (url) => `${url.pathname}${url.search}` === COURSE_PATH
    )
    await expect(
      page.getByRole("button", { name: "Next", exact: true })
    ).toBeVisible()
    await page.waitForTimeout(1_000)
    await flush(page, sent)

    const events = sentEvents(sent)
    expect(named(events, "signup_completed")).toEqual([])
    expect(carried(events, "session_started")).toEqual([
      { course_id: COURSE_ID, studied_as: "learner" },
    ])
    // A sign-in loads no page but the one the learner asked for.
    expect(loads.count).toBe(0)
  })
})
