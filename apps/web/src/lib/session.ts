import type { QueryClient } from "@tanstack/react-query"
import { redirect, type ParsedLocation } from "@tanstack/react-router"

import { ApiError } from "./api"
import type { AuthResult } from "./auth"
import { forgetAddress } from "./confirm-email"
import { settleFirstAnswers } from "./first-answers"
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
    // A visitor's first answers are a new account's alone (#387): saved if this one took them, dropped if not.
    await settleFirstAnswers(context.queryClient, viewer.id)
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

// Set while this tab itself signs someone in or out: the caller clears the
// cache and moves on, so `followLearner` has nothing to add.
let changingHere = false

/**
 * Keeps a tab with whoever the browser is signed in as (#396): when another tab signs someone else in, or out,
 * the session answers it, everything cached for the last learner is dropped and `onChange` runs. Returns its stop.
 */
export function followLearner(
  queryClient: QueryClient,
  onChange: () => void
): () => void {
  // `undefined` until the first answer: that one changes nothing.
  let known = queryClient.getQueryData(sessionQuery.queryKey)
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return
    if (event.query.queryKey[0] !== sessionQuery.queryKey[0]) return
    const previous = known
    known = queryClient.getQueryData(sessionQuery.queryKey)
    if (changingHere || previous === undefined) return
    if (previous?.id === known?.id) return
    forgetLearnerData(queryClient)
    onChange()
  })
}

/**
 * After sign-in or sign-up: drop anything cached for whoever was here
 * before, and load the new session so the guards let the learner in.
 */
export async function startSession(queryClient: QueryClient): Promise<void> {
  changingHere = true
  try {
    forgetLearnerData(queryClient)
    await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 })
  } finally {
    changingHere = false
  }
}

/**
 * After sign out: forget the learner, everything cached for them, and what
 * this browser kept for them (`learner-storage.ts`).
 */
export function endSession(queryClient: QueryClient): void {
  changingHere = true
  try {
    queryClient.setQueryData(sessionQuery.queryKey, null)
  } finally {
    changingHere = false
  }
  forgetLearnerData(queryClient)
  forgetLearnerStorage()
  forgetToolbarEntry()
  forgetAddress()
}

/**
 * Sends an account change that goes by the session alone, such as a rename, only if the session, read again
 * first, is still `learnerId`'s (#396). Someone else, or no one, sends nothing, and `followLearner` moves the tab on.
 */
export async function sendAsLearner(
  queryClient: QueryClient,
  learnerId: string,
  send: () => Promise<AuthResult>
): Promise<AuthResult> {
  try {
    const viewer = await queryClient.fetchQuery({
      ...sessionQuery,
      staleTime: 0,
    })
    if (viewer?.id !== learnerId) return { ok: false, code: "UNAUTHORIZED" }
  } catch (error) {
    const code = error instanceof ApiError ? error.code : "NETWORK_ERROR"
    return { ok: false, code }
  }
  return send()
}
