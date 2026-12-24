import {
  DISPLAY_NAME_MAX_LENGTH,
  displayNameSchema,
  isReservedDisplayName,
  tidyDisplayName,
} from "@workspace/schemas/auth/display-name"
import type { AuthRefusalCode } from "@workspace/schemas/auth/refusal"
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  TERMS_VERSION,
  isReservedEmail,
  meetsPasswordRules,
} from "@workspace/schemas/auth/sign-up"
import type { SignInMethods } from "@workspace/schemas/auth/sign-in"
import { parseApiEnv } from "@workspace/schemas/env/api"
import { getAuthenticatorName, passkey } from "@better-auth/passkey"
import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import {
  APIError,
  addOAuthServerContext,
  createAuthEndpoint,
  createAuthMiddleware,
  getOAuthState,
  getSessionFromCtx,
} from "better-auth/api"
// `minimal` leaves out Kysely, which the Drizzle adapter never uses.
import { betterAuth } from "better-auth/minimal"
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned"
import { and, eq, gt, like, ne } from "drizzle-orm"

import {
  database,
  runTogether,
  type Database,
  type Statement,
} from "../db/client"
import {
  accounts,
  passkeys,
  rateLimits,
  sessions,
  users,
  verifications,
} from "../db/schema"
import type { AccountEmail } from "../email/send"
import { sendLater } from "../email/send"
import { later, noteForRequest, requestNote } from "./background"
import { CLIENT_ADDRESS_HEADER } from "../env"
import {
  bodyInviteHash,
  claimInvite,
  confirmInvite,
  isInviteOpen,
  recordInviteAccount,
  releaseInvite,
  returnInviteTry,
  spendInviteTry,
} from "./invites"
import { logAuth } from "./loggable"
import { isTrustedOrigin } from "./same-origin"
import { BRAND } from "@workspace/schemas/brand"

type Auth = ReturnType<typeof betterAuth<BetterAuthOptions>>

// Every other route Better Auth registers answers 404 (#184). Turn one back on
// only with the feature that needs it: `change-email` with a verification email, say.
const UNUSED_AUTH_PATHS = [
  "/account-info",
  "/change-email",
  "/delete-user",
  "/delete-user/callback",
  "/error",
  "/get-access-token",
  "/link-social",
  "/list-accounts",
  "/list-sessions",
  "/ok",
  // Renaming a passkey (#107): nothing asks for it.
  "/passkey/update-passkey",
  "/refresh-token",
  "/request-password-reset",
  "/reset-password",
  "/revoke-session",
  "/revoke-sessions",
  "/send-verification-email",
  "/sign-in/social",
  "/unlink-account",
  "/update-session",
  "/verify-email",
  "/verify-password",
]

// Only on where `ACCOUNT_EMAILS` is: each one sends an email or reads its link (#175).
const EMAIL_AUTH_PATHS = new Set([
  "/request-password-reset",
  "/reset-password",
  "/send-verification-email",
  "/verify-email",
])

// Only on where Google is set up (#107): the trip to Google, connecting it from
// Settings, and listing what is connected.
const GOOGLE_AUTH_PATHS = new Set([
  "/sign-in/social",
  "/link-social",
  "/list-accounts",
])

/** Where Google sends the learner back. Off, like the paths above, without Google. */
const CALLBACK_ROUTE = "/callback/:id"

/** Better Auth's id for Google, the one sign-in provider LingoBlack has (#107). */
const GOOGLE = "google"

/** What the Google sign-up start leaves for the callback, out of the client's reach. */
const OAUTH_INVITE = "lingoblackInviteHash"
const OAUTH_TERMS = "lingoblackTermsVersion"

/** The reset email's link opens this, which reads `/reset-password` from the API. */
const RESET_ROUTE = "/reset-password/:token"

/** The web page every reset link lands on, whatever the request asked for (#393). */
const RESET_PATH = "/reset-password"

/** Better Auth's name for a reset token's row: `value` is the learner's id. */
const RESET_TOKEN = "reset-password:"

/** Marks an unconfirmed account someone else signed up for again (#393). */
const SIGNED_UP_AGAIN = "sign-up-again:"

// Per address, like sign-up's. Per inbox, `INBOX_LIMIT` drops the extra emails.
const EMAIL_REQUEST_LIMIT = { window: 60, max: 3 }

/** Better Auth's own answer to a reset request, whoever the email belongs to. */
const RESET_ANSWER = {
  status: true,
  message:
    "If this email exists in our system, check your email for the reset link",
}

/** How long a confirmation or reset link works: Better Auth's default, said out loud. */
const LINK_SECONDS = 60 * 60

