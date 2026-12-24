/**
 * Confirming an email (#175). The address waits here in memory, never in the
 * URL or storage: a reload of /check-inbox just asks for it again.
 */
let pendingAddress: string | null = null

/** Keeps the address sign-up or sign-in just sent a link to. */
export function rememberAddress(email: string): void {
  pendingAddress = email
}

/** The address a link just went to, if this tab sent one. */
export function rememberedAddress(): string | null {
  return pendingAddress
}

/** At sign-out: the next person at this tab never sees the address (#401). */
export function forgetAddress(): void {
  pendingAddress = null
}

/**
 * Where a confirmation link lands: `/email-confirmed`, which opens `returnTo`
 * once signed in. Better Auth adds `error` to it when a link fails.
 */
export function confirmedPath(returnTo: string | undefined): string {
  return returnTo === undefined
    ? "/email-confirmed"
    : `/email-confirmed?${new URLSearchParams({ redirect: returnTo }).toString()}`
}
