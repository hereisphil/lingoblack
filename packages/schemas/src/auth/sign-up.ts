import { z } from "zod"

import { displayNameSchema } from "./display-name"
import { inviteCodeSchema } from "./invite"

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
/** The longest address SMTP carries (RFC 5321). The API refuses longer ones too. */
export const EMAIL_MAX_LENGTH = 254

export const PASSWORD_TOO_SHORT_MESSAGE = `Password must be at least ${String(PASSWORD_MIN_LENGTH)} characters.`
export const PASSWORD_TOO_LONG_MESSAGE = `Use ${String(PASSWORD_MAX_LENGTH)} characters or fewer.`

/**
 * The Terms of Service a learner accepts at sign-up: their "last updated"
 * date. Change it whenever the Terms change in a way that matters (#170).
 */
export const TERMS_VERSION = "2026-12-21"

/**
 * What a password needs besides its length. Unicode classes, so "É" is a
 * capital letter and "¿" is a symbol, the same in every learner's alphabet.
 */
const PASSWORD_RULES = [
  { pattern: /\p{Lu}/u, message: "Add a capital letter." },
  { pattern: /\p{Ll}/u, message: "Add a lowercase letter." },
  { pattern: /[\p{P}\p{S}]/u, message: "Add a symbol, like ! or #." },
] as const

/**
 * True when a password has a capital letter, a lowercase letter and a symbol.
 * The API runs it on every new password, so the form is never the only check.
 */
export function meetsPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every(({ pattern }) => pattern.test(password))
}

/** A new password: its length, then one message for each rule it misses. */
export const passwordSchema = PASSWORD_RULES.reduce(
  (schema, { pattern, message }) => schema.regex(pattern, message),
  z
    .string()
    .min(PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE)
    .max(PASSWORD_MAX_LENGTH, PASSWORD_TOO_LONG_MESSAGE)
)

/**
 * Top-level domains that never deliver mail (RFC 2606, RFC 6761). Klopo, the
 * starter author, has one, so no learner may: they'd take its address first.
 */
const RESERVED_EMAIL_DOMAINS = new Set([
  "invalid",
  "test",
  "example",
  "localhost",
])

/** True when an address ends in a reserved domain, in any case, trailing dot or not. */
export function isReservedEmail(email: string): boolean {
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase()
  const topLevel = domain.replace(/\.$/, "").split(".").at(-1) ?? ""
  return RESERVED_EMAIL_DOMAINS.has(topLevel)
}

/** Sign-up form input, and the body of `POST /api/auth/sign-up/email`. */
export const signUpSchema = z.object({
  /** The beta's single-use invite code (#191). First, as on the form. */
  inviteCode: inviteCodeSchema,
  name: displayNameSchema,
  email: z
    .email("Enter a valid email address.")
    .max(
      EMAIL_MAX_LENGTH,
      `Use ${String(EMAIL_MAX_LENGTH)} characters or fewer.`
    )
    .refine(
      (email) => !isReservedEmail(email),
      "Use an email address that can get mail."
    ),
  password: passwordSchema,
  /** The Terms the learner ticked: `TERMS_VERSION`, or "" when unticked. */
  acceptedTermsVersion: z.literal(
    TERMS_VERSION,
    "Check the box to accept the Terms of Service."
  ),
})

export type SignUpInput = z.infer<typeof signUpSchema>
