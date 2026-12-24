import {
  MutationCache,
  QueryCache,
  QueryClient,
  queryOptions,
  type FetchQueryOptions,
  type QueryKey,
  type UseSuspenseQueryOptions,
} from "@tanstack/react-query"
import type { StudyMode } from "@workspace/core/study/course-progress"
import {
  catalogCourseDetailSchema,
  catalogResponseSchema,
  type CatalogCourseDetail,
} from "@workspace/schemas/api/catalog"
import {
  enrollmentSchema,
  type Enrollment,
} from "@workspace/schemas/api/enrollment"
import {
  courseSettingsSchema,
  type CourseSettings,
} from "@workspace/schemas/api/course-settings"
import { coursesResponseSchema } from "@workspace/schemas/api/courses"
import {
  submitFeedbackResponseSchema,
  type SubmitFeedbackRequest,
  type SubmitFeedbackResponse,
} from "@workspace/schemas/api/feedback"
import { studyHistorySchema } from "@workspace/schemas/api/history"
import {
  learnerSettingsSchema,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
import { sessionResponseSchema } from "@workspace/schemas/auth/session"
import {
  passkeyListSchema,
  signInAccountListSchema,
  signInMethodsSchema,
} from "@workspace/schemas/auth/sign-in"
import {
  studySessionSchema,
  type StudySession,
} from "@workspace/schemas/api/study"
import {
  submitReviewsResponseSchema,
  type SubmitReviewsRequest,
  type SubmitReviewsResponse,
} from "@workspace/schemas/srs/review"

import { ApiError, apiRequest, shouldRetry } from "./api"

/**
 * Every API call as TanStack Query definitions; routes never `fetch`. Keys
 * live here so code that invalidates names the same key the query uses.
 */

/**
 * `onUnauthorized` runs when any request answers UNAUTHORIZED: the session
 * ended while the learner was in the app.
 */
export function createQueryClient({
  onUnauthorized,
}: {
  onUnauthorized: () => void
}): QueryClient {
  const onError = (error: unknown): void => {
    if (error instanceof ApiError && error.code === "UNAUTHORIZED") {
      onUnauthorized()
    }
  }
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: { retry: shouldRetry },
      mutations: { retry: shouldRetry },
    },
  })
}

export type ViewerPlan = "free" | "pro"

/** The signed-in learner, as every screen reads them. */
export type Viewer = {
  id: string
  /** The name they signed up with, shown on the dashboard and in menus. */
  displayName: string
  email: string
  plan: ViewerPlan
  uiLocale: string
  /** When they made their account, as an ISO timestamp (UTC). */
  joinedAt: string
}

/**
 * `GET /api/auth/get-session`: the viewer, or `null` when signed out. Route
 * guards read it before a page loads (src/lib/session.ts).
 */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async (): Promise<Viewer | null> => {
    const session = await apiRequest(
      "/api/auth/get-session",
      sessionResponseSchema
    )
    if (session === null) return null
    const { id, name, email, uiLocale, createdAt } = session.user
    // Everyone is on the free plan until there is billing.
    return {
      id,
      displayName: name,
      email,
      plan: "free",
      uiLocale,
      joinedAt: createdAt,
    }
  },
  staleTime: 5 * 60_000,
})

/**
 * `GET /api/auth/sign-in-methods`: whether Google is set up here (#107).
 * Fixed for a deploy, so fetched once per visit.
 */
export const signInMethodsQuery = queryOptions({
  queryKey: ["sign-in-methods"],
  queryFn: () => apiRequest("/api/auth/sign-in-methods", signInMethodsSchema),
  staleTime: Infinity,
})

/** `GET /api/auth/passkey/list-user-passkeys`: the viewer's passkeys (#107). */
export const passkeysQuery = queryOptions({
  queryKey: ["passkeys"],
  queryFn: () =>
    apiRequest("/api/auth/passkey/list-user-passkeys", passkeyListSchema),
  staleTime: Infinity,
})

/**
 * `GET /api/auth/list-accounts`: how the viewer signs in, by provider. Only
 * answers where Google is on; elsewhere every learner has a password.
 */
