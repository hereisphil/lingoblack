import type { CourseSummary } from "@workspace/schemas/api/courses"
import { dashboardPreviews } from "../src/routes/_app/-components/dashboard-previews"
import {
  signInPreviewNames,
  signUpPreviewNames,
} from "../src/routes/_auth/-components/auth-previews"
import { expect, test } from "./api"
import { demoSteps, openHomeAt } from "./home"

/**
 * With long, CJK and RTL text, nothing scrolls sideways and the dashboard's
 * main button stays on the first screen (docs/i18n.md, section 8).
 */
const modes = ["long", "cjk", "rtl"] as const
const themes = ["light", "dark"] as const

/** Representative widths: narrow phone, common phone, tablet, desktop. */
const sizes = [
  { width: 320, height: 568, fold: true },
  { width: 375, height: 667, fold: true },
  { width: 768, height: 1024, fold: true },
  { width: 1440, height: 900, fold: true },
] as const

/** Study screens with the most text: a prompt, a revealed answer, a mnemonic with its arrows, a listening, a picture and a choice card. */
const study = "/study/spanish-core-1000?mode=learn"
const studyPaths = [
  study,
  `${study}&preview=long-revealed`,
  // Four outcome choices: one row on a wide screen, with the question beside them (#291).
  `${study}&preview=revealed`,
  `${study}&preview=mnemonic-image`,
  `${study}&preview=meet`,
  `${study}&preview=meet-last`,
  `${study}&preview=practice-first`,
  `${study}&preview=listening`,
  `${study}&preview=listening-flipped`,
  // A production card (#247): the hint sentence and French's three rows of accent keys.
  `${study}&preview=production-hint`,
  `${study}&preview=production-french`,
  // A picture card (#248): the picture with its question, then the word.
  `${study}&preview=picture`,
  `${study}&preview=picture-flipped`,
  // A choice card (#137): four short options two to a row, and four long phrases that wrap.
  `${study}&preview=choice`,
  `${study}&preview=choice-long`,
  // The summary's Learn 5 more, with its line under the buttons (#258).
  `${study}&preview=complete-learn-more`,
  // Focus mode's header (#290): Sound and Leave focus, with a long title beside them.
  `${study}&preview=focus-mode`,
]

/** The session's two-column sizes (#291): the smallest it promises, and focus mode's full screen (#290). */
const studySizes = [
  ...sizes,
  { width: 1280, height: 800, fold: true },
  { width: 1920, height: 1080, fold: true },
] as const

/** From here the session is two columns, and its main action must be on the first screen. */
const WIDE_PX = 1280

/** All of it, give or take a rounded pixel: Chromium 160 moves the sticky dock by whole pixels, so it can sit 0.4 px low. */
const ON_SCREEN = 0.99

test.describe("study session pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const mode of modes) {
    for (const path of studyPaths) {
      for (const { width, height } of studySizes) {
        test(`${mode} ${width}x${height} ${path}`, async ({ page }) => {
          await page.setViewportSize({ width, height })
          await page.goto(`${path}&pseudo=${mode}`, {
            waitUntil: "load",
          })
          await expect(page.locator("main")).toBeVisible()

          const pageWidth = await page.evaluate(
            () => document.documentElement.scrollWidth
          )
          expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
            width
          )

          if (width < WIDE_PX) return
          // Dev builds' preview switcher sits above the session; a learner never sees it.
          await page.locator("[data-dev-only]").evaluateAll((elements) => {
            for (const element of elements) element.remove()
          })
          // The dock holds the next step when there is one. Otherwise it is the session's last button: Reveal, Flip, or the summary's.
          const dock = page.locator("main ~ [role=group]")
          const action =
            (await dock.count()) > 0
              ? dock
              : page.locator("main").getByRole("button").last()
          await expect(
            action,
            "main action off the first screen"
          ).toBeInViewport({ ratio: ON_SCREEN })
        })
      }
    }
  }
})

