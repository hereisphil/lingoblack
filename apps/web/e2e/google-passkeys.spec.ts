import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { GOOGLE_STAND_IN, expect, test } from "./api"

// Google sign-in and passkeys (#107), against the API stand-in. The real
// ceremonies are proven in apps/api (`google-sign-in.test.ts`, `passkeys.test.ts`).

const COURSE_PATH = "/study/spanish-core-1000?mode=learn"
const SIGNUP = `/signup?redirect=${encodeURIComponent(COURSE_PATH)}`
const INVITE = "7K3QM9XW2HJ5RTV8BNCF4PZ6YD"
// Three retries would hold the message back 7 seconds (#402).
const AT_ONCE_MS = 3000

test.describe("signed out", () => {
  test.use({ api: { signedOut: true } })

  test("shows no Google button where Google isn't set up", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })

    await expect(
      page.getByRole("button", { name: "Sign in with a passkey" })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Continue with Google" })
    ).toHaveCount(0)
    // The email field offers passkeys in its suggestions.
    await expect(page.getByLabel("Email address")).toHaveAttribute(
      "autocomplete",
      "email webauthn"
    )
  })

  test.describe("with Google", () => {
    test.use({ api: { signedOut: true, google: true } })

    test("sends a sign-in to Google, and back to the dashboard", async ({
      page,
      sentAccountChanges,
    }) => {
      await page.goto("/signin", { waitUntil: "networkidle" })
      await page.getByRole("button", { name: "Continue with Google" }).click()

      await expect(page).toHaveURL(new RegExp(`^${GOOGLE_STAND_IN}`))
      expect(sentAccountChanges).toEqual([
        {
          path: "/sign-in/social",
          body: {
            provider: "google",
            callbackURL: "/dashboard",
            errorCallbackURL: "/signin",
          },
        },
      ])
    })

    test("says why Google's way back failed", async ({ page }) => {
      await page.goto("/signin?error=signup_disabled", {
        waitUntil: "networkidle",
      })

      await expect(page.getByRole("alert")).toHaveText(
        "That Google account has no LingoBlack account yet. Sign up with your invite code."
      )
    })

    test("keeps the form for a code it has no copy for, whatever its text (#401)", async ({
      page,
    }) => {
      await page.goto("/signin?error=__proto__", { waitUntil: "networkidle" })

      await expect(page.getByRole("alert")).toHaveText(
        "Something went wrong. Try again."
      )
      await expect(page.getByLabel("Email address")).toBeVisible()
    })

    test("signs up with Google only with an invite and the Terms", async ({
      page,
      sentAccountChanges,
    }) => {
      await page.goto(SIGNUP, { waitUntil: "networkidle" })
      const google = page.getByRole("button", { name: "Sign up with Google" })

      await google.click()
      await expect(page.getByRole("alert")).toHaveText(
        "Enter your invite code first."
      )
      await page.getByLabel("Invite code").fill(INVITE)
      await google.click()
      await expect(page.getByRole("alert")).toHaveText(
        "Check the box to accept the Terms of Service."
      )
      expect(sentAccountChanges).toEqual([])

      await page.getByRole("checkbox", { name: /13 or older/ }).check()
      await google.click()

      await expect(page).toHaveURL(new RegExp(`^${GOOGLE_STAND_IN}`))
      expect(sentAccountChanges).toEqual([
        {
          path: "/sign-in/social",
          body: {
            provider: "google",
            requestSignUp: true,
            inviteCode: INVITE,
            acceptedTermsVersion: TERMS_VERSION,
            callbackURL: COURSE_PATH,
            newUserCallbackURL: `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`,
            errorCallbackURL: SIGNUP,
          },
        },
      ])
    })
  })
})