export const signInAccountsQuery = queryOptions({
  queryKey: ["sign-in-accounts"],
  queryFn: async (): Promise<ReadonlySet<string>> => {
    const accounts = await apiRequest(
      "/api/auth/list-accounts",
      signInAccountListSchema
    )
    return new Set(accounts.map((account) => account.providerId))
  },
  staleTime: Infinity,
})

/**
 * Where the viewer is, so "today" and "this week" are their days. Sent with
 * every request that counts days, and part of those queries' keys.
 */
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const timeZoneParam = `timeZone=${encodeURIComponent(timeZone)}`

/**
 * `GET /api/courses` with the viewer's counts. Fresh for 10 s, then refetched
 * on return, because words come due as time passes.
 */
export const coursesQuery = queryOptions({
  queryKey: ["courses", timeZone],
  queryFn: async () =>
    (await apiRequest(`/api/courses?${timeZoneParam}`, coursesResponseSchema))
      .courses,
  staleTime: 10_000,
})

/**
 * `GET /api/catalog`: every published course. Public: a visitor gets it too,
 * with nothing added. Signing in or out clears it (`src/lib/session.ts`).
 */
export const catalogQuery = queryOptions({
  queryKey: ["catalog"],
  queryFn: async () =>
    (await apiRequest("/api/catalog", catalogResponseSchema)).courses,
  staleTime: 60_000,
})

/**
 * `GET /api/catalog/:courseId`: one course's overview. Its key starts with
 * `catalog`, so invalidating the catalog refreshes it too.
 */
type CatalogCourseKey = readonly ["catalog", courseId: string]

export function catalogCourseQuery(
  courseId: string
): UseSuspenseQueryOptions<
  CatalogCourseDetail,
  Error,
  CatalogCourseDetail,
  CatalogCourseKey
> {
  return queryOptions({
    queryKey: ["catalog", courseId] as const,
    queryFn: () =>
      apiRequest(
        `/api/catalog/${encodeURIComponent(courseId)}`,
        catalogCourseDetailSchema
      ),
    staleTime: 60_000,
  })
}

/**
 * `PUT` or `DELETE /api/courses/:courseId/enrollment`: adds a course to the
 * dashboard or takes it off. Both are safe to repeat.
 */
export function setCourseAdded(
  courseId: string,
  added: boolean
): Promise<Enrollment> {
  return apiRequest(
    `/api/courses/${encodeURIComponent(courseId)}/enrollment`,
    enrollmentSchema,
    { method: added ? "PUT" : "DELETE" }
  )
}

/**
 * `GET /api/history`: the week, days of study, retention and new words
 * this month, from the review log.
 */
export const historyQuery = queryOptions({
  queryKey: ["history", timeZone],
  queryFn: () =>
    apiRequest(`/api/history?${timeZoneParam}`, studyHistorySchema),
  staleTime: 10_000,
})

type StudySessionParams = {
  courseId: string
  mode: StudyMode
  extra?: number | undefined
}

/**
 * `GET /api/courses/:courseId/study`. Always stale: the words in an old
 * answer may have been studied since.
 */
type StudySessionKey = readonly [
  "study-session",
  courseId: string,
  mode: StudyMode,
  extra: number,
]

export function studySessionQuery({
  courseId,
  mode,
  extra,
}: StudySessionParams): FetchQueryOptions<
  StudySession,
  Error,
  StudySession,
  StudySessionKey
> {
  const search = new URLSearchParams({ mode, timeZone })
  if (extra !== undefined) search.set("extra", String(extra))
  return {
    queryKey: ["study-session", courseId, mode, extra ?? 0],
    queryFn: () =>
      apiRequest(
        `/api/courses/${encodeURIComponent(courseId)}/study?${search.toString()}`,
        studySessionSchema
      ),
    staleTime: 0,
  }
}

/**
 * `POST /api/reviews`. Safe to send again: each review carries its own id.
 * Names the learner who made them, so another account never gets them.
 */
