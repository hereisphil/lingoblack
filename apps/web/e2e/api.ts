import { test as base, type BrowserContext } from "@playwright/test"
import type { CatalogCourse } from "@workspace/schemas/api/catalog"
import {
  NO_COURSE_SETTINGS,
  withCourseSettings,
  type CourseSettings,
} from "@workspace/schemas/api/course-settings"
import type { CourseSummary } from "@workspace/schemas/api/courses"
import type { ApiErrorCode } from "@workspace/schemas/api/error"
import { createProgress } from "@workspace/core/srs/progress"
import {
  sessionCards,
  summarizeCourseProgress,
} from "@workspace/core/study/course-progress"
import { choiceDistractors } from "@workspace/core/study/choice"
import type { SubmitFeedbackRequest } from "@workspace/schemas/api/feedback"
import type { StudyHistoryData } from "@workspace/schemas/api/history"
import {
  DEFAULT_LEARNER_SETTINGS,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
import {
  CHOICE_DISTRACTOR_POOL,
  type StudySession,
} from "@workspace/schemas/api/study"
import type { ReviewSubmission } from "@workspace/schemas/srs/review"
import { addDays, localDateKey } from "../src/lib/dates"
import {
  dashboardPreviews,
  hoursAgo,
} from "../src/routes/_app/-components/dashboard-previews"
import { catalogPreviews } from "../src/routes/_catalog/-components/catalog-previews"
import { overviewPreviews } from "../src/routes/_catalog/-components/overview-previews"
import { spanishLearnSession } from "../src/routes/_session/-components/study-fixture"

/**
 * Stands in for `apps/api` in the browser: no D1, no Worker, no shared state.
 * Specs import `test` from here; `test.use({ api })` changes its answers.
 */

/** The dashboard preview's numbers: four courses and a week, with counts that exercise its states. */
const seed = dashboardPreviews.default.metrics

const courses: CourseSummary[] = seed.courses.map((course) => ({
  ...course,
  answerLanguage: "en",
}))

/** A week with a goal day, partial days and a day off, oldest first. */
export function history(): StudyHistoryData {
  const { dailyGoal, daysOfStudy, progressTrends } = seed
  // Dated where the browser is, when asked: a run can cross midnight.
  const today = new Date()
  const last = dailyGoal.days.length - 1
  return {
    dailyGoal: dailyGoal.target,
    days: dailyGoal.days.map(({ cardsStudied }, index) => ({
      date: localDateKey(addDays(today, index - last)),
      wordsStudied: cardsStudied,
    })),
    daysOfStudy,
    retentionPercent: progressTrends.retentionPercent,
    newWordsThisMonth: progressTrends.newCardsThisMonth,
    reviewBudget: { remaining: 1_000, resetsAt: null },
    spelling: progressTrends.spelling,
  }
}

/** Seven courses in two learning languages, so the Studying menu shows. */
export function manyCourses(): CourseSummary[] {
  return ["es", "es", "es", "de", "de", "de", "de"].map(
    (learningLanguage, index) => ({
      ...courses[0],
      courseId: `course-${index}`,
      title: `Course ${index}`,
      learningLanguage,
    })
  )
}

const moreTerms = [
  ["agua", "water", "/ˈaɣwa/"],
  ["libro", "book", "/ˈliβɾo/"],
  ["perro", "dog", "/ˈpero/"],
  ["mesa", "table", "/ˈmesa/"],
  ["sol", "sun", "/sol/"],
  ["luna", "moon", "/ˈluna/"],
  ["pan", "bread", "/pan/"],
  ["leche", "milk", "/ˈletʃe/"],
  ["calle", "street", "/ˈkaʎe/"],
  ["tren", "train", "/tɾen/"],
] as const

/** Words 6 and on of Spanish Core 1000, new to the learner, for `moreWords`. */
function moreSpanishWords(count: number): StudySession["cards"] {
  return moreTerms.slice(0, count).map(([term, answer, phonetic]) => ({
    cardId: `es-${term}`,
    term,
    partOfSpeech: "noun",
    answers: [answer],
    phonetic,
    example: {
      text: `Me gusta: ${term}.`,
      translation: `I like it: ${answer}.`,
    },
    progress: createProgress(`es-${term}`, new Date()),
  }))
}

export type ApiStub = {
  /**
   * A learner with no courses yet. The dashboard starts empty and lists what
   * they add, by button or by a first saved review, as `apps/api` does.
   */
  newLearner?: boolean
  /** Replaces the published courses `GET /api/catalog` answers. */
  catalog?: CatalogCourse[]
  /** Answers `GET /api/catalog` with a server error. */
  catalogFail?: boolean
  /** Replaces the courses `GET /api/courses` answers. */
  courses?: CourseSummary[]
  /** Answers `GET /api/courses` with a server error. */
  coursesFail?: boolean
  /** Answers `GET /api/courses` with an HTML page and a 200, as staging once did (#165). */
  coursesHtml?: boolean
  /** Replaces what `GET /api/history` answers. */
  history?: Partial<StudyHistoryData>
  /** A review session has the Spanish words due, each answered right before, so any exercise can test them (#245). */
  reviewsDue?: boolean
  /** With `reviewsDue`, each word also has wrong options to pick from, as `apps/api` sends them (#137). */
  choices?: boolean
  /**
   * Words after the fixture's five (#258). Learned words are remembered: a day is those five,
   * `extra` adds the next unseen ones, and `newLeft` counts the rest, as `apps/api` does.
   */
  moreWords?: number
  /** With `moreWords`, how many new words make a day. The fixture's five otherwise. */
  wordsADay?: number
  /** Answers `POST /api/reviews` with a server error. */
  reviewsFail?: boolean
  /** Saves the first `POST /api/reviews` and never answers it, as when the page is left before the answer comes (#387). */
  reviewsUnansweredOnce?: boolean
  /**
   * Saves this many reviews, then refuses the rest with the daily limit's
   * `429 RATE_LIMITED`, as `apps/api` does past `REVIEW_BUDGET` (#231).
   */
  reviewLimitAfter?: number
  /** The daily limit's `Retry-After`, in seconds. Past it, `reviewLimitAfter` saves again. Nine hours by default. */
  reviewLimitResetsAfter?: number
  /** Refuses the first `POST /api/reviews` with the minute's `429`, `Retry-After: 1`, then saves (#231). */
  reviewsBusyOnce?: boolean
  /**
   * The day's reviews are used up until this many ms after the page opens;
   * then `GET /api/history` answers a whole budget, as `apps/api` does (#231).
   */
  limitResetsIn?: number
  /** Answers `POST /api/feedback` with a server error. */
  feedbackFail?: boolean
  /** What `GET /api/settings` answers before any save. The defaults otherwise (#249). */
  settings?: Partial<LearnerSettings>
  /** Answers `PUT /api/settings` with a server error. */
  settingsFail?: boolean
  /** What `GET /api/courses/:courseId/settings` answers before any save, by course (#315). */
  courseSettings?: Record<string, Partial<CourseSettings>>
  /** Answers `PUT /api/courses/:courseId/settings` with a server error. */
  courseSettingsFail?: boolean
  /** Starts signed out: `GET /api/auth/get-session` answers `null`. */
  signedOut?: boolean
  /** The session ends: `GET /api/courses` answers UNAUTHORIZED, as the API does. */
  sessionEnds?: boolean
  /**
   * Another learner signs in from another tab just before the first review
   * saves. The session is theirs from then on.
   */
  otherLearnerSignsIn?: boolean
  /** Refuses `POST /api/auth/sign-in/email` the way Better Auth does. */
  signInRefusal?: AuthRefusal
  /** Refuses `POST /api/auth/sign-up/email` the way Better Auth does. */
  signUpRefusal?: AuthRefusal
  /** Account emails on (#175): sign-up opens no session; the emailed link does. */
  accountEmails?: boolean
  /** Refuses `POST /api/auth/reset-password` the way Better Auth does (#175). */
  resetRefusal?: AuthRefusal
  /** Refuses `POST /api/auth/update-user`, the profile page's rename (#244). */
  renameRefusal?: AuthRefusal
  /** Refuses `POST /api/auth/change-password` (#244). */
  changePasswordRefusal?: AuthRefusal
  /** Refuses `POST /api/auth/revoke-other-sessions`, the profile's "Sign out everywhere else". */
  signOutOthersRefusal?: AuthRefusal
  /** Google's keys are set: `/api/auth/sign-in-methods` says so (#107). */
  google?: boolean
  /** Starting the trip to Google opens a session, as coming back from Google does (#387). */
  googleSignsIn?: boolean
  /** How the learner signs in, as `/api/auth/list-accounts` answers. `credential` alone otherwise. */
  providers?: string[]
  /** The learner's passkeys, as `/api/auth/passkey/list-user-passkeys` answers. None otherwise. */
  passkeys?: { id: string; name?: string | null; createdAt: string }[]
  /** Refuses `POST /api/auth/passkey/delete-passkey` (#402). */
  removePasskeyRefusal?: AuthRefusal
  /** Refuses `POST /api/auth/link-social`, the profile's "Connect Google" (#402). */
  connectGoogleRefusal?: AuthRefusal
}

/** A settings save as the page sends it: the settings, and who the page showed them for (#396). */
type Saved<T> = T & { learnerId?: string }

/** A request the profile page sent to change the account (#244). */
export type AccountChange = { path: string; body: unknown }

/** Where the stand-in sends the learner "to Google" (#107). Never Google itself. */
export const GOOGLE_STAND_IN = "https://accounts.google.com/o/oauth2/v2/auth"

/** A Better Auth refusal: its status and, when it sends one, its code. */
export type AuthRefusal = { status: number; code?: string }

/** Better Auth's body for a refusal. Its 429 carries a message and no code. */
function refusal({ status, code }: AuthRefusal): {
  status: number
  json: { message: string; code?: string }
} {
  return {
    status,
    json: { message: "Not shown to learners", ...(code && { code }) },
  }
}

/** An error as `apps/api` sends it: a status and a stable code (`apps/api/src/lib/errors.ts`). */
function apiError(
  status: number,
  code: ApiErrorCode
): { status: number; json: { error: { code: ApiErrorCode } } } {
  return { status, json: { error: { code } } }
}

/** Progress for a word learned a few days ago and due now: in review, so `pickExercise` may test it any way. */
const dueForReview = {
  state: "review",
  due: hoursAgo(1),
  lastReview: hoursAgo(73),
  stability: 3,
  stabilityFast: 3,
  difficulty: 5,
  reps: 3,
  lapses: 0,
  learningStep: 0,
  scheduledDays: 3,
} as const

/** The learner every spec is signed in as, unless it starts signed out. */
const learner = {
  id: "usr_e2e_01",
  name: "Ana",
  email: "ana@example.com",
  emailVerified: false,
  image: null,
  uiLocale: "en",
  createdAt: "2026-11-20T15:00:00.000Z",
  updatedAt: "2026-11-20T15:00:00.000Z",
}

/** Who signs in from another tab when `otherLearnerSignsIn` is set. */
const otherLearner = {
  ...learner,
  id: "usr_e2e_02",
  name: "Bea",
  email: "bea@example.com",
}

/** What Better Auth answers when it signs a learner in or up. */
const signedIn = { json: { token: "e2e-session-token", user: learner } }

/** `GET /api/auth/get-session` for a signed-in learner. */
const session = {
  json: {
    session: {
      id: "ses_e2e_01",
      userId: learner.id,
      token: "e2e-session-token",
    },
    user: learner,
  },
}

/**
 * Answers every `/api/*` request the app makes, for every tab of the test's
 * browser: two tabs share one stand-in, as they share one real API (#396).
 */
async function stubApi(
  tabs: BrowserContext,
  stub: ApiStub,
  reviews: ReviewSubmission[],
  learnerIds: (string | undefined)[],
  accountChanges: AccountChange[],
  feedback: SubmitFeedbackRequest[],
  sentSettings: LearnerSettings[],
  sentCourseSettings: SentCourseSettings[]
): Promise<void> {
  const serverError = apiError(500, "INTERNAL_ERROR")

  // Matched on the path, not a glob: Vite serves this repo's own modules
  // under URLs like /@fs/.../packages/schemas/src/api/courses.ts.
  const path = (pattern: RegExp) => (url: URL) => pattern.test(url.pathname)

  // Signing in or up changes what the session answers, as the real API does.
  let signedInNow = stub.signedOut !== true
  // Words with a saved review, for `moreWords`.
  const learned = new Set<string>()
  let current = learner
  // For `reviewLimitAfter` and `reviewsBusyOnce`.
  let savedCount = 0
  let busyOnce = false
  let unansweredOnce = false
  // When the daily limit resets, once a review is refused.
  let limitResetsAt: number | null = null

  // Saving changes what the next GET answers, as the real API does. Each
  // learner has their own: the stub's are Ana's, and Bea starts with none (#396).
  const settingsByLearner = new Map<string, LearnerSettings>([
    [learner.id, { ...DEFAULT_LEARNER_SETTINGS, ...stub.settings }],
  ])
  const settingsNow = (): LearnerSettings =>
    settingsByLearner.get(current.id) ?? DEFAULT_LEARNER_SETTINGS
  const courseSettingsByLearner = new Map<string, Map<string, CourseSettings>>([
    [
      learner.id,
      new Map(
        Object.entries(stub.courseSettings ?? {}).map(([courseId, changed]) => [
          courseId,
          { ...NO_COURSE_SETTINGS, ...changed },
        ])
      ),
    ],
  ])
  const courseSettingsNow = (): Map<string, CourseSettings> => {
    const own = courseSettingsByLearner.get(current.id) ?? new Map()
    courseSettingsByLearner.set(current.id, own)
    return own
  }
  /** One course's new words a day: its own if changed (#315), else the learner's. */
  const newWordsIn = (courseId: string): number =>
    withCourseSettings(
      settingsNow(),
      courseSettingsNow().get(courseId) ?? NO_COURSE_SETTINGS
    ).newWordsPerDay

  // Which courses are on the dashboard. Adding one, or a first review, changes it.
  const published = stub.catalog ?? catalogPreviews.default.courses
  const added = new Set(
    stub.newLearner
      ? []
      : published
          .filter((course) => course.added)
          .map((course) => course.courseId)
  )

  /** A course just added: every word new, nothing to review yet. */
  const freshSummary = (course: CatalogCourse): CourseSummary => ({
    courseId: course.courseId,
    title: course.title,
    learningLanguage: course.learningLanguage,
    answerLanguage: course.answerLanguage,
    ...summarizeCourseProgress(course.wordCount, [], new Date(), {
      dailyLimit: newWordsIn(course.courseId),
    }),
  })
  // A lower new words a day lowers what each course offers, as the API does (#249).
  const dashboardCourses = (): CourseSummary[] =>
    stub.newLearner
      ? published
          .filter((course) => added.has(course.courseId))
          .map(freshSummary)
      : (stub.courses ?? courses).map((course) => ({
          ...course,
          newAvailable: Math.min(
            course.newAvailable,
            newWordsIn(course.courseId)
          ),
        }))

  // Anything not stubbed below is a missing route, so a spec fails loudly.
  await tabs.route(path(/^\/api\//), (route) =>
    route.fulfill(apiError(404, "NOT_FOUND"))
  )
  await tabs.route(path(/^\/api\/courses$/), (route) => {
    if (stub.sessionEnds) {
      signedInNow = false
      return route.fulfill(apiError(401, "UNAUTHORIZED"))
    }
    if (stub.coursesHtml) {
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>LingoBlack</title>",
      })
    }
    return route.fulfill(
      stub.coursesFail ? serverError : { json: { courses: dashboardCourses() } }
    )
  })
  // Public, like the real routes: a visitor gets the same courses, none added.
  await tabs.route(path(/^\/api\/catalog$/), (route) => {
    if (stub.catalogFail) return route.fulfill(serverError)
    return route.fulfill({
      json: {
        courses: published.map((course) => ({
          ...course,
          added: signedInNow && added.has(course.courseId),
        })),
      },
    })
  })
  await tabs.route(path(/^\/api\/catalog\/[^/]+$/), (route) => {
    const courseId = decodeURIComponent(
      new URL(route.request().url()).pathname.split("/").at(-1) ?? ""
    )
    const course = published.find((row) => row.courseId === courseId)
    if (course === undefined) {
      return route.fulfill(apiError(404, "NOT_FOUND"))
    }
    // The preview's details and sample words, under this course's own fields.
    return route.fulfill({
      json: {
        ...overviewPreviews.visitor.course,
        ...course,
        added: signedInNow && added.has(courseId),
      },
    })
  })
  await tabs.route(path(/^\/api\/courses\/[^/]+\/enrollment$/), (route) => {
    if (!signedInNow) {
      return route.fulfill(apiError(401, "UNAUTHORIZED"))
    }
    const courseId = decodeURIComponent(
      new URL(route.request().url()).pathname.split("/").at(-2) ?? ""
    )
    const adding = route.request().method() === "PUT"
    if (adding) added.add(courseId)
    else added.delete(courseId)
    return route.fulfill({
      json: {
        courseId,
        added: adding,
        addedAt: adding ? new Date().toISOString() : null,
      },
    })
  })
  const resetsAt =
    stub.limitResetsIn === undefined ? null : Date.now() + stub.limitResetsIn
  await tabs.route(path(/^\/api\/history$/), (route) => {
    const reached = resetsAt !== null && Date.now() < resetsAt
    const reviewBudget = reached
      ? { remaining: 0, resetsAt: new Date(resetsAt).toISOString() }
      : undefined
    return route.fulfill({
      json: {
        ...history(),
        ...stub.history,
        ...(reviewBudget && { reviewBudget }),
      },
    })
  })
  await tabs.route(path(/^\/api\/courses\/[^/]+\/study$/), (route) => {
    const url = new URL(route.request().url())
    if (url.pathname !== "/api/courses/spanish-core-1000/study") {
      return route.fulfill(apiError(404, "NOT_FOUND"))
    }
    const session = spanishLearnSession()
    const mode = url.searchParams.get("mode") ?? "review"
    if (mode === "review" && stub.reviewsDue === true) {
      const distractors =
        stub.choices === true
          ? choiceDistractors(
              session.cards,
              session.cards.map((card) => card.cardId),
              CHOICE_DISTRACTOR_POOL
            )
          : new Map<string, never>()
      return route.fulfill({
        json: {
          ...session,
          mode,
          cards: session.cards.map((card) => {
            const choice = distractors.get(card.cardId)
            return {
              ...card,
              progress: { ...card.progress, ...dueForReview },
              ...(choice !== undefined && { distractors: choice }),
            }
          }),
        },
      })
    }
    if (mode === "learn" && stub.moreWords !== undefined) {
      const words = [...session.cards, ...moreSpanishWords(stub.moreWords)]
      const unseen = words.filter((card) => !learned.has(card.cardId))
      const cards = sessionCards(unseen, "learn", {
        now: new Date(),
        extra: Number(url.searchParams.get("extra") ?? 0),
        // Everything learned here was learned today.
        newStartedToday: learned.size,
        // The fixture's five words are a full day, whatever the setting allows.
        dailyLimit: Math.min(
          newWordsIn(session.course.courseId),
          stub.wordsADay ?? session.cards.length
        ),
      })
      return route.fulfill({
        json: { ...session, cards, newLeft: unseen.length - cards.length },
      })
    }
    // A new learner has words to learn and nothing yet to review or practice.
    return route.fulfill({
      json: mode === "learn" ? session : { ...session, mode, cards: [] },
    })
  })
  await tabs.route(path(/^\/api\/auth\/get-session$/), (route) =>
    route.fulfill(
      signedInNow
        ? {
            json: {
              session: { ...session.json.session, userId: current.id },
              user: current,
            },
          }
        : { json: null }
    )
  )
  await tabs.route(path(/^\/api\/auth\/sign-in\/email$/), (route) => {
    if (stub.signInRefusal) return route.fulfill(refusal(stub.signInRefusal))
    signedInNow = true
    // Bea's email signs Bea in. Any other is Ana, as before.
    const body = route.request().postDataJSON() as {
      email?: string
      callbackURL?: string
    }
    const bea = body.email === otherLearner.email
    if (bea) current = otherLearner
    else if (current.id === otherLearner.id) current = learner
    // Better Auth answers with where to go. Its client would load that page, so the app turns that off (#388).
    return route.fulfill({
      json: {
        ...signedIn.json,
        user: current,
        redirect: body.callbackURL !== undefined,
        url: body.callbackURL,
      },
    })
  })
  await tabs.route(path(/^\/api\/auth\/sign-up\/email$/), (route) => {
    if (stub.signUpRefusal) return route.fulfill(refusal(stub.signUpRefusal))
    // The same body for a new and a registered email, and no session yet.
    if (stub.accountEmails) return route.fulfill({ json: { status: true } })
    signedInNow = true
    return route.fulfill(signedIn)
  })
  // Better Auth answers these the same whatever the email (#175).
  await tabs.route(path(/^\/api\/auth\/request-password-reset$/), (route) =>
    route.fulfill({
      json: {
        status: true,
        message:
          "If this email exists in our system, check your email for the reset link",
      },
    })
  )
  await tabs.route(path(/^\/api\/auth\/send-verification-email$/), (route) =>
    route.fulfill({ json: { status: true } })
  )
  await tabs.route(path(/^\/api\/auth\/reset-password$/), (route) =>
    route.fulfill(
      stub.resetRefusal
        ? refusal(stub.resetRefusal)
        : { json: { status: true } }
    )
  )
  // A rename changes the name the session answers, as the real API does.
  await tabs.route(path(/^\/api\/auth\/update-user$/), (route) => {
    const body = route.request().postDataJSON() as { name?: string }
    accountChanges.push({ path: "/update-user", body })
    if (stub.renameRefusal) return route.fulfill(refusal(stub.renameRefusal))
    current = { ...current, name: body.name ?? current.name }
    return route.fulfill({ json: { status: true } })
  })
  let passkeys = [...(stub.passkeys ?? [])]
  await tabs.route(path(/^\/api\/auth\/change-password$/), (route) => {
    accountChanges.push({
      path: "/change-password",
      body: route.request().postDataJSON(),
    })
    if (stub.changePasswordRefusal) {
      return route.fulfill(refusal(stub.changePasswordRefusal))
    }
    passkeys = []
    return route.fulfill({ json: { token: "e2e-new-token", user: current } })
  })
  await tabs.route(path(/^\/api\/auth\/revoke-other-sessions$/), (route) => {
    accountChanges.push({
      path: "/revoke-other-sessions",
      body: route.request().postDataJSON(),
    })
    if (stub.signOutOthersRefusal) {
      return route.fulfill(refusal(stub.signOutOthersRefusal))
    }
    return route.fulfill({ json: { status: true } })
  })
  // Google and passkeys (#107). The trip to Google ends at a stand-in page.
  await tabs.route(path(/^\/api\/auth\/sign-in-methods$/), (route) =>
    route.fulfill({ json: { google: stub.google === true } })
  )
  await tabs.route(
    path(/^\/api\/auth\/passkey\/list-user-passkeys$/),
    // They are Ana's: Bea has none.
    (route) =>
      route.fulfill({ json: current.id === learner.id ? passkeys : [] })
  )
  await tabs.route(path(/^\/api\/auth\/passkey\/delete-passkey$/), (route) => {
    const body = route.request().postDataJSON() as { id?: string }
    accountChanges.push({ path: "/passkey/delete-passkey", body })
    if (stub.removePasskeyRefusal) {
      return route.fulfill(refusal(stub.removePasskeyRefusal))
    }
    passkeys = passkeys.filter((passkey) => passkey.id !== body.id)
    return route.fulfill({ json: { status: true } })
  })
  // What a device needs to make a passkey. No spec finishes one (#402).
  await tabs.route(
    path(/^\/api\/auth\/passkey\/generate-register-options$/),
    (route) => {
      accountChanges.push({
        path: "/passkey/generate-register-options",
        body: null,
      })
      return route.fulfill({
        json: {
          challenge: "ZTJlLWNoYWxsZW5nZQ",
          rp: { name: "LingoBlack", id: "127.0.0.1" },
          user: { id: "ZTJlLXVzZXI", name: current.email, displayName: "" },
          pubKeyCredParams: [{ alg: -7, type: "public-key" }],
          excludeCredentials: [],
        },
      })
    }
  )
  await tabs.route(path(/^\/api\/auth\/list-accounts$/), (route) =>
    route.fulfill({
      json: (stub.providers ?? ["credential"]).map((providerId) => ({
        providerId,
      })),
    })
  )
  for (const google of ["sign-in/social", "link-social"]) {
    await tabs.route(path(new RegExp(`^/api/auth/${google}$`)), (route) => {
      accountChanges.push({
        path: `/${google}`,
        body: route.request().postDataJSON(),
      })
      if (google === "link-social" && stub.connectGoogleRefusal) {
        return route.fulfill(refusal(stub.connectGoogleRefusal))
      }
      if (stub.googleSignsIn === true) signedInNow = true
      return route.fulfill({
        json: { url: `${GOOGLE_STAND_IN}?state=e2e`, redirect: true },
      })
    })
  }
  await tabs.route(`${GOOGLE_STAND_IN}**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" })
  )
  await tabs.route(path(/^\/api\/auth\/sign-out$/), (route) => {
    signedInNow = false
    return route.fulfill({ json: { success: true } })
  })
  await tabs.route(path(/^\/api\/reviews$/), async (route) => {
    const body = route.request().postDataJSON() as {
      reviews: ReviewSubmission[]
      learnerId?: string
    }
    reviews.push(...body.reviews)
    learnerIds.push(body.learnerId)
    if (stub.reviewsUnansweredOnce === true && !unansweredOnce) {
      unansweredOnce = true
      for (const review of body.reviews) learned.add(review.cardId)
      added.add("spanish-core-1000")
      return
    }
    if (stub.reviewsBusyOnce === true && !busyOnce) {
      busyOnce = true
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": "1" },
        json: { error: { code: "RATE_LIMITED" } },
      })
    }
    if (
      stub.reviewLimitAfter !== undefined &&
      savedCount + body.reviews.length > stub.reviewLimitAfter &&
      (limitResetsAt === null || Date.now() < limitResetsAt)
    ) {
      const retryAfter = stub.reviewLimitResetsAfter ?? 9 * 60 * 60
      limitResetsAt ??= Date.now() + retryAfter * 1000
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
        json: { error: { code: "RATE_LIMITED", limit: "daily_reviews" } },
      })
    }
    savedCount += body.reviews.length
    if (!stub.reviewsFail) {
      for (const review of body.reviews) learned.add(review.cardId)
    }
    if (stub.otherLearnerSignsIn) current = otherLearner
    // Made by someone else: the API saves none of them.
    if (body.learnerId !== undefined && body.learnerId !== current.id) {
      return route.fulfill(apiError(401, "UNAUTHORIZED"))
    }
    // The fixture's study session is Spanish Core 1000: studying it adds it.
    if (body.reviews.length > 0) added.add("spanish-core-1000")
    await route.fulfill(
      stub.reviewsFail ? serverError : { json: { progress: [] } }
    )
  })
  await tabs.route(path(/^\/api\/settings$/), async (route) => {
    if (route.request().method() !== "PUT") {
      return route.fulfill({ json: settingsNow() })
    }
    const { learnerId, ...body } = route
      .request()
      .postDataJSON() as Saved<LearnerSettings>
    sentSettings.push(body)
    if (stub.settingsFail) return route.fulfill(serverError)
    // Chosen on a page that showed someone else's: the API saves nothing.
    if (learnerId !== undefined && learnerId !== current.id) {
      return route.fulfill(apiError(401, "UNAUTHORIZED"))
    }
    settingsByLearner.set(current.id, body)
    return route.fulfill({ json: body })
  })
  await tabs.route(path(/^\/api\/courses\/[^/]+\/settings$/), async (route) => {
    const courseId = decodeURIComponent(
      new URL(route.request().url()).pathname.split("/")[3] ?? ""
    )
    if (route.request().method() !== "PUT") {
      return route.fulfill({
        json: courseSettingsNow().get(courseId) ?? NO_COURSE_SETTINGS,
      })
    }
    const { learnerId, ...body } = route
      .request()
      .postDataJSON() as Saved<CourseSettings>
    sentCourseSettings.push({ courseId, settings: body })
    if (stub.courseSettingsFail) return route.fulfill(serverError)
    if (learnerId !== undefined && learnerId !== current.id) {
      return route.fulfill(apiError(401, "UNAUTHORIZED"))
    }
    courseSettingsNow().set(courseId, body)
    return route.fulfill({ json: body })
  })
  await tabs.route(path(/^\/api\/feedback$/), async (route) => {
    feedback.push(route.request().postDataJSON() as SubmitFeedbackRequest)
    await route.fulfill(
      stub.feedbackFail
        ? serverError
        : { status: 201, json: { id: crypto.randomUUID() } }
    )
  })
}

/**
 * Speech stays in the browser: on macOS, Chromium hands it to the system's voice,
 * which `--mute-audio` can't reach. Specs that listen replace it with their own.
 */
function silenceSpeech(): void {
  if (!("speechSynthesis" in window)) return
  window.speechSynthesis.speak = (utterance) => {
    // A tick late, as a real voice starts, so loading states still show.
    window.setTimeout(() => {
      utterance.dispatchEvent(new Event("start"))
      utterance.dispatchEvent(new Event("end"))
    }, 0)
  }
}

/** One `PUT /api/courses/:courseId/settings` the page sent (#315). */
type SentCourseSettings = { courseId: string; settings: CourseSettings }

export const test = base.extend<{
  /** What the API stand-in answers. Change it with `test.use({ api })`. */
  api: ApiStub
  /** Every review the page sent to `POST /api/reviews`, in order. */
  sentReviews: ReviewSubmission[]
  /** The `learnerId` each `POST /api/reviews` named, in order. */
  sentLearnerIds: (string | undefined)[]
  /** Every rename and password change the page sent, in order. */
  sentAccountChanges: AccountChange[]
  /** Every note the page sent to `POST /api/feedback`, in order. */
  sentFeedback: SubmitFeedbackRequest[]
  /** Every body the page sent to `PUT /api/settings`, in order (#249). */
  sentSettings: LearnerSettings[]
  /** Every course's settings the page sent, in order (#315). */
  sentCourseSettings: SentCourseSettings[]
}>({
  api: [{}, { option: true }],
  // Playwright needs an object pattern first, even an empty one. `provide` is
  // Playwright's `use`, renamed because React's lint reserves that name.
  // eslint-disable-next-line no-empty-pattern
  sentReviews: async ({}, provide) => {
    await provide([])
  },
  // eslint-disable-next-line no-empty-pattern
  sentLearnerIds: async ({}, provide) => {
    await provide([])
  },
  // eslint-disable-next-line no-empty-pattern
  sentAccountChanges: async ({}, provide) => {
    await provide([])
  },
  // eslint-disable-next-line no-empty-pattern
  sentFeedback: async ({}, provide) => {
    await provide([])
  },
  // eslint-disable-next-line no-empty-pattern
  sentSettings: async ({}, provide) => {
    await provide([])
  },
  // eslint-disable-next-line no-empty-pattern
  sentCourseSettings: async ({}, provide) => {
    await provide([])
  },
  page: async (
    {
      page,
      api,
      sentReviews,
      sentLearnerIds,
      sentAccountChanges,
      sentFeedback,
      sentSettings,
      sentCourseSettings,
    },
    provide
  ) => {
    // On the browser, not the tab, so a second tab a spec opens gets both too.
    await page.context().addInitScript(silenceSpeech)
    await stubApi(
      page.context(),
      api,
      sentReviews,
      sentLearnerIds,
      sentAccountChanges,
      sentFeedback,
      sentSettings,
      sentCourseSettings
    )
    await provide(page)
  },
})

export { expect } from "@playwright/test"
