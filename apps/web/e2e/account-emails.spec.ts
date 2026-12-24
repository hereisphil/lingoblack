import type { Page } from "@playwright/test"
import { expect, test } from "./api"

/** Confirming an email and resetting a password, against the API stand-in (#175). */

test.use({ api: { signedOut: true, accountEmails: true } })

const COURSE_PATH = "/study/spanish-core-1000?mode=learn"
const inCourse = (url: URL): boolean =>
  `${url.pathname}${url.search}` === COURSE_PATH

const INVITE = "7K3QM9XW2HJ5RTV8BNCF4PZ6YD"

async function fillSignUp(page: Page): Promise<void> {
  await page.getByLabel("Invite code").fill(INVITE)
  await page.getByLabel("Display name").fill("Ana")
  await page.getByLabel("Email address").fill("ana@example.com")
  await page.getByLabel("Password").fill("Correct-horse-battery")
  await page.getByRole("checkbox", { name: /13 or older/ }).check()
}

/** The API confirmed the email and set the session before the page opened. */
async function signedInByLink(page: Page): Promise<void> {
  await page.route("**/api/auth/get-session", (route) =>
    route.fulfill({
      json: {
        session: {
          id: "s",
          userId: "usr_e2e",
          token: "t",
          expiresAt: "2100-01-01T00:00:00.000Z",
          createdAt: "2026-12-11T00:00:00.000Z",
          updatedAt: "2026-12-11T00:00:00.000Z",
        },
        user: {
          id: "usr_e2e",
          name: "Ana",
          email: "ana@example.com",
          emailVerified: true,
          image: null,
          uiLocale: "en",
          createdAt: "2026-12-11T00:00:00.000Z",
          updatedAt: "2026-12-11T00:00:00.000Z",
        },
      },
    })
  )
}

