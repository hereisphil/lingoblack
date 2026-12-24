import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { expect, test } from "./api"

/** `/signin`, `/signup` and the route guards against the API stand-in (#108). */

// The forms are for visitors who are not signed in yet.
test.use({ api: { signedOut: true } })

async function fillSignIn(page: Page): Promise<void> {
  await page.getByLabel("Email address").fill("ana@example.com")
  await page.getByLabel("Password").fill("Correct-horse-battery")
}

const INVITE = "7K3QM9XW2HJ5RTV8BNCF4PZ6YD"

// Sign-up opens only from a course (#198), as a course's Start learning links it.
const COURSE_PATH = "/study/spanish-core-1000?mode=learn"
const SIGNUP = `/signup?redirect=${encodeURIComponent(COURSE_PATH)}`
const inCourse = (url: URL): boolean =>
  `${url.pathname}${url.search}` === COURSE_PATH

async function fillSignUp(page: Page, password: string): Promise<void> {
  await page.getByLabel("Invite code").fill(INVITE)
  await page.getByLabel("Display name").fill("Ana")
  await page.getByLabel("Email address").fill("ana@example.com")
  await page.getByLabel("Password").fill(password)
  await termsBox(page).check()
}

function termsBox(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole("checkbox", { name: /13 or older/ })
}

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()

  expect(
    results.violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes
          .map((node) => node.target.join(" "))
          .join(", ")}`
    )
  ).toEqual([])
}

test.describe("sign in", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })
  })

  test("opens the dashboard after a good sign-in", async ({ page }) => {
    await fillSignIn(page)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test("sends the email and password as JSON", async ({ page }) => {
    const request = page.waitForRequest("**/api/auth/sign-in/email")
    await fillSignIn(page)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    expect((await request).postDataJSON()).toEqual({
      email: "ana@example.com",
      password: "Correct-horse-battery",
      // Where a confirmation link lands, if the email isn't confirmed yet (#175).
      callbackURL: "/email-confirmed",
    })
  })

  test("names each field that needs fixing, and moves to the first", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page.getByText("Enter a valid email address.")).toBeVisible()
    await expect(
      page.getByText("Password must be at least 8 characters.")
    ).toBeVisible()
    await expect(page.getByLabel("Email address")).toBeFocused()
    await expect(page).toHaveURL(/\/signin$/)
  })

  test("clears a field's error once the learner types in it", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click()
    await page.getByLabel("Email address").fill("a")

    await expect(page.getByText("Enter a valid email address.")).toBeHidden()
    await expect(
      page.getByText("Password must be at least 8 characters.")
    ).toBeVisible()
  })

  for (const theme of ["light", "dark"] as const) {
    test(`passes axe with its errors showing (${theme})`, async ({ page }) => {
      await page.evaluate((next) => {
        window.localStorage.setItem("theme", next)
      }, theme)
      await page.reload({ waitUntil: "networkidle" })
      await page.getByRole("button", { name: "Sign in", exact: true }).click()
      await expect(page.getByLabel("Email address")).toBeFocused()

      await expectNoViolations(page)
    })
  }
})

test.describe("a refused sign-in", () => {
  test.use({
    api: {
      signedOut: true,
      signInRefusal: { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" },
    },
  })

  test("says one thing, and never which part was wrong", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })
    await fillSignIn(page)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page.getByRole("alert")).toHaveText(
      "That email or password isn't right."
    )
    await expect(page).toHaveURL(/\/signin$/)
    // What the learner typed is still there to correct.
    await expect(page.getByLabel("Email address")).toHaveValue(
      "ana@example.com"
    )
  })
})

test.describe("too many tries", () => {
  test.use({ api: { signedOut: true, signInRefusal: { status: 429 } } })

  test("asks the learner to wait", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })
    await fillSignIn(page)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page.getByRole("alert")).toHaveText(
      "Too many tries. Wait a moment, then try again."
    )
  })
})

test.describe("sign up", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(SIGNUP, { waitUntil: "networkidle" })
  })

  test("opens the course after creating an account", async ({ page }) => {
    const request = page.waitForRequest("**/api/auth/sign-up/email")
    await fillSignUp(page, "Correct-horse-battery")
    await page.getByRole("button", { name: "Create account" }).click()

    expect((await request).postDataJSON()).toEqual({
      inviteCode: INVITE,
      name: "Ana",
      email: "ana@example.com",
      password: "Correct-horse-battery",
      acceptedTermsVersion: TERMS_VERSION,
      callbackURL: `/email-confirmed?redirect=${encodeURIComponent(COURSE_PATH)}`,
    })
    await expect(page).toHaveURL(inCourse)
  })

  test("asks for an invite code before any request, and says where it is", async ({
    page,
  }) => {
    let sent = false
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/")) sent = true
    })
    const field = page.getByLabel("Invite code")
    await expect(field).toHaveAccessibleDescription(
      /invite-only during the beta\. Your code is in your invitation\./
    )
    await fillSignUp(page, "Correct-horse-battery")
    await field.fill("not a code")
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(field).toBeFocused()
    await expect(field).toHaveAccessibleDescription(
      /Enter the invite code from your invitation\./
    )
    expect(sent).toBe(false)
  })

  test("asks for the Terms box before any request", async ({ page }) => {
    let sent = false
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/")) sent = true
    })
    await fillSignUp(page, "Correct-horse-battery")
    await termsBox(page).uncheck()
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(termsBox(page)).toBeFocused()
    await expect(termsBox(page)).toHaveAccessibleDescription(
      "Check the box to accept the Terms of Service."
    )
    expect(sent).toBe(false)

    // Ticking it clears the message.
    await termsBox(page).check()
    await expect(
      page.getByText("Check the box to accept the Terms of Service.")
    ).toBeHidden()
  })

  test("says a name that passes for LingoBlack's is taken, before any request", async ({
    page,
  }) => {
    let sent = false
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/")) sent = true
    })
    await fillSignUp(page, "Correct-horse-battery")
    await page.getByLabel("Display name").fill("LingoBlack Team")
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(page.getByLabel("Display name")).toBeFocused()
    await expect(page.getByLabel("Display name")).toHaveAccessibleDescription(
      /That name is kept for the LingoBlack team\. Choose another one\./
    )
    expect(sent).toBe(false)
  })

  test("links the Terms and the Privacy Policy in a new tab", async ({
    page,
  }) => {
    for (const [name, href] of [
      ["Terms of Service", "/terms"],
      ["Privacy Policy", "/privacy"],
    ] as const) {
      const link = page.locator("main").getByRole("link", { name })
      await expect(link).toHaveAttribute("href", href)
      await expect(link).toHaveAttribute("target", "_blank")
    }
  })

  test("names every password rule that is missed, before any request", async ({
    page,
  }) => {
    let sent = false
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/")) sent = true
    })
    await fillSignUp(page, "correcthorse")
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(page.getByText("Add a capital letter.")).toBeVisible()
    await expect(page.getByText("Add a symbol, like ! or #.")).toBeVisible()
    await expect(page.getByText("Add a lowercase letter.")).toBeHidden()
    await expect(page.getByLabel("Password")).toBeFocused()
    expect(sent).toBe(false)
  })

  test("its logo leads home, while the back link leads to the course", async ({
    page,
  }) => {
    await expect(
      page.getByRole("complementary").getByRole("link", { name: "LingoBlack" })
    ).toHaveAttribute("href", "/")
    await expect(
      page.locator("main").getByRole("link", { name: "Spanish Core 1000" })
    ).toHaveAttribute("href", "/courses/spanish-core-1000")
  })

  test("names the course that comes next", async ({ page }) => {
    await expect(page.getByRole("complementary")).toContainText(
      "Next, you'll learn your first words in Spanish Core 1000."
    )
  })

  test("says the rules up front, tied to the password field", async ({
    page,
  }) => {
    await expect(page.getByLabel("Password")).toHaveAccessibleDescription(
      /capital letter, a lowercase letter and a symbol/
    )
  })

  test("links to sign in, and sign in links back for the same course", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fstudy%2F/)

    await page.getByRole("link", { name: "Create an account" }).click()
    await expect(page).toHaveURL(
      (url) => `${url.pathname}${url.search}` === SIGNUP
    )
  })

  for (const theme of ["light", "dark"] as const) {
    test(`passes axe with its errors showing (${theme})`, async ({ page }) => {
      await page.evaluate((next) => {
        window.localStorage.setItem("theme", next)
      }, theme)
      await page.reload({ waitUntil: "networkidle" })
      await page.getByRole("button", { name: "Create account" }).click()
      await expect(page.getByLabel("Invite code")).toBeFocused()

      await expectNoViolations(page)
    })
  }
})

test.describe("an invite link", () => {
  test("fills in the code, which is sent with the sign-up", async ({
    page,
  }) => {
    await page.goto(`${SIGNUP}&invite=${INVITE}`, { waitUntil: "networkidle" })
    await expect(page.getByLabel("Invite code")).toHaveValue(INVITE)

    const request = page.waitForRequest("**/api/auth/sign-up/email")
    await page.getByLabel("Display name").fill("Ana")
    await page.getByLabel("Email address").fill("ana@example.com")
    await page.getByLabel("Password").fill("Correct-horse-battery")
    await termsBox(page).check()
    await page.getByRole("button", { name: "Create account" }).click()

    expect((await request).postDataJSON()).toMatchObject({ inviteCode: INVITE })
    await expect(page).toHaveURL(inCourse)
  })

  test("with no course, lands on the catalog welcome, and the code waits for the form", async ({
    page,
  }) => {
    // What db:create-invites prints, and what links already sent say.
    await page.goto(`/signup?invite=${INVITE}`, { waitUntil: "networkidle" })
    await expect(page).toHaveURL(/\/courses\?welcome=true$/)
    await expect(
      page.getByText("Your invite code is saved for step 2.")
    ).toBeVisible()

    await page.getByRole("link", { name: "Spanish Core 1000" }).click()
    await page
      .locator("main")
      .getByRole("link", { name: "Start learning", exact: true })
      .click()
    await expect(page).toHaveURL(/\/signup\?/)
    await expect(page.getByLabel("Invite code")).toHaveValue(INVITE)
  })

  test("keeps the code when the visitor goes to sign in and comes back", async ({
    page,
  }) => {
    await page.goto(`${SIGNUP}&invite=${INVITE}`, { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Sign in" }).click()
    await page.getByRole("link", { name: "Create an account" }).click()

    await expect(page).toHaveURL(/\/signup\?/)
    await expect(page.getByLabel("Invite code")).toHaveValue(INVITE)
  })

  for (const theme of ["light", "dark"] as const) {
    test(`passes axe with the code filled in (${theme})`, async ({ page }) => {
      await page.goto(SIGNUP, { waitUntil: "networkidle" })
      await page.evaluate((next) => {
        window.localStorage.setItem("theme", next)
      }, theme)
      await page.goto(`${SIGNUP}&invite=${INVITE}`, {
        waitUntil: "networkidle",
      })
      await expect(page.getByLabel("Invite code")).toHaveValue(INVITE)

      await expectNoViolations(page)
    })
  }
})

test.describe("an invite link whose code no longer works", () => {
  test.use({
    api: {
      signedOut: true,
      signUpRefusal: { status: 400, code: "INVITE_INVALID" },
    },
  })

  test("is not offered again after the API refuses it", async ({ page }) => {
    await page.goto(`${SIGNUP}&invite=${INVITE}`, { waitUntil: "networkidle" })
    await page.getByLabel("Display name").fill("Ana")
    await page.getByLabel("Email address").fill("ana@example.com")
    await page.getByLabel("Password").fill("Correct-horse-battery")
    await termsBox(page).check()
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByRole("alert")).toHaveText(
      "That invite code doesn't work. Check it against your invitation."
    )

    await page.getByRole("link", { name: "Sign in" }).click()
    await page.getByRole("link", { name: "Create an account" }).click()

    await expect(page).toHaveURL(/\/signup\?/)
    await expect(page.getByLabel("Invite code")).toHaveValue("")
  })
})

for (const [label, signUpRefusal, message] of [
  [
    "an email that already has an account",
    { status: 422, code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" },
    "That email already has an account. Sign in instead.",
  ],
  [
    "a password found in a breach",
    { status: 400, code: "PASSWORD_COMPROMISED" },
    "That password appeared in a data breach. Choose another one.",
  ],
  [
    "an invite code that doesn't work",
    { status: 400, code: "INVITE_INVALID" },
    "That invite code doesn't work. Check it against your invitation.",
  ],
  [
    "Terms the API does not accept",
    { status: 400, code: "TERMS_NOT_ACCEPTED" },
    "Check the box to accept the Terms of Service.",
  ],
  [
    "a name that passes for LingoBlack's",
    { status: 400, code: "NAME_RESERVED" },
    "That name is kept for the LingoBlack team. Choose another one.",
  ],
  [
    "a code this app does not know",
    { status: 500, code: "SOMETHING_NEW" },
    "Something went wrong. Try again.",
  ],
] as const) {
  test.describe(`sign up refused for ${label}`, () => {
    test.use({ api: { signedOut: true, signUpRefusal } })

    test("shows that reason and stays on the form", async ({ page }) => {
      await page.goto(SIGNUP, { waitUntil: "networkidle" })
      await fillSignUp(page, "Correct-horse-battery")
      await page.getByRole("button", { name: "Create account" }).click()

      await expect(page.getByRole("alert")).toHaveText(message)
      await expect(page).toHaveURL(/\/signup\?/)
    })
  })
}

test.describe("pages that need a learner", () => {
  for (const path of [
    "/dashboard",
    "/settings",
    "/profile",
    "/study/spanish-core-1000?mode=learn",
  ]) {
    test(`${path} sends a visitor to sign in, then back`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await expect(page).toHaveURL(/\/signin\?redirect=/)

      await fillSignIn(page)
      await page.getByRole("button", { name: "Sign in", exact: true }).click()

      await expect(page).toHaveURL(
        (url) => `${url.pathname}${url.search}` === path
      )
    })
  }

  test("Create an account on a bare /signin starts at the catalog", async ({
    page,
  }) => {
    await page.goto("/signin", { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Create an account" }).click()
    await expect(page).toHaveURL(/\/courses\?welcome=true$/)
    await expect(page.locator("main h1")).toHaveText("Welcome to LingoBlack!")
  })

  test("sends a visitor who signs up instead to pick a course first", async ({
    page,
  }) => {
    // The dashboard is not a course, so the account starts at the catalog (#198).
    await page.goto("/dashboard", { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Create an account" }).click()
    await expect(page).toHaveURL(/\/courses\?welcome=true$/)
  })

  test("keeps a course's return path when the visitor signs up instead", async ({
    page,
  }) => {
    const path = "/study/spanish-core-1000?mode=learn"
    await page.goto(path, { waitUntil: "networkidle" })
    await page.getByRole("link", { name: "Create an account" }).click()
    await expect(page).toHaveURL(
      /\/signup\?redirect=%2Fstudy%2Fspanish-core-1000%3Fmode%3Dlearn$/
    )
  })

  test("ignores a return path on another site", async ({ page }) => {
    await page.goto("/signin?redirect=//example.com/x", {
      waitUntil: "networkidle",
    })
    await fillSignIn(page)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    await expect(page).toHaveURL(/localhost|127\.0\.0\.1/)
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  // Every public page: marketing, legal, the catalog and the forms (#113, #174).
  for (const path of [
    "/about",
    "/blog",
    "/code-of-conduct",
    "/community",
    "/contact",
    "/pricing",
    "/privacy",
    "/terms",
    "/courses",
    "/courses/spanish-core-1000",
    "/signin",
  ]) {
    test(`${path} stays open to a visitor`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })

      await expect(page).toHaveURL((url) => url.pathname === path)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    })
  }

  test("/signup stays open to a visitor who comes from a course", async ({
    page,
  }) => {
    await page.goto(SIGNUP, { waitUntil: "networkidle" })

    await expect(page).toHaveURL((url) => url.pathname === "/signup")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  })

  // Every account starts from a course (#198).
  for (const [label, path] of [
    ["no course", "/signup"],
    ["a return path that is not a course", "/signup?redirect=%2Fdashboard"],
    [
      "a course that does not exist",
      "/signup?redirect=%2Fstudy%2Fnope%3Fmode%3Dlearn",
    ],
  ] as const) {
    test(`/signup with ${label} sends a visitor to the catalog welcome`, async ({
      page,
    }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      await expect(page).toHaveURL(/\/courses\?welcome=true$/)
      await expect(page.locator("main h1")).toHaveText("Welcome to LingoBlack!")
    })
  }

  test("the homepage stays open and offers to sign in", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" })

    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Sign in" }).first()
    ).toBeVisible()
  })
})

test.describe("a signed-in learner", () => {
  test.use({ api: { signedOut: false } })

  for (const path of ["/signin", "/signup"]) {
    test(`skips ${path} and goes to the dashboard`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })

      await expect(page).toHaveURL(/\/dashboard$/)
    })
  }

  test("can still open the homepage, with the account menu", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" })

    await expect(page).toHaveURL(/\/$/)
    await expect(
      page
        .getByRole("banner")
        .getByRole("button", { name: "Account menu, Ana" })
        .first()
    ).toBeVisible()
  })
})

test.describe("a session that ends while the learner is in the app", () => {
  test.use({ api: { signedOut: false, sessionEnds: true } })

  test("sends them to sign in, then back to where they were", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "networkidle" })

    await expect(page).toHaveURL(/\/signin\?redirect=%2Fdashboard/)
    await expect(page.getByRole("heading", { name: "Welcome!" })).toBeVisible()
  })

  test("forgets what was cached for them, such as their Added marks", async ({
    page,
  }) => {
    await page.goto("/courses", { waitUntil: "networkidle" })
    await expect(
      page.locator("main li", { hasText: "Spanish Core 1000" })
    ).toContainText("Added")

    // In the app, without a reload, so the cache stays: the dashboard's
    // request answers UNAUTHORIZED.
    await page.evaluate(() => {
      history.pushState(null, "", "/dashboard")
      dispatchEvent(new PopStateEvent("popstate"))
    })
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fdashboard/)

    // Back in the same tab: the catalog is the visitor's, not the cached one.
    await page.goBack()

    await expect(page).toHaveURL(/\/courses$/)
    await expect(page.locator("main li")).toHaveCount(4)
    await expect(page.locator("main")).not.toContainText("Added")
  })
})

test.describe("signing out", () => {
  test.use({ api: { signedOut: false } })

  test("ends the session, lands on the homepage, and locks the app", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "networkidle" })
    const signOut = page.waitForRequest("**/api/auth/sign-out")

    await page
      .getByRole("button", { name: /^Account menu, Ana/ })
      .filter({ visible: true })
      .click()
    await page.getByRole("menuitem", { name: "Sign out" }).click()

    expect((await signOut).method()).toBe("POST")
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Sign in" }).first()
    ).toBeVisible()

    await page.goto("/dashboard", { waitUntil: "networkidle" })
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fdashboard/)
  })

  test("clears what the browser kept for the learner, and keeps the theme (#401)", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "networkidle" })
    await page.evaluate(() => {
      localStorage.setItem("lingoblack.mnemonic-choice", '{"casa":"m1"}')
      localStorage.setItem("lingoblack.next-course-dismissed", '["spanish"]')
      localStorage.setItem("theme", "dark")
    })

    await page
      .getByRole("button", { name: /^Account menu, Ana/ })
      .filter({ visible: true })
      .click()
    await page.getByRole("menuitem", { name: "Sign out" }).click()

    await expect(page).toHaveURL(/\/$/)
    await expect
      .poll(() => page.evaluate(() => Object.keys(localStorage).sort()))
      .toEqual(["theme"])
  })

  test("from the homepage's header, stays on the homepage signed out (#292)", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    const signOut = page.waitForRequest("**/api/auth/sign-out")

    await page
      .getByRole("banner")
      .getByRole("button", { name: /^Account menu, Ana/ })
      .filter({ visible: true })
      .click()
    await page.getByRole("menuitem", { name: "Sign out" }).click()

    expect((await signOut).method()).toBe("POST")
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Sign in" }).first()
    ).toBeVisible()
    // The hero's button becomes a visitor's again.
    await expect(
      page.getByRole("link", { name: "Pick your first course" }).first()
    ).toBeVisible()
  })
})