test.describe("dashboard pseudo-localization", () => {
  // The sizes are set here, so one browser project is enough.
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const mode of modes) {
    for (const theme of themes) {
      for (const { width, height, fold } of sizes) {
        test(`${mode} ${theme} ${width}x${height}`, async ({ page }) => {
          await page.addInitScript((nextTheme) => {
            window.localStorage.setItem("theme", nextTheme)
          }, theme)
          await page.setViewportSize({ width, height })
          await page.goto(`/dashboard?pseudo=${mode}`, {
            waitUntil: "load",
          })
          const mainButton = page
            .locator("section[aria-labelledby=study-hero-heading] a")
            .first()
          await expect(mainButton).toBeVisible()

          const pageWidth = await page.evaluate(
            () => document.documentElement.scrollWidth
          )
          expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
            width
          )

          if (fold) {
            const box = await mainButton.boundingBox()
            expect(
              box?.y ?? Number.POSITIVE_INFINITY,
              "the main button starts below the first screen"
            ).toBeLessThan(height)
            expect(
              (box?.y ?? 0) + (box?.height ?? 0),
              "the main button is cut off by the first screen"
            ).toBeLessThanOrEqual(height)
          }
        })
      }
    }
  }
})

// A finished course (#179): its main link is the next course, or Start review.
const finishedCourse: CourseSummary = {
  ...dashboardPreviews.finished.metrics.courses[0]!,
  answerLanguage: "en",
}
// With nothing waiting there is no main action on purpose, so its link keeps
// the issue's 375 px floor: at 320 px, 1.5 times longer text pushes it below.
const finishedStates = [
  {
    name: "nothing waiting",
    dueCount: 0,
    link: "See the next course, Spanish at the Table",
    foldFrom: 375,
  },
  {
    name: "reviews waiting",
    dueCount: 24,
    link: /^Start review/,
    foldFrom: 0,
  },
] as const

test.describe("finished course pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const { name, dueCount, link, foldFrom } of finishedStates) {
    test.describe(name, () => {
      test.use({
        api: {
          courses: [{ ...finishedCourse, dueCount }],
          catalog: dashboardPreviews.finished.catalog ?? [],
        },
      })

      for (const mode of modes) {
        for (const { width, height } of sizes) {
          test(`${mode} ${width}x${height}`, async ({ page }) => {
            await page.setViewportSize({ width, height })
            await page.goto(`/dashboard?pseudo=${mode}`, { waitUntil: "load" })
            const mainLink = page
              .locator("section[aria-labelledby=study-hero-heading]")
              .getByRole("link", { name: link })
            await expect(mainLink).toBeVisible()

            const pageWidth = await page.evaluate(
              () => document.documentElement.scrollWidth
            )
            expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
              width
            )
            if (width < foldFrom) return
            const box = await mainLink.boundingBox()
            expect(
              (box?.y ?? 0) + (box?.height ?? 0),
              "the main link is cut off by the first screen"
            ).toBeLessThanOrEqual(height)
          })
        }
      }
    })
  }
})

test.describe("catalog pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  // Signed out and in: the marketing frame and the app's around the same list.
  for (const signedOut of [true, false]) {
    test.describe(signedOut ? "visitor" : "learner", () => {
      test.use({ api: { signedOut } })

      for (const mode of modes) {
        for (const { width, height } of sizes) {
          test(`${mode} ${width}x${height}`, async ({ page }) => {
            await page.setViewportSize({ width, height })
            // The list, and the overview with its longest title, words and credit.
            for (const path of [
              "/courses?preview=long-text",
              "/courses/german-a1?preview=long-text",
              "/courses/spanish-core-1000?preview=added",
            ]) {
              await page.goto(`${path}&pseudo=${mode}`, {
                waitUntil: "load",
              })
              await expect(page.locator("main h1")).toBeVisible()

              const pageWidth = await page.evaluate(
                () => document.documentElement.scrollWidth
              )
              expect(pageWidth, `${path} scrolls sideways`).toBeLessThanOrEqual(
                width
              )
            }
          })
        }
      }
    })
  }
})

