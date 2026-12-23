// Whether the last visit on this device ended signed in (#330). A yes or nothing, never who.
// The header draws from it at once, instead of waiting for the session's answer.

const STORAGE_KEY = "lingoblack.signed-in"

/** True when the last visit here was a signed-in learner's. A first visit is a visitor's. */
export function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    // Storage can be blocked (private windows, strict settings): a visitor, as on a first visit.
    return false
  }
}

/** Keeps the session's answer for the next visit. A visitor leaves nothing behind. */
export function rememberSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(STORAGE_KEY, "1")
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing kept: the next visit guesses a visitor, and corrects itself.
  }
}
