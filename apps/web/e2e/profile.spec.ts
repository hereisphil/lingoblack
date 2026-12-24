import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

// The profile page (#244): the account, a rename, a password change, and an
// account menu with no dead ends. Runs at desktop width and 375 px.

/** The account menu's trigger: the sidebar's on desktop, the header's on a phone. */
function accountMenu(page: Page, name = "Ana"): Locator {
  return page
    .getByRole("button", { name: new RegExp(`^Account menu, ${name}`) })
    .filter({ visible: true })
}

async function openProfile(page: Page): Promise<void> {
  await page.goto("/profile", { waitUntil: "networkidle" })
  await expect(
    page.getByRole("heading", { level: 1, name: "Your profile" })
  ).toBeVisible()
}

test.describe("the account menu", () => {
  test("View profile opens the profile page", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "networkidle" })
    await accountMenu(page).click()
    await page.getByRole("menuitem", { name: "View profile" }).click()

    await expect(page).toHaveURL(/\/profile$/)
    await expect(
      page.getByRole("heading", { level: 1, name: "Your profile" })
    ).toBeVisible()
  })

  test("the marketing header's menu opens the profile too", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    await accountMenu(page).click()
    await page.getByRole("menuitem", { name: "View profile" }).click()

    await expect(page).toHaveURL(/\/profile$/)
  })
})

test.describe("the profile page", () => {
  test("shows the email, the plan and the day they joined", async ({
    page,
  }) => {
    await openProfile(page)
    const account = page.getByRole("region", { name: "Account" })

    await expect(account).toContainText("ana@example.com")
    await expect(account).toContainText("You can't change your email yet.")
    await expect(account).toContainText("Free during the beta")
    await expect(account.locator("time")).toHaveAttribute(
      "datetime",
      "2026-11-20T15:00:00.000Z"
    )
  })

  test("renames the learner, and the menu says the new name at once", async ({
    page,
    sentAccountChanges,
  }) => {
    await openProfile(page)
    await page.evaluate(() => {
      Object.assign(window, { samePage: true })
    })

    await page.getByLabel("Display name").fill("  Lucía ")
    await page.getByRole("button", { name: "Save name" }).click()

    await expect(page.getByRole("status")).toHaveText("Your new name is saved.")
    await expect(page.getByRole("status")).toBeFocused()
    await expect(page.getByLabel("Display name")).toHaveValue("Lucía")
    await expect(accountMenu(page, "Lucía")).toBeVisible()
    // No reload: the window that started the rename is the one showing it.
    expect(await page.evaluate(() => "samePage" in window)).toBe(true)
    // The form tidies the name as sign-up does, and sends nothing else.
    expect(sentAccountChanges).toEqual([
      { path: "/update-user", body: { name: "Lucía" } },
    ])
  })

  test("says saved only until the name changes again", async ({ page }) => {
    await openProfile(page)
    const saved = page.locator(
      "section[aria-labelledby=name-heading] [role=status]"
    )

    await page.getByLabel("Display name").fill("Lucía")
    await page.getByRole("button", { name: "Save name" }).click()
    await expect(saved).toHaveText("Your new name is saved.")

    // A refusal on the next try must not sit under an old "saved".
    await page.getByLabel("Display name").fill("Klopo")
    await expect(saved).toHaveText("")
    await page.getByRole("button", { name: "Save name" }).click()
    await expect(page.locator("#name-error")).toBeVisible()
    await expect(saved).toHaveText("")
  })

  test("refuses a blank name without sending it", async ({
    page,
    sentAccountChanges,
  }) => {
    await openProfile(page)

    await page.getByLabel("Display name").fill("   ")
    await page.getByRole("button", { name: "Save name" }).click()

    await expect(page.getByLabel("Display name")).toBeFocused()
    await expect(page.locator("#name-error")).toHaveText("Enter your name.")
    expect(sentAccountChanges).toEqual([])
  })

  test.describe("when the server refuses the name", () => {
    test.use({ api: { renameRefusal: { status: 400, code: "NAME_TOO_LONG" } } })

    test("says why, and keeps the old name in the menu", async ({ page }) => {
      await openProfile(page)

      await page.getByLabel("Display name").fill("Lucía")
      await page.getByRole("button", { name: "Save name" }).click()

      await expect(page.getByRole("alert")).toHaveText(
        "Use 64 characters or fewer."
      )
      await expect(accountMenu(page, "Ana")).toBeVisible()
    })
  })

  test("changes the password and signs out the other devices", async ({
    page,
    sentAccountChanges,
  }) => {
    await openProfile(page)

    await page.getByLabel("Current password").fill("Correct-horse-battery")
    await page.getByLabel("New password").fill("Another-horse")
    await page.getByRole("button", { name: "Change password" }).click()

    await expect(page.getByRole("status")).toHaveText(
      "Password changed. Your other devices are signed out, and any passkeys are removed."
    )
    // A fresh form: no password stays on screen.
    await expect(page.getByLabel("Current password")).toHaveValue("")
    await expect(page.getByLabel("New password")).toHaveValue("")
    expect(sentAccountChanges).toEqual([
      {
        path: "/change-password",
        body: {
          currentPassword: "Correct-horse-battery",
          newPassword: "Another-horse",
          revokeOtherSessions: true,
        },
      },
    ])
  })

  test("signs out the other devices, and stays signed in here", async ({
    page,
    sentAccountChanges,
  }) => {
    await openProfile(page)
    const devices = page.getByRole("region", { name: "Other devices" })

    await devices
      .getByRole("button", { name: "Sign out everywhere else" })
      .click()

    await expect(devices.getByRole("status")).toHaveText(
      "Your other devices are signed out."
    )
    expect(sentAccountChanges.map((change) => change.path)).toEqual([
      "/revoke-other-sessions",
    ])
    await expect(page).toHaveURL(/\/profile$/)
    await expect(accountMenu(page)).toBeVisible()
  })

  test.describe("when signing out the other devices fails", () => {
    test.use({ api: { signOutOthersRefusal: { status: 429 } } })

    test("says so, and never says it worked", async ({ page }) => {
      await openProfile(page)
      const devices = page.getByRole("region", { name: "Other devices" })

      await devices
        .getByRole("button", { name: "Sign out everywhere else" })
        .click()

      await expect(devices.getByRole("alert")).toHaveText(
        "Too many tries. Wait a moment, then try again."
      )
      await expect(devices).not.toContainText("are signed out")
    })
  })

  test("refuses a new password that breaks the rules without sending it", async ({
    page,
    sentAccountChanges,
  }) => {
    await openProfile(page)

    await page.getByLabel("Current password").fill("Correct-horse-battery")
    await page.getByLabel("New password").fill("another-horse")
    await page.getByRole("button", { name: "Change password" }).click()

    await expect(page.locator("#newPassword-error")).toHaveText(
      "Add a capital letter."
    )
    expect(sentAccountChanges).toEqual([])
  })

  test.describe("with the wrong current password", () => {
    test.use({
      api: {
        changePasswordRefusal: { status: 400, code: "INVALID_PASSWORD" },
      },
    })

    test("says so, and keeps what was typed", async ({ page }) => {
      await openProfile(page)

      await page.getByLabel("Current password").fill("Not-my-password")
      await page.getByLabel("New password").fill("Another-horse")
      await page.getByRole("button", { name: "Change password" }).click()

      await expect(page.getByRole("alert")).toHaveText(
        "That isn't your current password."
      )
      await expect(page.getByLabel("Current password")).toHaveValue(
        "Not-my-password"
      )
    })
  })
})
