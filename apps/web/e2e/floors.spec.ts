import type { Page } from "@playwright/test"
import { expect, test } from "./api"
import { previewNames } from "../src/routes/_app/-components/dashboard-previews"
import {
  signInPreviewNames,
  signUpPreviewNames,
} from "../src/routes/_auth/-components/auth-previews"
import { catalogPreviewNames } from "../src/routes/_catalog/-components/catalog-previews"
import { overviewPreviewNames } from "../src/routes/_catalog/-components/overview-previews"
import { studyPreviewNames } from "../src/routes/_session/-components/study-previews"
import { DASHBOARD, openFeedback, SESSION } from "./feedback"
import { demoSteps, openAccountMenu, openHomeAt } from "./home"

/**
 * Design floors lint can't see (.cursor/rules/ui-design.mdc), measured on every `?preview=` state at desktop width
 * (1280 px, where the study session has two columns, #291) and 375 px.
 */
const study = "/study/spanish-core-1000?mode=learn"
const paths = [
  "/dashboard",
  ...previewNames.map((name) => `/dashboard?preview=${name}`),
  study,
  ...studyPreviewNames.map((name) => `${study}&preview=${name}`),
  // Signed in, so the app's frame: the marketing frame has not had its design pass.
  "/courses",
  "/courses?language=ja",
  ...catalogPreviewNames.map((name) => `/courses?preview=${name}`),
  "/courses/spanish-core-1000",
  ...overviewPreviewNames.map(
    (name) => `/courses/spanish-core-1000?preview=${name}`
  ),
  "/profile",
  "/settings",
  "/settings/spanish-core-1000",
]

/** Sign-up and sign-in since their design pass (#293), as a visitor sees them. */
const signUp = `/signup?redirect=${encodeURIComponent(study)}`
const signIn = `/signin?redirect=${encodeURIComponent(study)}`
const authPaths = [
  signUp,
  ...signUpPreviewNames.map((name) => `${signUp}&preview=${name}`),
  // No course: the hero side's general version.
  "/signup?preview=invite-invalid",
  signIn,
  ...signInPreviewNames.map((name) => `${signIn}&preview=${name}`),
]

/** Study states with two columns on a wide screen (#291). */
const wideStudyPreviews = [
  "meet",
  "revealed",
  "wrong",
  "long-revealed",
  "mnemonic-image",
  "mnemonic-none",
  "focus-mode",
] as const

const MIN_TEXT_PX = 14
const MIN_TARGET_PX = 44

/** Words the product no longer says, and what it says now (ui-design.mdc, Copy). */
const retiredWords = {
  deck: "course",
  decks: "courses",
  due: "to review",
  mastered: "learned",
  retention: "reviews remembered",
  streak: "days of study",
}

type Findings = {
  smallText: string[]
  smallTargets: string[]
  uppercase: string[]
  retired: string[]
  emDashes: string[]
}

async function measure(page: Page): Promise<Findings> {
  return page.evaluate(
    ({ minText, minTarget, retired }) => {
      const isShown = (element: Element): boolean => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          box.width > 1 &&
          box.height > 1 &&
          element.closest("[data-dev-only], .sr-only") === null &&
          element.closest("details:not([open]) > :not(summary)") === null
        )
      }
      const short = (text: string): string => text.trim().slice(0, 40)

      const findings: Findings = {
        smallText: [],
        smallTargets: [],
        uppercase: [],
        retired: [],
        emDashes: [],
      }
      const retiredPattern = new RegExp(`\\b(${retired.join("|")})\\b`, "i")

      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT
      )
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        const text = node.nodeValue ?? ""
        if (parent === null || text.trim() === "" || !isShown(parent)) {
          continue
        }
        const style = getComputedStyle(parent)
        const size = Number.parseFloat(style.fontSize)
        if (size < minText) {
          findings.smallText.push(`"${short(text)}" is ${size} px`)
        }
        if (style.textTransform === "uppercase") {
          findings.uppercase.push(`"${short(text)}"`)
        }
        // Words in a course's own language are content, not our copy: they carry `lang`.
        if (parent.closest("body [lang]") !== null) {
          continue
        }
        if (retiredPattern.test(text)) {
          findings.retired.push(`"${short(text)}"`)
        }
        if (text.includes("—")) {
          findings.emDashes.push(`"${short(text)}"`)
        }
      }

      const controls = document.querySelectorAll(
        "a, button, summary, input, select, textarea, [role=button], [role=menuitem]"
      )
      for (const control of controls) {
        // A link inside a sentence is exempt, as in WCAG 2.5.8.
        if (!isShown(control) || control.closest("p") !== null) {
          continue
        }
        // A box inside its label is as tall as the label: the whole row is the target (ConsentField).
        const target = control.closest("label") ?? control
        const height = target.getBoundingClientRect().height
        if (height < minTarget - 0.5) {
          const name =
            control.textContent.trim() ||
            control.getAttribute("aria-label") ||
            control.tagName.toLowerCase()
          findings.smallTargets.push(
            `"${short(name)}" is ${Math.round(height)} px tall`
          )
        }
      }
      return findings
    },
    {
      minText: MIN_TEXT_PX,
      minTarget: MIN_TARGET_PX,
      retired: Object.keys(retiredWords),
    }
  )
}