/** The sign-up's `callbackURL`, kept for the email `onExistingUserSignUp` sends. */
const SIGN_UP_CALLBACK = "sign-up-callback"

// New accounts from one address: room for a household, not for a script.
const SIGN_UP_LIMIT = { window: 60, max: 5 }

// A passkey sign-in keeps email sign-in's 3 tries in 10 seconds. Each set of
// options writes a challenge to D1, so those are counted per minute (#107).
const PASSKEY_SIGN_IN_LIMIT = { window: 10, max: 3 }
const PASSKEY_OPTIONS_LIMIT = { window: 60, max: 10 }
// Better Auth's ordinary limit. Its name starts with "/sign-in", which would
// otherwise give every page load sign-in's 3 tries (#107).
const SIGN_IN_METHODS_LIMIT = { window: 10, max: 100 }

function bodyField(body: unknown, field: string): unknown {
  return typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)[field]
    : undefined
}

// `/reset-password` too (#175): a reset password meets the same rules as sign-up's.
const NEW_PASSWORD_FIELD: Partial<Record<string, string>> = {
  "/sign-up/email": "password",
  "/change-password": "newPassword",
  "/reset-password": "newPassword",
}

/** The password a request wants to set, if it is one of those routes. */
function newPassword(path: string, body: unknown): unknown {
  const field = NEW_PASSWORD_FIELD[path]
  return field === undefined ? undefined : bodyField(body, field)
}

/** Every field that names where a sign-in, a sign-up or an emailed link lands. */
const LANDING_FIELDS = [
  "callbackURL",
  "errorCallbackURL",
  "newUserCallbackURL",
  "redirectTo",
]

/** Half of a surrogate pair: text no URL can carry, so no link could be made. */
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

/**
 * Refuses a landing address a browser would read as a host (`//` once dots are
 * resolved), and malformed text, before any account is looked up (#186, #393).
 */
function checkLanding(source: unknown, baseURL: string): void {
  for (const field of LANDING_FIELDS) {
    const landing = bodyField(source, field)
    if (typeof landing !== "string") continue
    if (
      LONE_SURROGATE.test(landing) ||
      !URL.canParse(landing, baseURL) ||
      new URL(landing, baseURL).pathname.startsWith("//")
    ) {
      throw new APIError("FORBIDDEN", {
        code: "INVALID_CALLBACK_URL",
        message: "Invalid callbackURL",
      })
    }
  }
}

/** Ends a learner's sessions, all but `keep`. No row cap, unlike Better Auth's list. */
function endSessions(db: Database, userId: string, keep?: string): Statement {
  return db
    .delete(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        keep === undefined ? undefined : ne(sessions.token, keep)
      )
    )
}

/** Every reset link a learner was sent and hasn't used. */
function resetTokensOf(db: Database, userId: string): Statement {
  return db
    .delete(verifications)
    .where(
      and(
        eq(verifications.value, userId),
        like(verifications.identifier, `${RESET_TOKEN}%`)
      )
    )
}

/** A link's token: 192 random bits, as hex. */
function linkToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  )
}

/**
 * After a new password, whoever had the account is out: passkeys and earlier
 * reset links too (#393). Sessions go last, for one a passkey opened in between.
 */
async function endOtherAccess(
  db: Database,
  userId: string,
  keep?: string
): Promise<void> {
  await runTogether(db, [
    db.delete(passkeys).where(eq(passkeys.userId, userId)),
    resetTokensOf(db, userId),
    endSessions(db, userId, keep),
  ])
}

/** True when a sign-up body accepts the current Terms of Service (#170). */
function acceptsTerms(body: unknown): boolean {
  return bodyField(body, "acceptedTermsVersion") === TERMS_VERSION
}

/** True on Google's way back, where the sign-up's start left its invite (#107). */
function isOAuthCallback(ctx: { path?: string } | null | undefined): boolean {
  return ctx?.path === CALLBACK_ROUTE
}

/** What the Google sign-up start put in the OAuth state's server context. */
async function oauthServerValue(key: string): Promise<unknown> {
  const state = await getOAuthState()
  const context = state?.serverContext as Record<string, unknown> | undefined
  return context?.[key]
}

/**
 * The invite a new account claims: the sign-up body's code, or on Google's way
 * back, the hash the start of the sign-up checked (`checkGoogleStart`).
 */
async function inviteHashOf(
  ctx: { path?: string; body?: unknown } | null | undefined
): Promise<string | null> {
  if (!isOAuthCallback(ctx)) return bodyInviteHash(ctx?.body)
  const hash = await oauthServerValue(OAUTH_INVITE)
  return typeof hash === "string" ? hash : null
}