test.describe("confirming an email", () => {
  test("sign-up asks the learner to check their inbox, naming the address", async ({
    page,
  }) => {
    await page.goto(`/signup?redirect=${encodeURIComponent(COURSE_PATH)}`, {
      waitUntil: "networkidle",
    })
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/check-inbox" &&
        url.searchParams.get("redirect") === COURSE_PATH
    )
    await expect(
      page.getByRole("heading", { name: "Check your inbox" })
    ).toBeVisible()
    await expect(page.getByText("ana@example.com")).toBeVisible()
  })

  test("a different email signs up with the same code and course, even after a reload", async ({
    page,
  }) => {
    await page.goto(`/signup?redirect=${encodeURIComponent(COURSE_PATH)}`, {
      waitUntil: "networkidle",
    })
    await fillSignUp(page)
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByText("ana@example.com")).toBeVisible()

    // The code is kept for the tab, the address is not.
    await page.reload({ waitUntil: "networkidle" })
    await expect(page.getByLabel("Email address")).toHaveValue("")
    await expect(page.getByText("ana@example.com")).toBeHidden()
    expect(page.url()).not.toContain(INVITE)

    await page.getByRole("link", { name: "Use a different email" }).click()
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signup" &&
        url.searchParams.get("redirect") === COURSE_PATH &&
        !url.searchParams.has("invite")
    )
    await expect(page.getByLabel("Invite code")).toHaveValue(INVITE)

    await fillSignUp(page)
    await page.getByLabel("Email address").fill("ana.right@example.com")
    const request = page.waitForRequest("**/api/auth/sign-up/email")
    await page.getByRole("button", { name: "Create account" }).click()
    expect((await request).postDataJSON()).toMatchObject({
      email: "ana.right@example.com",
      inviteCode: INVITE,
    })
    await expect(page.getByText("ana.right@example.com")).toBeVisible()
  })

  test("offers a different email and a sign-in to everyone, however they got here", async ({
    page,
  }) => {
    await page.goto(`/check-inbox?redirect=${encodeURIComponent(COURSE_PATH)}`)

    await expect(page.getByText("Wrong address?")).toBeVisible()
    await expect(page.getByText("Already have an account?")).toBeVisible()
    await page.getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signin" &&
        url.searchParams.get("redirect") === COURSE_PATH
    )
  })

  test("sends a new link from the inbox page, with where the learner was going", async ({
    page,
  }) => {
    await page.goto(`/check-inbox?redirect=${encodeURIComponent(COURSE_PATH)}`)
    // Opened on its own, the page asks for the address.
    await page.getByLabel("Email address").fill("ana@example.com")
    const request = page.waitForRequest("**/api/auth/send-verification-email")
    await page.getByRole("button", { name: "Send a new link" }).click()

    expect((await request).postDataJSON()).toEqual({
      email: "ana@example.com",
      callbackURL: `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`,
    })
    await expect(page.getByRole("status")).toHaveText(
      "Sent! Check your inbox again."
    )
  })

  test("a sign-in before confirming goes to the inbox page", async ({
    page,
  }) => {
    await page.route("**/api/auth/sign-in/email", (route) =>
      route.fulfill({
        status: 403,
        json: { message: "Not shown", code: "EMAIL_NOT_VERIFIED" },
      })
    )
    await page.goto("/signin", { waitUntil: "networkidle" })
    await page.getByLabel("Email address").fill("ana@example.com")
    await page.getByLabel("Password").fill("Correct-horse-battery")
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page).toHaveURL((url) => url.pathname === "/check-inbox")
    await expect(page.getByText("ana@example.com")).toBeVisible()
  })

  test.describe("with a session", () => {
    test.describe("a brand-new learner", () => {
      // Not `signedOut`: the link opened a session, so the stand-in lets the course be added.
      test.use({ api: { accountEmails: true, newLearner: true } })

      test("goes straight to the course, and adds it", async ({ page }) => {
        await signedInByLink(page)
        // Left by the sign-up in this tab: done with once signed in (#363).
        await page.addInitScript((code) => {
          if (window.sessionStorage.getItem("seeded") !== null) return
          window.sessionStorage.setItem("seeded", "yes")
          window.sessionStorage.setItem("lingoblack.invite", code)
        }, INVITE)
        const added = page.waitForRequest(
          (request) =>
            request
              .url()
              .endsWith("/api/courses/spanish-core-1000/enrollment") &&
            request.method() === "PUT"
        )
        await page.goto(
          `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
        )

        await added
        await expect(page).toHaveURL(inCourse)
        expect(
          await page.evaluate(() =>
            window.sessionStorage.getItem("lingoblack.invite")
          )
        ).toBeNull()
      })

      test("leaves the first lesson before any answer, and the course is on the dashboard", async ({
        page,
        sentReviews,
      }) => {
        await signedInByLink(page)
        await page.goto(
          `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
        )
        await expect(page).toHaveURL(inCourse)

        // Left by the lesson's own link: a reload would hide a stale list (#362).
        await page.getByRole("link", { name: /Exit/ }).click()
        await expect(page).toHaveURL(/\/dashboard$/)
        expect(sentReviews).toHaveLength(0)
        const hero = page.locator("section[aria-labelledby=study-hero-heading]")
        await expect(hero).toContainText("Spanish Core 1000")
        await expect(
          hero.getByRole("link", { name: "Start learning" })
        ).toBeVisible()
      })

      test("still opens the lesson when adding the course fails", async ({
        page,
      }) => {
        await signedInByLink(page)
        // Registered after the stand-in's own route, so this one answers.
        await page.route("**/api/courses/*/enrollment", (route) =>
          route.fulfill({
            status: 500,
            json: { error: { code: "INTERNAL_ERROR" } },
          })
        )
        await page.goto(
          `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
        )

        await expect(page).toHaveURL(inCourse)
        await expect(
          page.getByRole("button", { name: "Next", exact: true })
        ).toBeVisible()
      })
    })

    test("opening the link again goes on without adding the course twice", async ({
      page,
    }) => {
      await signedInByLink(page)
      const enrollments: string[] = []
      page.on("request", (request) => {
        if (/\/api\/courses\/[^/]+\/enrollment$/.test(request.url()))
          enrollments.push(request.url())
      })
      await page.goto(
        `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
      )

      await expect(page).toHaveURL(inCourse)
      expect(enrollments).toEqual([])
    })
  })

  // The link opens no session (#393), so this is what every new learner sees.
  test("a confirmed link asks to sign in, then comes back here to add the course", async ({
    page,
  }) => {
    const confirmed = `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
    await page.goto(confirmed, { waitUntil: "networkidle" })

    await expect(
      page.getByRole("heading", { name: "Your email is confirmed!" })
    ).toBeVisible()
    await page.getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signin" &&
        url.searchParams.get("redirect") === confirmed
    )
  })

  test("an expired link offers a new one", async ({ page }) => {
    await page.goto("/email-confirmed?error=TOKEN_EXPIRED", {
      waitUntil: "networkidle",
    })

    await expect(
      page.getByRole("heading", { name: "That link doesn't work" })
    ).toBeVisible()
    await page.getByLabel("Email address").fill("ana@example.com")
    await page.getByRole("button", { name: "Send a new link" }).click()
    await expect(page.getByRole("status")).toHaveText("Sent! Check your inbox.")
  })
})

test.describe("resetting a password", () => {
  test("Forgot password? asks for the email and says a link may be on its way", async ({
    page,
  }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Forgot password?" }).click()
    await expect(
      page.getByRole("heading", { name: "Forgot your password?" })
    ).toBeVisible()

    const request = page.waitForRequest("**/api/auth/request-password-reset")
    await page.getByLabel("Email address").fill("ana@example.com")
    await page.getByRole("button", { name: "Send link" }).click()

    expect((await request).postDataJSON()).toEqual({
      email: "ana@example.com",
      redirectTo: "/reset-password",
    })
    await expect(page.getByRole("status")).toContainText(
      "If that email has an account, a link is on its way."
    )
  })

  test("the emailed link sets a new password, by sign-up's rules", async ({
    page,
  }) => {
    await page.goto("/reset-password?token=e2e-token", {
      waitUntil: "networkidle",
    })
    await page.getByLabel("New password").fill("alllowercase-123")
    await page.getByRole("button", { name: "Save new password" }).click()
    await expect(page.getByLabel("New password")).toBeFocused()

    const request = page.waitForRequest("**/api/auth/reset-password")
    await page.getByLabel("New password").fill("Brand-new-password")
    await page.getByRole("button", { name: "Save new password" }).click()

    expect((await request).postDataJSON()).toEqual({
      token: "e2e-token",
      newPassword: "Brand-new-password",
    })
    await expect(
      page.getByRole("heading", { name: "Your password is changed" })
    ).toBeVisible()
    await page.getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL((url) => url.pathname === "/signin")
  })

  // A link that sets the password of an account not confirmed yet (#393).
  test("a link that also confirms the email keeps where the learner was going", async ({
    page,
  }) => {
    await page.goto(
      `/reset-password?redirect=${encodeURIComponent(COURSE_PATH)}&token=e2e-token`,
      { waitUntil: "networkidle" }
    )
    await page.getByLabel("New password").fill("Brand-new-password")
    await page.getByRole("button", { name: "Save new password" }).click()

    await page.getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signin" &&
        url.searchParams.get("redirect") ===
          `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`
    )
  })

  test("a used or expired link says so and offers a new one", async ({
    page,
  }) => {
    await page.goto("/reset-password?error=INVALID_TOKEN", {
      waitUntil: "networkidle",
    })

    await expect(
      page.getByRole("heading", { name: "That link doesn't work" })
    ).toBeVisible()
    await page.getByRole("link", { name: "Ask for a new link" }).click()
    await expect(page).toHaveURL((url) => url.pathname === "/forgot-password")
  })

  test.describe("when the token runs out while the page is open", () => {
    test.use({
      api: {
        signedOut: true,
        resetRefusal: { status: 400, code: "INVALID_TOKEN" },
      },
    })

    test("says so, with a way to ask again", async ({ page }) => {
      await page.goto("/reset-password?token=e2e-token", {
        waitUntil: "networkidle",
      })
      await page.getByLabel("New password").fill("Brand-new-password")
      await page.getByRole("button", { name: "Save new password" }).click()

      await expect(page.getByRole("alert")).toHaveText(
        "That link has expired or doesn't work. Ask for a new one."
      )
      await expect(
        page.getByRole("link", { name: "Ask for a new link" })
      ).toBeVisible()
    })
  })
})
