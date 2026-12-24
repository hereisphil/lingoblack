import type {
  ChangePasswordInput,
  RenameInput,
} from "@workspace/schemas/auth/profile"
import type { SignInInput } from "@workspace/schemas/auth/sign-in"
import type { SignUpInput } from "@workspace/schemas/auth/sign-up"
import { passkeyClient } from "@better-auth/passkey/client"
import { createAuthClient } from "better-auth/client"

/**
 * Sign-in through Better Auth's client, on the same-origin `/api/auth/*`
 * paths. An answer is a stable code, never a sentence: screens map it to copy.
 */
const client = createAuthClient({
  plugins: [passkeyClient()],
  // The app moves on by itself after each answer. Better Auth's own redirect would load the sign-in's
  // `callbackURL` as well, so `/email-confirmed` ran twice and a sign-up could be counted twice (#388).
  disableDefaultFetchPlugins: true,
})

/** Refusals made here, before or instead of an answer from the API. */
export type ClientRefusalCode =
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  // Google sign-up needs the invite code from the form first (#107).
  | "INVITE_REQUIRED"

export type AuthResult = { ok: true } | { ok: false; code: string }

const refused = (code: ClientRefusalCode): AuthResult => ({ ok: false, code })

/** The part of the client's answer this file reads. */
type ClientAnswer = {
  error: { code?: string | undefined; status: number } | null
}

async function resultOf(call: Promise<ClientAnswer>): Promise<AuthResult> {
  try {
    const { error } = await call
    if (error === null) return { ok: true }
    // The limiter answers 429 with no code of its own (apps/api/README.md).
    if (error.status === 429) return refused("RATE_LIMITED")
    return { ok: false, code: error.code ?? "UNKNOWN" }
  } catch {
    return refused("NETWORK_ERROR")
  }
}

/**
 * `POST /api/auth/sign-in/email`. Sets the session cookie on success. An unconfirmed
 * email answers `EMAIL_NOT_VERIFIED` and gets a link to `confirmedPath` (#175), the path's only use.
 */
export function signIn(
  fields: SignInInput,
  confirmedPath: string
): Promise<AuthResult> {
  return resultOf(
    client.signIn.email({ ...fields, callbackURL: confirmedPath })
  )
}

/**
 * `POST /api/auth/sign-up/email`. With account emails on, no session yet: the
 * emailed link ends at `confirmedPath` (#175). Terms must be `TERMS_VERSION`.
 */
export function signUp(
  fields: Readonly<Record<keyof SignUpInput, string>>,
  confirmedPath: string
): Promise<AuthResult> {
  return resultOf(
    client.signUp.email({ ...fields, callbackURL: confirmedPath })
  )
}

/**
 * `POST /api/auth/send-verification-email`: a new confirmation link. The API
 * answers the same whether or not the email has an account (#175).
 */
export function resendConfirmation(
  email: string,
  confirmedPath: string
): Promise<AuthResult> {
  return resultOf(
    client.sendVerificationEmail({ email, callbackURL: confirmedPath })
  )
}

/**
 * `POST /api/auth/request-password-reset`. The emailed link opens
 * `/reset-password` with its token. The same answer for any email (#175).
 */
export function requestPasswordReset(email: string): Promise<AuthResult> {
  return resultOf(
    client.requestPasswordReset({ email, redirectTo: "/reset-password" })
  )
}

/** `POST /api/auth/reset-password`. Signs out every device and removes every passkey. */
export function resetPassword(
  token: string,
  newPassword: string
): Promise<AuthResult> {
  return resultOf(client.resetPassword({ token, newPassword }))
}

/** `POST /api/auth/sign-out`. Deletes the session on the server and clears the cookie. */
export function signOut(): Promise<AuthResult> {
  return resultOf(client.signOut())
}

/** `POST /api/auth/update-user`. Renames the signed-in learner (#244). */
export function rename(fields: RenameInput): Promise<AuthResult> {
  return resultOf(client.updateUser({ name: fields.name }))
}

/**
 * `POST /api/auth/change-password`. The API signs out every other device and
 * removes every passkey, and gives this one a new session cookie (#244).
 */
export function changePassword(
  fields: ChangePasswordInput
): Promise<AuthResult> {
  return resultOf(
    client.changePassword({ ...fields, revokeOtherSessions: true })
  )
}

/** `POST /api/auth/revoke-other-sessions`: signs out every device but this one. */
export function signOutOtherDevices(): Promise<AuthResult> {
  return resultOf(client.revokeOtherSessions())
}

/** Where Google sends the learner back: a path on this site, each one (#107). */
export type GooglePaths = {
  /** After a sign-in, or a sign-up whose Google account already had one. */
  callbackURL: string
  /** Where a refusal lands, with `?error=` added. */
  errorCallbackURL: string
}

/** The trip to Google: the browser leaves this page once the API agrees. */
async function goToGoogle(
  path: "/sign-in/social" | "/link-social",
  body: Record<string, unknown>
): Promise<AuthResult> {
  try {
    const { data, error } = await client.$fetch<{ url: string }>(path, {
      method: "POST",
      body: { provider: "google", ...body },
    })
    if (error !== null) {
      if (error.status === 429) return refused("RATE_LIMITED")
      return { ok: false, code: (error as { code?: string }).code ?? "UNKNOWN" }
    }
    window.location.assign(data.url)
    return { ok: true }
  } catch {
    return refused("NETWORK_ERROR")
  }
}

/** `POST /api/auth/sign-in/social`: signs in with Google. Never makes an account. */
export function signInWithGoogle(paths: GooglePaths): Promise<AuthResult> {
  return goToGoogle("/sign-in/social", { ...paths })
}

/**
 * The same, as a sign-up: the API checks the invite and the Terms before the
 * trip, and a new account lands on `newUserCallbackURL`.
 */
export function signUpWithGoogle(
  paths: GooglePaths & { newUserCallbackURL: string },
  fields: { inviteCode: string; acceptedTermsVersion: string }
): Promise<AuthResult> {
  return goToGoogle("/sign-in/social", {
    ...paths,
    ...fields,
    requestSignUp: true,
  })
}

/** `POST /api/auth/link-social`: adds Google to the signed-in learner. */
export function connectGoogle(paths: GooglePaths): Promise<AuthResult> {
  return goToGoogle("/link-social", { ...paths })
}

/**
 * Signs in with a passkey. `autoFill` waits for the learner to pick one from
 * the email field's suggestions, until the page leaves or a button asks.
 */
export function signInWithPasskey(autoFill = false): Promise<AuthResult> {
  return resultOf(client.signIn.passkey({ autoFill }))
}

/** Adds a passkey to the signed-in learner, after their device asks them. */
export function addPasskey(): Promise<AuthResult> {
  return resultOf(client.passkey.addPasskey())
}

/** `POST /api/auth/passkey/delete-passkey`: one of the learner's own. */
export function deletePasskey(id: string): Promise<AuthResult> {
  return resultOf(
    client.$fetch("/passkey/delete-passkey", { method: "POST", body: { id } })
  )
}