/** Google's tokens are never kept: sign-in needs only who the learner is (#107). */
const PROVIDER_TOKENS = [
  "accessToken",
  "refreshToken",
  "idToken",
  "accessTokenExpiresAt",
  "refreshTokenExpiresAt",
] as const

function withoutProviderTokens<T extends Record<string, unknown>>(
  account: T
): T {
  if (account.providerId === "credential") return account
  const kept: Record<string, unknown> = { ...account }
  for (const field of PROVIDER_TOKENS) {
    if (field in kept) kept[field] = null
  }
  return kept as T
}

/** `GET /api/auth/sign-in-methods`: which buttons `/signin` and `/signup` show. */
function signInMethodsPlugin(methods: SignInMethods): BetterAuthPlugin {
  return {
    id: "lingoblack-sign-in-methods",
    endpoints: {
      signInMethods: createAuthEndpoint(
        "/sign-in-methods",
        { method: "GET" },
        async (ctx) => ctx.json(methods)
      ),
    },
  }
}

/** A refusal by one of LingoBlack's own rules. `message` goes out beside the code; the web ignores it and shows its own copy. */
function refusal(code: AuthRefusalCode, message: string): APIError {
  return new APIError("BAD_REQUEST", { code, message })
}

/** One answer for a missing, unknown, used or revoked code, so none is told apart. */
function inviteInvalid(): APIError {
  return refusal("INVITE_INVALID", "That invite code doesn't work")
}

function nameReserved(): APIError {
  return refusal(
    "NAME_RESERVED",
    `That name is kept for the ${BRAND.name} team`
  )
}

// A profile picture's URL. Nothing shows one yet; Google sign-in (#107) will send one.
const IMAGE_URL_MAX_LENGTH = 2_048

/**
 * Refuses an email or profile image no page could use, on every path that
 * saves a user: sign-up, Google (#107) and any later update (#184).
 */
function checkProfileFields(user: { email?: unknown; image?: unknown }): void {
  if (typeof user.email === "string" && user.email.length > EMAIL_MAX_LENGTH) {
    throw refusal(
      "EMAIL_TOO_LONG",
      `Use an email address of ${String(EMAIL_MAX_LENGTH)} characters or fewer`
    )
  }
  const { image } = user
  if (
    typeof image === "string" &&
    (image.length > IMAGE_URL_MAX_LENGTH || !image.startsWith("https://"))
  ) {
    throw refusal(
      "IMAGE_INVALID",
      `A profile image is an https URL of ${String(IMAGE_URL_MAX_LENGTH)} characters or fewer`
    )
  }
}

/**
 * A name LingoBlack can save: tidied, not blank, and not one that passes for
 * the product's or Klopo's (`@workspace/schemas/auth/display-name`). Otherwise `null`.
 */
function savableName(name: string): string | null {
  const tidy = tidyDisplayName(name)
  return tidy === "" || isReservedDisplayName(tidy) ? null : tidy
}

/**
 * Why a new name is refused, by the rules the sign-up form keeps
 * (`displayNameSchema`), or `null` when it is fine.
 */
function nameRefusal(name: unknown): APIError | null {
  if (typeof name === "string" && displayNameSchema.safeParse(name).success) {
    return null
  }
  if (typeof name === "string" && isReservedDisplayName(name)) {
    return nameReserved()
  }
  if (typeof name === "string" && tidyDisplayName(name) !== "") {
    return refusal(
      "NAME_TOO_LONG",
      `Use a name of ${String(DISPLAY_NAME_MAX_LENGTH)} characters or fewer`
    )
  }
  return refusal("NAME_REQUIRED", "Enter a name")
}

/** A learner's app language, for their emails. */
function localeOf(user: object): string | undefined {
  const { uiLocale } = user as { uiLocale?: unknown }
  return typeof uiLocale === "string" ? uiLocale : undefined
}

/**
 * `/update-user` changes the name and nothing else (#244). The picture and the
 * email wait for features that need them (#107, #175).
 */
function checkRename(body: unknown): void {
  const fields =
    typeof body === "object" && body !== null ? Object.keys(body) : []
  if (fields.length !== 1 || fields[0] !== "name") {
    throw refusal("ONLY_NAME_CHANGES", "Only the name can be changed here")
  }
  const refused = nameRefusal(bodyField(body, "name"))
  if (refused !== null) throw refused
}

/**
 * Sign-in, on Better Auth's defaults. The reason for each setting, and what
 * must stay on, is the sign-in checklist in docs/security.md.
 */
