// What this browser keeps for its learner, beyond the session. Sign-out removes
// every key here (docs/security.md), so a new per-learner key goes in this list.

export const LEARNER_STORAGE_KEYS = {
  /** The mnemonic chosen for each word (#241). */
  mnemonicChoice: "lingoblack.mnemonic-choice",
  /** The next-course invitations set aside (#179). */
  nextCourseDismissed: "lingoblack.next-course-dismissed",
  /**
   * A visitor's first answers (#387, `first-answers.ts`), which outlast sign-up and sign-in: neither runs this
   * list. Sign-out does, so answers an account took and couldn't save never reach the next person here.
   */
  firstAnswers: "lingoblack.first-answers",
} as const

export function forgetLearnerStorage(): void {
  try {
    for (const key of Object.values(LEARNER_STORAGE_KEYS)) {
      localStorage.removeItem(key)
    }
  } catch {
    // Storage can be blocked (private windows, strict settings): nothing was kept.
  }
}
