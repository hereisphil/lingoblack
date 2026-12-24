import type { Locator, Page } from "@playwright/test"
import { expect, test } from "./api"

// Two tabs of one browser (#396): Ana leaves a tab open, and Bea signs in from
// another. The open tab shows and saves only Bea's from then on.

const COURSE = "spanish-core-1000"

test.describe("a tab left open while another tab changes who is signed in", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")
  test.use({
    api: {
      settings: { newWordsPerDay: 15, gradingMode: "full" },
      courseSettings: { [COURSE]: { newWordsPerDay: 20 } },
      passkeys: [
        {
          id: "pk-1",
          name: "Ana's laptop",
          createdAt: "2026-12-01T15:00:00.000Z",
        },
      ],
    },
  })

  /** Ana's tab, with a clock the test can move on. */
  async function openAsAna(page: Page, path: string): Promise<void> {
    await page.clock.install()
    await page.goto(path, { waitUntil: "networkidle" })
    await expect(accountMenu(page, "Ana")).toBeVisible()
  }

  function accountMenu(page: Page, name: string): Locator {
    return page
      .getByRole("button", { name: new RegExp(`^Account menu, ${name}`) })
      .filter({ visible: true })
  }

  /** A second tab of the same browser, where Ana signs out. */
  async function signOutInAnotherTab(page: Page): Promise<Page> {
    const other = await page.context().newPage()
    await other.goto("/dashboard", { waitUntil: "networkidle" })
    await accountMenu(other, "Ana").click()
    await other.getByRole("menuitem", { name: "Sign out" }).click()
    await expect(other).toHaveURL(/\/$/)
    return other
  }

  /** The same, and then Bea signs in there. */
  async function signInAsBeaInAnotherTab(page: Page): Promise<Page> {
    const other = await signOutInAnotherTab(page)
    await other.goto("/signin", { waitUntil: "networkidle" })
    await other.getByLabel("Email address").fill("bea@example.com")
    await other.getByLabel("Password").fill("Correct-horse-battery")
    await other.getByRole("button", { name: "Sign in", exact: true }).click()
    await expect(accountMenu(other, "Bea")).toBeVisible()
    return other
  }

  /** Someone comes back to the tab after a while: the app reads the session again. */
  async function comeBackLater(page: Page): Promise<void> {
    await page.clock.fastForward("06:00")
    await page.evaluate(() => {
      window.dispatchEvent(new Event("visibilitychange"))
    })
  }

  const autoPlay = (page: Page): Locator =>
    page.getByRole("switch", { name: "Play words automatically" })

  test("Learning Settings show the new learner's choices, and save for them", async ({
    page,
  }) => {
    await openAsAna(page, "/settings")
    await expect(page.getByRole("radio", { name: "15" })).toBeChecked()
    await expect(page.getByRole("radio", { name: "Detailed" })).toBeChecked()

    await signInAsBeaInAnotherTab(page)
    await comeBackLater(page)

    await expect(accountMenu(page, "Bea")).toBeVisible()
    await expect(page.getByRole("radio", { name: "10" })).toBeChecked()
    await expect(page.getByRole("radio", { name: "Guided" })).toBeChecked()

    const saved = page.waitForRequest(
      (request) =>
        request.method() === "PUT" && request.url().endsWith("/api/settings")
    )
    await autoPlay(page).click()

    expect((await saved).postDataJSON()).toMatchObject({
      learnerId: "usr_e2e_02",
      newWordsPerDay: 10,
      gradingMode: "assistive",
      autoPlay: false,
    })
    await expect(
      page
        .getByRole("region", { name: "Play words automatically" })
        .getByRole("status")
    ).toHaveText("Saved")
  })

  test("a change made before the tab has caught up is not saved for the new learner", async ({
    page,
  }) => {
    await openAsAna(page, "/settings")
    const bea = await signInAsBeaInAnotherTab(page)

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().endsWith("/api/settings")
    )
    await autoPlay(page).click()

    expect((await refused).status()).toBe(401)
    expect((await refused).request().postDataJSON()).toMatchObject({
      learnerId: "usr_e2e_01",
    })
    // As for any session that ends mid-visit: the tab asks who is here.
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fsettings/)

    // Bea's own settings are as she left them.
    await bea.goto("/settings", { waitUntil: "networkidle" })
    await expect(bea.getByRole("radio", { name: "10" })).toBeChecked()
    await expect(bea.getByRole("radio", { name: "Guided" })).toBeChecked()
    await expect(autoPlay(bea)).toBeChecked()
  })

  test("a course's settings show the new learner's choices, and save for them", async ({
    page,
  }) => {
    await openAsAna(page, `/settings/${COURSE}`)
    const newWords = page.getByRole("region", { name: "New words a day" })
    await expect(page.getByRole("radio", { name: "20" })).toBeChecked()
    await expect(newWords).toContainText("Only for this course.")

    await signInAsBeaInAnotherTab(page)
    await comeBackLater(page)

    await expect(accountMenu(page, "Bea")).toBeVisible()
    await expect(page.getByRole("radio", { name: "10" })).toBeChecked()
    await expect(newWords).toContainText("Same as your Learning Settings.")

    const saved = page.waitForRequest(
      (request) =>
        request.method() === "PUT" &&
        request.url().endsWith(`/api/courses/${COURSE}/settings`)
    )
    await autoPlay(page).click()

    expect((await saved).postDataJSON()).toEqual({
      learnerId: "usr_e2e_02",
      newWordsPerDay: null,
      autoPlay: false,
      desiredRetention: null,
    })
  })

  test("a course's change made before the tab has caught up is not saved for the new learner", async ({
    page,
  }) => {
    await openAsAna(page, `/settings/${COURSE}`)
    const bea = await signInAsBeaInAnotherTab(page)

    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().endsWith(`/api/courses/${COURSE}/settings`)
    )
    await autoPlay(page).click()

    expect((await refused).status()).toBe(401)
    await bea.goto(`/settings/${COURSE}`, { waitUntil: "networkidle" })
    await expect(bea.getByRole("radio", { name: "10" })).toBeChecked()
    await expect(
      bea.getByRole("region", { name: "New words a day" })
    ).toContainText("Same as your Learning Settings.")
  })

  test("the profile shows the new learner, and its form starts again", async ({
    page,
  }) => {
    await openAsAna(page, "/profile")
    await page.getByLabel("Display name").fill("Ana María")
    await expect(page.getByText("Ana's laptop")).toBeVisible()

    await signInAsBeaInAnotherTab(page)
    await comeBackLater(page)

    await expect(page.getByRole("region", { name: "Account" })).toContainText(
      "bea@example.com"
    )
    await expect(page.getByLabel("Display name")).toHaveValue("Bea")
    await expect(page.getByText("Ana's laptop")).toHaveCount(0)
    await expect(page.getByText("You have no passkeys yet.")).toBeVisible()
  })

  test("Save name pressed before the tab has caught up renames no one", async ({
    page,
    sentAccountChanges,
  }) => {
    await openAsAna(page, "/profile")
    await signInAsBeaInAnotherTab(page)

    await page.getByLabel("Display name").fill("Ana María")
    await page.getByRole("button", { name: "Save name" }).click()

    // The tab asked who is here first, and went on as Bea.
    await expect(accountMenu(page, "Bea")).toBeVisible()
    await expect(page.getByLabel("Display name")).toHaveValue("Bea")
    await expect(page.getByText("Your new name is saved.")).toHaveCount(0)
    expect(sentAccountChanges).toEqual([])
  })

  test("a sign-out in another tab sends the profile to sign in, not to an error", async ({
    page,
  }) => {
    await openAsAna(page, "/profile")
    await signOutInAnotherTab(page)
    await comeBackLater(page)

    await expect(page).toHaveURL(/\/signin\?redirect=%2Fprofile/)
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true })
    ).toBeVisible()
    await expect(page.getByText("ana@example.com")).toHaveCount(0)
  })
})