function authOptions(env: Env): BetterAuthOptions {
  const {
    BETTER_AUTH_SECRET,
    BETTER_AUTH_URL,
    ACCOUNT_EMAILS,
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
  } = parseApiEnv(env)
  const db = database(env.DB)
  // The invite each sign-up request took, so a failed one can give it back.
  // `claimedAt` is null for a try, which a confirmed email uses up later (#363).
  const claims = new WeakMap<
    Request,
    { hash: string; claimedAt: Date | null }
  >()
  const emails = ACCOUNT_EMAILS === "on"
  const google =
    GOOGLE_CLIENT_ID !== undefined && GOOGLE_CLIENT_SECRET !== undefined
  const site = new URL(BETTER_AUTH_URL)
  const mail = (email: AccountEmail): void => {
    sendLater({ mailer: env.EMAIL, db, site: BETTER_AUTH_URL }, email)
  }

  /** A row in `verifications` that lasts as long as a link does. */
  const keepForAnHour = (identifier: string, userId: string): Statement => {
    const now = Date.now()
    return db.insert(verifications).values({
      id: crypto.randomUUID(),
      identifier,
      value: userId,
      expiresAt: new Date(now + LINK_SECONDS * 1000),
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })
  }

  /**
   * A link whose opener chooses the account's password: a reset token of our
   * own. It lands on the reset page, keeping where `callback` was going.
   */
  const passwordLink = async (
    userId: string,
    callback: string | null | undefined
  ): Promise<string> => {
    const token = linkToken()
    await keepForAnHour(`${RESET_TOKEN}${token}`, userId)
    const returnTo = callback
      ? new URL(callback, BETTER_AUTH_URL).searchParams.get("redirect")
      : null
    const landing =
      returnTo === null
        ? RESET_PATH
        : `${RESET_PATH}?${new URLSearchParams({ redirect: returnTo }).toString()}`
    return `${BETTER_AUTH_URL}/api/auth${RESET_PATH}/${token}?callbackURL=${encodeURIComponent(landing)}`
  }

  /**
   * Confirms an account that already existed (#393): the link's opener chooses
   * the password, so one chosen by whoever made the account never counts.
   */
  const mailPasswordLink = (
    user: { id: string; email: string },
    callback: string | null | undefined
  ): void => {
    // Klopo has no password and must never get one (security audit, 2026-11-20).
    if (isReservedEmail(user.email)) return
    mail({
      kind: "choosePassword",
      to: user.email,
      url: () => passwordLink(user.id, callback),
      locale: localeOf(user),
    })
  }

  const mailWelcome = (user: { email: string }): void => {
    mail({
      kind: "welcome",
      to: user.email,
      url: `${BETTER_AUTH_URL}/dashboard`,
      locale: localeOf(user),
    })
  }

  /**
   * True when a plain confirmation link may confirm the account: it still
   * waits on its invite, and nobody signed up for its address again (#393).
   */
  const confirmsByLink = async (userId: string): Promise<boolean> => {
    const [account] = await db
      .select({ pendingInvite: users.pendingInvite })
      .from(users)
      .where(eq(users.id, userId))
    if (account === undefined || account.pendingInvite === null) return false
    const [again] = await db
      .select({ id: verifications.id })
      .from(verifications)
      .where(
        and(
          eq(verifications.identifier, `${SIGNED_UP_AGAIN}${userId}`),
          gt(verifications.expiresAt, new Date())
        )
      )
    return again === undefined
  }

  /**
   * A reset proves the inbox as a confirmation link does, and its opener chose
   * the password, so it confirms the email too (#393). The invite rules of #363 hold.
   */
  const confirmByReset = async (user: {
    id: string
    email: string
  }): Promise<void> => {
    if (!(await confirmInvite(db, user.id, new Date()))) return
    const confirmed = await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(and(eq(users.id, user.id), eq(users.emailVerified, false)))
      .run()
    if (confirmed.meta.changes === 1) mailWelcome(user)
  }

  /**
   * What a confirmation link answers when its account may no longer be
   * confirmed (#363): the same as Better Auth's own answer to a dead link.
   */
  const deadLink = (request: Request | undefined): APIError => {
    const callbackURL =
      request && new URL(request.url).searchParams.get("callbackURL")
    if (!callbackURL) {
      return new APIError("UNAUTHORIZED", {
        code: "INVALID_TOKEN",
        message: "Invalid token",
      })
    }
    // Better Auth's origin check vetted it before this could run.
    const landing = new URL(callbackURL, BETTER_AUTH_URL)
    landing.searchParams.set("error", "INVALID_TOKEN")
    return new APIError("FOUND", undefined, { location: landing.toString() })
  }

  /** True when a sign-up failed only because another one just took its email. */
  const lostEmailRace = async (
    returned: unknown,
    body: unknown
  ): Promise<boolean> => {
    const email = bodyField(body, "email")
    if (
      !(returned instanceof APIError) ||
      returned.body?.code !== "FAILED_TO_CREATE_USER" ||
      typeof email !== "string"
    ) {
      return false
    }
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
    return user !== undefined
  }

  /**
   * The start of a Google sign-in. A sign-up (`requestSignUp`) needs the Terms
   * and an open invite, checked here and handed to the callback (#107).
   */
  const checkGoogleStart = async (body: unknown): Promise<void> => {
    // No One Tap or ID-token sign-in: only the redirect, which carries the state.
    if (
      bodyField(body, "provider") !== GOOGLE ||
      bodyField(body, "idToken") !== undefined
    ) {
      throw new APIError("NOT_FOUND")
    }
    // Only a sign-in can ask for a sign-up; `/link-social` never makes an account.
    if (bodyField(body, "requestSignUp") !== true) return
    if (!acceptsTerms(body)) {
      throw refusal(
        "TERMS_NOT_ACCEPTED",
        "Accept the Terms of Service to sign up"
      )
    }
    const hash = await bodyInviteHash(body)
    if (hash === null || !(await isInviteOpen(db, hash))) throw inviteInvalid()
    await addOAuthServerContext({
      [OAUTH_INVITE]: hash,
      [OAUTH_TERMS]: TERMS_VERSION,
    })
  }

  return {
    appName: BRAND.name,
    // The trusted origin, and `https` is what marks cookies `Secure`.
    baseURL: BETTER_AUTH_URL,
    // Locally, also the dev server opened from a phone (`isTrustedOrigin`).
    trustedOrigins: (request) => {
      const origin = request?.headers.get("Origin")
      return isTrustedOrigin(origin, BETTER_AUTH_URL) ? [origin] : []
    },
    secret: BETTER_AUTH_SECRET,
    disabledPaths: UNUSED_AUTH_PATHS.filter(
      (path) =>
        !(emails && EMAIL_AUTH_PATHS.has(path)) &&
        !(google && GOOGLE_AUTH_PATHS.has(path))
    ),
    onAPIError: {
      // Where a failed Google sign-in lands when it can't say where it started.
      errorURL: `${BETTER_AUTH_URL}/signin`,
      // Hands an unexpected error to `handleError`. Better Auth would print it
      // with a failed query's values (docs/security.md, "Logs and privacy").
      throw: true,
    },
    logger: { log: logAuth },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      usePlural: true,
      schema: {
        users,
        sessions,
        accounts,
        verifications,
        rateLimits,
        passkeys,
      },
    }),
    ...(google && {
      socialProviders: {
        google: {
          clientId: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
          // A new account needs an invite and the Terms: only `/signup` asks
          // for one (`requestSignUp`), and `hooks.before` checks both.
          disableImplicitSignUp: true,
          // Lets a learner with two Google accounts pick the right one.
          prompt: "select_account",
        },
      },
    }),
    account: {
      // Nothing of Google's is kept to refresh, so a sign-in writes nothing.
      updateAccountOnSignIn: false,
      accountLinking: {
        enabled: true,
        // Said out loud: Google joins an email account only when Google has
        // verified the address and so has LingoBlack (docs/security.md).
        trustedProviders: [],
        requireLocalEmailVerified: true,
        allowDifferentEmails: false,
        updateUserInfoOnLink: false,
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      // No session until the email is confirmed. Sign-up then answers the
      // same for a new and a registered email (docs/security.md, #175).
      requireEmailVerification: emails,
      // Whoever knew the old password is signed out everywhere.
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await endOtherAccess(db, user.id)
        if (emails && !user.emailVerified) await confirmByReset(user)
      },
      resetPasswordTokenExpiresIn: LINK_SECONDS,
      ...(emails && {
        sendResetPassword: async ({ user, url }) => {
          // Klopo has no password and must never get one (security audit, 2026-11-20).
          if (isReservedEmail(user.email)) return
          mail({ kind: "reset", to: user.email, url, locale: localeOf(user) })
        },
        // The real owner hears about it. Not confirmed yet? The first link
        // stops working, and the new one's opener chooses the password (#393).
        onExistingUserSignUp: async ({ user }) => {
          if (user.emailVerified) {
            mail({
              kind: "existingAccount",
              to: user.email,
              url: `${BETTER_AUTH_URL}/forgot-password`,
              locale: localeOf(user),
            })
            return
          }
          // After the answer, like the email: a new address waits on neither.
          later(
            runTogether(db, [
              keepForAnHour(`${SIGNED_UP_AGAIN}${user.id}`, user.id),
            ]),
            "sign-up again mark"
          )
          mailPasswordLink(user, requestNote(SIGN_UP_CALLBACK))
        },
      }),
    },
    ...(emails && {
      emailVerification: {
        sendOnSignUp: true,
        // An account made before emails were on confirms at its next sign-in.
        sendOnSignIn: true,
        // Opening a link changes no session: whoever is signed in stays, and
        // nobody is signed in by a link someone else sent them (#393).
        autoSignInAfterVerification: false,
        expiresIn: LINK_SECONDS,
        // The plain link goes once, from the sign-up that made the account.
        // A sign-in or a resend finds one that already existed (#393).
        sendVerificationEmail: async ({ user, url }, request) => {
          const madeNow =
            request !== undefined &&
            new URL(request.url).pathname.endsWith("/sign-up/email")
          if (!madeNow) {
            mailPasswordLink(user, new URL(url).searchParams.get("callbackURL"))
            return
          }
          mail({ kind: "verify", to: user.email, url, locale: localeOf(user) })
        },
        // Now the invite is used up, not at sign-up (#363). Before Better Auth
        // marks the email confirmed, so a refusal here leaves it unconfirmed.
        beforeEmailVerification: async (user, request) => {
          if (
            !(await confirmsByLink(user.id)) ||
            !(await confirmInvite(db, user.id, new Date()))
          ) {
            throw deadLink(request)
          }
        },
        // Runs once: an address already confirmed never gets here again.
        afterEmailVerification: async (user) => {
          mailWelcome(user)
        },
      },
    }),
    user: {
      additionalFields: {
        // The app's language for this learner. Never set from a sign-up body.
        uiLocale: {
          type: "string",
          required: false,
          defaultValue: "en",
          input: false,
        },
        // Which Terms the learner accepted, and when. Only the server sets them.
        termsVersion: { type: "string", required: false, input: false },
        termsAcceptedAt: { type: "date", required: false, input: false },
        // The invite an unconfirmed account waits on (#363). Never sent out.
        pendingInvite: {
          type: "string",
          required: false,
          input: false,
          returned: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Tidies the name (`false` refuses it), records the Terms `hooks.before`
          // checked, then claims the invite (README, "Invite codes"). Google (#107) too.
          before: async (user, ctx) => {
            checkProfileFields(user)
            const oauth = isOAuthCallback(ctx)
            // Google's word is the only proof of the inbox a Google sign-up
            // gives, with account emails on or off (#393).
            if (oauth && user.emailVerified !== true) {
              throw refusal(
                "GOOGLE_EMAIL_UNVERIFIED",
                "Google hasn't verified that email address"
              )
            }
            const name =
              typeof user.name === "string" ? savableName(user.name) : null
            if (name === null) {
              // Google's name can't be fixed in a form, so say why (#107).
              if (!oauth) return false
              throw typeof user.name === "string" &&
                tidyDisplayName(user.name) !== ""
                ? nameReserved()
                : refusal("NAME_REQUIRED", "Enter a name")
            }
            if (
              oauth &&
              (await oauthServerValue(OAUTH_TERMS)) !== TERMS_VERSION
            ) {
              throw refusal(
                "TERMS_NOT_ACCEPTED",
                "Accept the Terms of Service to sign up"
              )
            }
            // With emails on, `hooks.before` took a try and the code waits for
            // the confirmed email. Otherwise it is used up here, at once.
            const waiting = ctx?.request && claims.get(ctx.request)
            if (!waiting) {
              const hash = await inviteHashOf(ctx)
              const claimedAt = new Date()
              if (hash === null || !(await claimInvite(db, hash, claimedAt))) {
                throw inviteInvalid()
              }
              if (ctx?.request) claims.set(ctx.request, { hash, claimedAt })
            }
            return {
              data: {
                ...user,
                name,
                ...(waiting && { pendingInvite: waiting.hash }),
                // Nothing shows Google's picture, so its link isn't kept (#107).
                ...(oauth && { image: null }),
                termsVersion: TERMS_VERSION,
                termsAcceptedAt: new Date(),
              },
            }
          },
          // The users row exists now, so the claimed invite can name it.
          after: async (user, ctx) => {
            if (typeof user.pendingInvite === "string") return
            const hash = await inviteHashOf(ctx)
            if (hash !== null) await recordInviteAccount(db, hash, user.id)
          },
        },
        // The same rule when a learner renames themselves later.
        update: {
          before: async (user) => {
            checkProfileFields(user)
            if (typeof user.name !== "string") return true
            const name = savableName(user.name)
            return name === null ? false : { data: { ...user, name } }
          },
        },
      },
      account: {
        create: {
          before: async (account) => ({ data: withoutProviderTokens(account) }),
        },
        update: {
          before: async (account) => ({ data: withoutProviderTokens(account) }),
        },
      },
    },
    hooks: {
      // Our rules on top of Better Auth's: current Terms, an address that gets mail,
      // no name passing for LingoBlack's, a capital, lowercase and symbol, an invite.
      before: createAuthMiddleware(async (ctx) => {
        checkLanding(ctx.query, BETTER_AUTH_URL)
        checkLanding(ctx.body, BETTER_AUTH_URL)
        if (ctx.path === CALLBACK_ROUTE && !google) {
          throw new APIError("NOT_FOUND")
        }
        if (ctx.path === "/sign-in/social" || ctx.path === "/link-social") {
          await checkGoogleStart(ctx.body)
          return undefined
        }
        // Named by email in the learner's password manager, not by display name.
        if (ctx.path === "/passkey/generate-register-options") {
          const session = await getSessionFromCtx(ctx)
          if (session === null) return undefined
          return {
            context: { query: { ...ctx.query, name: session.user.email } },
          }
        }
        if (ctx.path === RESET_ROUTE && !emails) throw new APIError("NOT_FOUND")
        if (ctx.path === "/sign-up/email" && !acceptsTerms(ctx.body)) {
          throw refusal(
            "TERMS_NOT_ACCEPTED",
            "Accept the Terms of Service to sign up"
          )
        }
        // Klopo's `authors@lingoblack.invalid` among them: taken first, it would
        // stop every course import (#184).
        const email = bodyField(ctx.body, "email")
        if (
          ctx.path === "/sign-up/email" &&
          typeof email === "string" &&
          isReservedEmail(email)
        ) {
          throw refusal(
            "EMAIL_RESERVED",
            "Use an email address that can get mail"
          )
        }
        // Klopo's address gets no reset token: the answer anyone else would get.
        if (
          ctx.path === "/request-password-reset" &&
          typeof email === "string" &&
          isReservedEmail(email)
        ) {
          return ctx.json(RESET_ANSWER)
        }
        // Every reset link opens the reset page, whatever the request asked
        // for, so an email that goes out always holds a link that works (#393).
        if (ctx.path === "/request-password-reset") {
          return {
            context: {
              body: { ...(ctx.body as object), redirectTo: RESET_PATH },
            },
          }
        }
        // Refused here, never by the user hook: with emails on, Better Auth
        // turns that refusal into the same answer as a new account.
        const name = bodyField(ctx.body, "name")
        if (
          ctx.path === "/sign-up/email" &&
          typeof name === "string" &&
          savableName(name) === null
        ) {
          throw tidyDisplayName(name) === ""
            ? refusal("NAME_REQUIRED", "Enter a name")
            : nameReserved()
        }
        // The same: only a new account reaches the user hook, so a refusal
        // there would tell a new address from a registered one (#363).
        if (ctx.path === "/sign-up/email") {
          checkProfileFields({ email, image: bodyField(ctx.body, "image") })
        }
        const callbackURL = bodyField(ctx.body, "callbackURL")
        if (ctx.path === "/sign-up/email" && typeof callbackURL === "string") {
          noteForRequest(SIGN_UP_CALLBACK, callbackURL)
        }
        if (ctx.path === "/update-user") checkRename(ctx.body)
        const password = newPassword(ctx.path, ctx.body)
        if (typeof password === "string" && !meetsPasswordRules(password)) {
          throw refusal(
            "PASSWORD_TOO_WEAK",
            "Password needs a capital, a lowercase letter and a symbol"
          )
        }
        // Before the ~110 ms password hash, so a bad code costs almost nothing (#191).
        // A try is spent before the address is looked up, so no code tells (#363).
        if (ctx.path === "/sign-up/email") {
          const hash = await bodyInviteHash(ctx.body)
          if (hash === null) throw inviteInvalid()
          const taken = emails
            ? await spendInviteTry(
                db,
                hash,
                typeof email === "string" ? email : ""
              )
            : await isInviteOpen(db, hash)
          if (!taken) throw inviteInvalid()
          if (emails && ctx.request) {
            claims.set(ctx.request, { hash, claimedAt: null })
          }
        }
        // A new password signs out every other device, whatever the body asks:
        // whoever knew the old one is shut out too (#175, #244).
        if (ctx.path === "/change-password") {
          return {
            context: {
              body: { ...(ctx.body as object), revokeOtherSessions: true },
            },
          }
        }
        return undefined
      }),
      // A sign-up that claimed an invite and then failed gives it back: two
      // sign-ups racing one email, say. README, "Invite codes".
      after: createAuthMiddleware(async (ctx) => {
        const { returned, newSession } = ctx.context
        if (!(returned instanceof APIError)) {
          if (ctx.path === "/change-password" && newSession) {
            const { userId, token } = newSession.session
            await endOtherAccess(db, userId, token)
          }
          if (ctx.path === "/revoke-other-sessions") {
            const current = await getSessionFromCtx(ctx)
            if (current !== null) {
              const { userId, token } = current.session
              await runTogether(db, [endSessions(db, userId, token)])
            }
          }
        }
        const claim = ctx.request && claims.get(ctx.request)
        // Two sign-ups racing on one new address: the loser answers as it would
        // for a registered one, or two at once would tell them apart (#363).
        const refused =
          returned instanceof APIError &&
          !(
            claim?.claimedAt === null &&
            (await lostEmailRace(returned, ctx.body))
          )
        // Google's way back always ends in a redirect, made or not, and
        // `releaseInvite` leaves a code alone once an account holds it.
        if (claim && (refused || ctx.path === CALLBACK_ROUTE)) {
          await (claim.claimedAt === null
            ? returnInviteTry(db, claim.hash)
            : releaseInvite(db, claim.hash, claim.claimedAt))
        }
        if (!emails || ctx.path !== "/sign-up/email" || refused) {
          return undefined
        }
        // One body for both, with nothing from the request or the account in it.
        // A whole `Response`, or the race above would keep its loser's 422.
        return Response.json({ status: true })
      }),
    },
    rateLimit: {
      // Said out loud: the default only turns on when it detects production,
      // and that detection is Node's, not a Worker's.
      enabled: true,
      // Memory is not shared across Worker instances, so the counts go in D1.
      storage: "database",
      // Sign-in keeps Better Auth's own rule: 3 tries in 10 seconds.
      customRules: {
        "/sign-up/email": SIGN_UP_LIMIT,
        "/sign-in-methods": SIGN_IN_METHODS_LIMIT,
        "/passkey/generate-authenticate-options": PASSKEY_OPTIONS_LIMIT,
        "/passkey/verify-authentication": PASSKEY_SIGN_IN_LIMIT,
        "/passkey/generate-register-options": PASSKEY_OPTIONS_LIMIT,
        "/passkey/verify-registration": PASSKEY_OPTIONS_LIMIT,
        "/send-verification-email": EMAIL_REQUEST_LIMIT,
        "/request-password-reset": EMAIL_REQUEST_LIMIT,
      },
    },
    advanced: {
      // Cloudflare sets this header itself. Any client can send the default,
      // `X-Forwarded-For`, and so pretend to be a new address on every try.
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
      // Both default to off under a test runner. Never turn either on.
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
    // Refuses a new password found in a known breach. Only the first five
    // characters of its SHA-1 hash leave the Worker (docs/security.md).
    plugins: [
      haveIBeenPwned(),
      // One relying party per environment: a passkey made on staging never
      // signs in on lingoblack.com (docs/security.md, "Passkeys").
      passkey({
        rpID: site.hostname,
        rpName: BRAND.name,
        origin: site.origin,
        // Sign-in asks for no email, so the passkey must hold the account.
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "preferred",
        },
        registration: {
          afterVerification: async ({ verification }) => {
            const { registrationInfo } = verification
            // One passkey, one account: refused by name, before the unique index would.
            const [taken] =
              registrationInfo === undefined
                ? []
                : await db
                    .select({ id: passkeys.id })
                    .from(passkeys)
                    .where(
                      eq(passkeys.credentialID, registrationInfo.credential.id)
                    )
                    .limit(1)
            if (taken !== undefined) {
              throw refusal(
                "PASSKEY_TAKEN",
                "That passkey is already on an account"
              )
            }
            const name = getAuthenticatorName(registrationInfo?.aaguid)
            return name === undefined ? undefined : { name }
          },
        },
      }),
      signInMethodsPlugin({ google }),
    ],
    telemetry: { enabled: false },
  }
}

// A Worker only learns its environment per request, so build once per `env`.
const cache = new WeakMap<Env, Auth>()

/** Better Auth for this Worker's environment. */
export function auth(env: Env): Auth {
  const cached = cache.get(env)
  if (cached !== undefined) return cached

  const created = betterAuth(authOptions(env))
  cache.set(env, created)
  return created
}