test.describe("the profile page", () => {
  const passkeys = [
    {
      id: "pk-1",
      name: "Google Password Manager",
      createdAt: "2026-12-01T15:00:00.000Z",
    },
  ]
  test.use({ api: { passkeys } })

  test("lists the learner's passkeys, and removes one", async ({
    page,
    sentAccountChanges,
  }) => {
    await page.goto("/profile", { waitUntil: "networkidle" })
    const passkeys = page.getByRole("region", { name: "Passkeys" })
    await expect(passkeys.getByText("Google Password Manager")).toBeVisible()

    await passkeys.getByRole("button", { name: /^Remove Google/ }).click()

    await expect(passkeys.getByText("You have no passkeys yet.")).toBeVisible()
    expect(sentAccountChanges).toEqual([
      { path: "/passkey/delete-passkey", body: { id: "pk-1" } },
    ])
    await expect(
      passkeys.getByRole("button", { name: "Add a passkey" })
    ).toBeVisible()
  })

  // A refusal shows after one request: a retry would ask the device again (#402).
  test("says a cancelled passkey prompt wasn't used, and asks once", async ({
    page,
    sentAccountChanges,
  }) => {
    // The learner closes the device's prompt.
    await page.addInitScript(() => {
      navigator.credentials.create = () =>
        Promise.reject(new DOMException("Cancelled", "NotAllowedError"))
    })
    await page.goto("/profile", { waitUntil: "networkidle" })
    const passkeys = page.getByRole("region", { name: "Passkeys" })

    await passkeys.getByRole("button", { name: "Add a passkey" }).click()

    await expect(passkeys.getByRole("alert")).toHaveText(
      "The passkey wasn't used. Try again, or use your password.",
      { timeout: AT_ONCE_MS }
    )
    expect(sentAccountChanges).toEqual([
      { path: "/passkey/generate-register-options", body: null },
    ])
  })

  test.describe("when removing a passkey is refused", () => {
    test.use({ api: { passkeys, removePasskeyRefusal: { status: 429 } } })

    test("says so after one request", async ({ page, sentAccountChanges }) => {
      await page.goto("/profile", { waitUntil: "networkidle" })
      const passkeys = page.getByRole("region", { name: "Passkeys" })

      await passkeys.getByRole("button", { name: /^Remove Google/ }).click()

      await expect(passkeys.getByRole("alert")).toHaveText(
        "Too many tries. Wait a moment, then try again.",
        { timeout: AT_ONCE_MS }
      )
      await expect(passkeys.getByText("Google Password Manager")).toBeVisible()
      expect(sentAccountChanges).toEqual([
        { path: "/passkey/delete-passkey", body: { id: "pk-1" } },
      ])
    })
  })

  test("empties the passkey list once the password changes", async ({
    page,
  }) => {
    await page.goto("/profile", { waitUntil: "networkidle" })
    const passkeys = page.getByRole("region", { name: "Passkeys" })
    await expect(passkeys.getByText("Google Password Manager")).toBeVisible()

    await page.getByLabel("Current password").fill("Correct-horse-battery")
    await page.getByLabel("New password").fill("Another-horse")
    await page.getByRole("button", { name: "Change password" }).click()

    await expect(passkeys.getByText("You have no passkeys yet.")).toBeVisible()
  })

  test("has no Google section where Google isn't set up", async ({ page }) => {
    await page.goto("/profile", { waitUntil: "networkidle" })

    await expect(page.getByRole("region", { name: "Google" })).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Password" })).toBeVisible()
  })

  test.describe("with Google", () => {
    test.use({ api: { google: true } })

    test("connects Google", async ({ page, sentAccountChanges }) => {
      await page.goto("/profile", { waitUntil: "networkidle" })
      await page.getByRole("button", { name: "Connect Google" }).click()

      await expect(page).toHaveURL(new RegExp(`^${GOOGLE_STAND_IN}`))
      expect(sentAccountChanges).toEqual([
        {
          path: "/link-social",
          body: {
            provider: "google",
            callbackURL: "/profile",
            errorCallbackURL: "/profile",
          },
        },
      ])
    })
  })

  test.describe("when connecting Google is refused", () => {
    test.use({ api: { google: true, connectGoogleRefusal: { status: 429 } } })

    test("says so after one request", async ({ page, sentAccountChanges }) => {
      await page.goto("/profile", { waitUntil: "networkidle" })
      const google = page.getByRole("region", { name: "Google" })

      await google.getByRole("button", { name: "Connect Google" }).click()

      await expect(google.getByRole("alert")).toHaveText(
        "Too many tries. Wait a moment, then try again.",
        { timeout: AT_ONCE_MS }
      )
      await expect(page).toHaveURL(/\/profile$/)
      expect(sentAccountChanges.map((change) => change.path)).toEqual([
        "/link-social",
      ])
    })
  })

  test.describe("signed up with Google", () => {
    test.use({ api: { google: true, providers: ["google"] } })

    test("says Google is connected, and has no password to change", async ({
      page,
    }) => {
      await page.goto("/profile", { waitUntil: "networkidle" })

      await expect(
        page.getByText("Connected. You can sign in with Google.")
      ).toBeVisible()
      await expect(page.getByRole("region", { name: "Password" })).toHaveCount(
        0
      )
    })
  })
})
