/**
 * The beta invite code (#191), kept for this tab: through the catalog before
 * sign-up, and for another try with a different email after it (#363).
 */

import { track } from "@/lib/analytics"

const STORAGE_KEY = "lingoblack.invite"

/** Keeps `code` for this tab, when it is a non-blank string. */
export function keepInvite(code: unknown): void {
  if (typeof code !== "string" || code.trim() === "") return
  try {
    sessionStorage.setItem(STORAGE_KEY, code.trim())
  } catch {
    // Storage can be off (private mode). The link still fills the field.
  }
}

/** The code kept for this tab, or "". */
export function keptInvite(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? ""
  } catch {
    return ""
  }
}

/** Forgets the code once the learner is signed in, or the API refused it. */
export function forgetInvite(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept.
  }
}

/** Keeps the `?invite=` of the page the visitor landed on, whatever page it is. */
export function keepInviteFromUrl(): void {
  const code = new URLSearchParams(window.location.search).get("invite")
  if (typeof code !== "string" || code.trim() === "") return
  keepInvite(code)
  // Never the code: the event name alone is enough (#211).
  track({ name: "invite_link_opened" })
}