async function expectFloors(page: Page): Promise<void> {
  const findings = await measure(page)
  expect.soft(findings.smallText, `text under ${MIN_TEXT_PX} px`).toEqual([])
  expect
    .soft(findings.smallTargets, `targets under ${MIN_TARGET_PX} px tall`)
    .toEqual([])
  expect
    .soft(findings.uppercase, "labels in capitals: use sentence case")
    .toEqual([])
  expect
    .soft(
      findings.retired,
      `retired words: say ${JSON.stringify(retiredWords)}`
    )
    .toEqual([])
  expect.soft(findings.emDashes, "em dashes in copy").toEqual([])
}

test.describe("design floors", () => {
  for (const path of paths) {
    test(path, async ({ page }) => {
      await page.goto(path, { waitUntil: "load" })
      await expect(page.locator("main")).toBeVisible()
      await expectFloors(page)
    })
  }

  // "Your progress" is closed by default, so its numbers and table need their own pass.
  test("/dashboard with Your progress open", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "networkidle" })
    await page
      .locator("section[aria-labelledby=progress-heading] summary")
      .click()
    await expectFloors(page)
  })

  // The two-column session at focus mode's full screen (#290, #291): a word met, revealed, missed, and without a mnemonic.
  for (const name of wideStudyPreviews) {
    test(`${study}&preview=${name} at 1920x1080`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, "A desktop size.")
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto(`${study}&preview=${name}`, { waitUntil: "load" })
      await expect(page.locator("main")).toBeVisible()
      await expectFloors(page)
    })
  }

  // A dialog is no route of its own (#243).
  for (const path of [DASHBOARD, SESSION]) {
    test(`${path} with Send feedback open`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" })
      const dialog = await openFeedback(page)
      await dialog.getByText("Okay", { exact: true }).click()
      await expectFloors(page)
    })
  }
})

test.describe("design floors, signed out", () => {
  test.use({ api: { signedOut: true } })

  for (const path of authPaths) {
    test(path, async ({ page }) => {
      await page.goto(path, { waitUntil: "load" })
      await expect(page.locator("main form")).toBeVisible()
      await expectFloors(page)
    })
  }

  // The two-column frame keeps the main button on the first screen (#293). On a phone the
  // sign-up form is longer than a screen: ui-design.mdc, "Layout", has the exception.
  for (const { width, height } of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    for (const [path, button] of [
      [signUp, "Create account"],
      [signIn, "Sign in"],
    ] as const) {
      test(`${path}: ${button} on the first screen at ${width}x${height}`, async ({
        page,
        isMobile,
      }) => {
        test.skip(isMobile, "A desktop size.")
        await page.setViewportSize({ width, height })
        await page.goto(path, { waitUntil: "load" })
        await expect(
          page.getByRole("button", { name: button, exact: true })
        ).toBeInViewport({ ratio: 1 })
      })
    }
  }
})

test.describe("design floors, homepage (#292)", () => {
  test.describe("visitor", () => {
    test.use({ api: { signedOut: true } })

    // Each step of the demo card, since the steps not shown are measured as hidden.
    for (const step of demoSteps) {
      test(`/ with the demo at ${step}`, async ({ page }) => {
        await openHomeAt(page, step)
        await expectFloors(page)
      })
    }
  })

  test("/ signed in, with the account menu open", async ({ page }) => {
    await openHomeAt(page, "meet")
    await openAccountMenu(page)
    await expectFloors(page)
  })
})