export function submitReviews(
  request: SubmitReviewsRequest
): Promise<SubmitReviewsResponse> {
  return apiRequest("/api/reviews", submitReviewsResponseSchema, {
    method: "POST",
    body: JSON.stringify(request),
  })
}

/** `POST /api/feedback`: one beta tester's note (#243). */
export function submitFeedback(
  request: SubmitFeedbackRequest
): Promise<SubmitFeedbackResponse> {
  return apiRequest("/api/feedback", submitFeedbackResponseSchema, {
    method: "POST",
    body: JSON.stringify(request),
  })
}

/**
 * `GET /api/settings`: the viewer's Learning Settings (#249). Only they change
 * them, and saving puts the answer here, so it stays fresh.
 */
export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: () => apiRequest("/api/settings", learnerSettingsSchema),
  staleTime: Infinity,
})

/**
 * `PUT /api/settings`: saves every setting and answers what was saved. Names the
 * learner the page showed them for, so another account's are never saved over (#396).
 */
export function saveSettings(
  settings: LearnerSettings,
  learnerId: string | undefined
): Promise<LearnerSettings> {
  return apiRequest("/api/settings", learnerSettingsSchema, {
    method: "PUT",
    body: JSON.stringify({ ...settings, learnerId }),
  })
}

/** `GET /api/courses/:courseId/settings`: what the viewer changed for one course (#315). Fresh, like Learning Settings. */
type CourseSettingsKey = readonly ["course-settings", courseId: string]

export function courseSettingsQuery(
  courseId: string
): UseSuspenseQueryOptions<
  CourseSettings,
  Error,
  CourseSettings,
  CourseSettingsKey
> {
  return queryOptions({
    queryKey: ["course-settings", courseId] as const,
    queryFn: () =>
      apiRequest(
        `/api/courses/${encodeURIComponent(courseId)}/settings`,
        courseSettingsSchema
      ),
    staleTime: Infinity,
  })
}

/** `PUT /api/courses/:courseId/settings`: saves all three and answers what was saved. Names the learner, as `saveSettings` does. */
export function saveCourseSettings(
  courseId: string,
  settings: CourseSettings,
  learnerId: string | undefined
): Promise<CourseSettings> {
  return apiRequest(
    `/api/courses/${encodeURIComponent(courseId)}/settings`,
    courseSettingsSchema,
    { method: "PUT", body: JSON.stringify({ ...settings, learnerId }) }
  )
}

// What each write makes stale. Kept here, so a query that comes to depend on
// a write is added in one place, not at every screen that saves.

async function refetch(
  queryClient: QueryClient,
  queryKeys: readonly QueryKey[],
  refetchType?: "all"
): Promise<void> {
  await Promise.all(
    queryKeys.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, refetchType })
    )
  )
}

/**
 * After reviews save. A first review adds its course, so the catalog's "Added" changes too.
 * Fetches even with no screen showing them, so the dashboard is fresh by the time it opens.
 */
export function refetchAfterReviews(queryClient: QueryClient): Promise<void> {
  return refetch(
    queryClient,
    [coursesQuery.queryKey, historyQuery.queryKey, catalogQuery.queryKey],
    "all"
  )
}

/** After a course is added to the dashboard or taken off it. */
export function refetchAfterEnrollment(
  queryClient: QueryClient
): Promise<void> {
  return refetch(queryClient, [catalogQuery.queryKey, coursesQuery.queryKey])
}

/**
 * After a new account's first course is added, before any screen shows the list.
 * The cached list is dropped, not marked stale: a loader hands over a stale one (#362).
 */
export async function refetchAfterFirstCourse(
  queryClient: QueryClient
): Promise<void> {
  queryClient.removeQueries({ queryKey: coursesQuery.queryKey })
  await refetch(queryClient, [catalogQuery.queryKey])
}

/** After Learning Settings or a course's settings save: the dashboard's counts follow new words a day. */
export function refetchAfterSettings(queryClient: QueryClient): Promise<void> {
  return refetch(queryClient, [coursesQuery.queryKey])
}

/** After the learner changes their name or password. */
export function refetchViewer(queryClient: QueryClient): Promise<void> {
  return refetch(queryClient, [sessionQuery.queryKey])
}