test.describe("profile pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const mode of modes) {
    for (const { width, height } of sizes) {
      test(`${mode} ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.goto(`/profile?pseudo=${mode}`, { waitUntil: "load" })
        // The longest copy: every field error on both forms. Scoped by section,
        // since pseudo text renames the buttons and other forms share the page.
        await page.locator("#name").fill("")
        await page
          .locator("section[aria-labelledby=name-heading] button[type=submit]")
          .click()
        await page
          .locator(
            "section[aria-labelledby=password-heading] button[type=submit]"
          )
          .click()
        await expect(page.locator("#name-error")).toBeVisible()
        await expect(page.locator("#newPassword-error")).toBeVisible()

        const pageWidth = await page.evaluate(
          () => document.documentElement.scrollWidth
        )
        expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
          width
        )
      })
    }
  }
})

test.describe("settings pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")

  for (const mode of modes) {
    for (const { width, height } of sizes) {
      test(`${mode} ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.goto(`/settings?pseudo=${mode}`, { waitUntil: "load" })
        // The longest copy: auto-play off adds a line, Classroom mode off has its own, and both say Saved.
        for (const heading of ["auto-play-heading", "classroom-mode-heading"]) {
          await page
            .locator(`input[role=switch][aria-labelledby=${heading}]`)
            .focus()
          await page.keyboard.press("Space")
          await expect(
            page.locator(`section[aria-labelledby=${heading}] [role=status]`)
          ).not.toBeEmpty()
        }

        const pageWidth = await page.evaluate(
          () => document.documentElement.scrollWidth
        )
        expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
          width
        )
      })
    }
  }
})

test.describe("course settings pseudo-localization (#315)", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")
  test.use({
    api: {
      courseSettings: {
        // The longest copy: every card its own, with a reset button beside its note.
        "spanish-core-1000": {
          newWordsPerDay: 20,
          autoPlay: false,
          desiredRetention: 0.95,
        },
      },
    },
  })

  for (const mode of modes) {
    for (const { width, height } of sizes) {
      test(`${mode} ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.goto(`/settings/spanish-core-1000?pseudo=${mode}`, {
          waitUntil: "load",
        })
        await expect(page.locator("#retention-source")).not.toBeEmpty()

        const pageWidth = await page.evaluate(
          () => document.documentElement.scrollWidth
        )
        expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
          width
        )
      })
    }
  }
})

// Sign-up and sign-in (#293): the hero side and the form, as a visitor sees them, in every state.
const authRedirect = `redirect=${encodeURIComponent(study)}`
const authPaths = [
  `/signup?${authRedirect}`,
  ...signUpPreviewNames.map(
    (name) => `/signup?${authRedirect}&preview=${name}`
  ),
  `/signin?${authRedirect}`,
  ...signInPreviewNames.map(
    (name) => `/signin?${authRedirect}&preview=${name}`
  ),
  // Confirming an email and resetting a password (#175).
  `/check-inbox?${authRedirect}`,
  `/forgot-password?${authRedirect}`,
  "/reset-password?token=e2e-token",
  "/reset-password?error=INVALID_TOKEN",
  `/email-confirmed?${authRedirect}&error=TOKEN_EXPIRED`,
]

test.describe("auth pseudo-localization", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")
  test.use({ api: { signedOut: true } })

  for (const mode of modes) {
    for (const path of authPaths) {
      for (const { width, height } of [
        ...sizes,
        { width: 1024, height: 768, fold: true },
      ]) {
        test(`${mode} ${width}x${height} ${path}`, async ({ page }) => {
          await page.setViewportSize({ width, height })
          await page.goto(`${path}&pseudo=${mode}`, { waitUntil: "load" })
          // Every auth page has its heading; not all have a form (#175).
          await expect(page.locator("main h1")).toBeVisible()

          const pageWidth = await page.evaluate(
            () => document.documentElement.scrollWidth
          )
          expect(pageWidth, "the page scrolls sideways").toBeLessThanOrEqual(
            width
          )
        })
      }
    }
  }
})

test.describe("homepage pseudo-localization (#292)", () => {
  test.skip(({ isMobile }) => isMobile, "Runs once, in the desktop project.")
  test.use({ api: { signedOut: true } })

  for (const mode of modes) {
    for (const { width, height } of sizes) {
      test(`${mode} ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        for (const step of demoSteps) {
          await openHomeAt(page, step, `?pseudo=${mode}`)
          const pageWidth = await page.evaluate(
            () => document.documentElement.scrollWidth
          )
          expect(
            pageWidth,
            `the demo at ${step} scrolls sideways`
          ).toBeLessThanOrEqual(width)
        }
      })
    }
  }
})
