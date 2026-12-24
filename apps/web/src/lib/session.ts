import type { QueryClient } from "@tanstack/react-query"
import { redirect, type ParsedLocation } from "@tanstack/react-router"

import { forgetAddress } from "./confirm-email"
import { forgetInvite } from "./invite"
import { forgetToolbarEntry } from "./analytics"
import { forgetLearnerStorage } from "./learner-storage"
import { sessionQuery } from "./queries"

/** Where a learner goes after signing in, unless they were sent elsewhere. */
export const HOME_PATH = "/dashboard"

/** Stands in for this site's origin when a return path is resolved. Never fetched. */
const ANY_ORIGIN = "https://site.invalid"

/**
 * A path on this site to return to after signing in, or `undefined`. Never
 * another host (`//x`, `/\x`), so the sign-in page can't send anyone away.
 */
export function safeReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined
  // A URL parser drops tabs and newlines: `/<tab>/x.com` is `//x.com`.
  if (/\p{Cc}/u.test(value)) return undefined
  if (value.startsWith("//") || value.startsWith("/\\")) return undefined
  // As a browser reads it, dot segments resolved: `/.//x.com` is `//x.com`.
  // Checked here, so it never rests on how the router tidies a path.
  if (!URL.canParse(value, ANY_ORIGIN)) return undefined
  const resolved = new URL(value, ANY_ORIGIN)
  if (resolved.origin !== ANY_ORIGIN) return undefined
  if (resolved.pathname.startsWith("//")) return undefined
  // Back to the form itself would loop.
  if (/^\/sign(in|up)(?![\w-])/.test(value)) return undefined
  return value
}

/** Where Start learning returns a visitor once they sign up or in (#174). */
export function learnReturnPath(courseId: string): string {
  return `/study/${encodeURIComponent(courseId)}?mode=learn`
}

/**
 * The course a return path studies, as `/study/japanese-kana?mode=learn`
 * does when a visitor taps Start learning on a course page (#174), or `null`.
 */
export function courseIdOf(returnTo: string | undefined): string | null {
  const match = /^\/study\/([^/?#]+)/.exec(returnTo ?? "")
  if (match?.[1] === undefined) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

type GuardArgs = {
  context: { queryClient: QueryClient }
  location: ParsedLocation
}

/** Says whether a `?preview=` value names one of a page's snapshots. */
type IsPreview = (value: unknown) => Promise<boolean>

/**
 * `beforeLoad` for pages that need a learner: signed out goes to /signin.
 * In development (and CI audit builds), a real `?preview=` opens without one.
 */
export function requireViewer(
  isPreview?: IsPreview
): (args: GuardArgs) => Promise<void> {
  return async ({ context, location }) => {
    const preview = (location.search as Record<string, unknown>).preview
    if (import.meta.env.PREVIEWS && isPreview !== undefined) {
      if (await isPreview(preview)) return
    }

    const viewer = await context.queryClient.ensureQueryData(sessionQuery)
    if (viewer === null) {
      throw redirect({
        to: "/signin",
        search: { redirect: location.href },
        replace: true,
      })
    }
    // Whoever is signed in has their account, so a kept code has done its job (#363).
    forgetInvite()
  }
}

/** `beforeLoad` for /signin and /signup: a signed-in learner goes on in. */
export async function redirectViewer(
  { context }: GuardArgs,
  returnTo: string | undefined
): Promise<void> {
  const viewer = await context.queryClient.ensureQueryData(sessionQuery)
  if (viewer !== null) {
    throw redirect({ href: returnTo ?? HOME_PATH, replace: true })
  }
}

/** Drops everything cached for one learner. The session itself stays for the caller to set. */
function forgetLearnerData(queryClient: QueryClient): void {
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== sessionQuery.queryKey[0],
  })
}

/**
 * After sign-in or sign-up: drop anything cached for whoever was here
 * before, and load the new session so the guards let the learner in.
 */
export async function startSession(queryClient: QueryClient): Promise<void> {
  forgetLearnerData(queryClient)
  await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 })
}

/**
 * After sign out: forget the learner, everything cached for them, and what
 * this browser kept for them (`learner-storage.ts`).
 */
export function endSession(queryClient: QueryClient): void {
  queryClient.setQueryData(sessionQuery.queryKey, null)
  forgetLearnerData(queryClient)
  forgetLearnerStorage()
  forgetToolbarEntry()
  forgetAddress()
}
