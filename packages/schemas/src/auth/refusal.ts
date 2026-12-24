/**
 * The codes LingoBlack's own auth rules refuse with, beside Better Auth's. The API sends
 * codes, never sentences, and the web maps each to copy (`apps/web/src/lib/auth-messages.ts`).
 */
export const AUTH_REFUSAL_CODES = [
  "INVITE_INVALID",
  "EMAIL_RESERVED",
  "EMAIL_TOO_LONG",
  "GOOGLE_EMAIL_UNVERIFIED",
  "IMAGE_INVALID",
  "NAME_REQUIRED",
  "NAME_RESERVED",
  "NAME_TOO_LONG",
  "ONLY_NAME_CHANGES",
  "PASSKEY_TAKEN",
  "PASSWORD_TOO_WEAK",
  "TERMS_NOT_ACCEPTED",
] as const

export type AuthRefusalCode = (typeof AUTH_REFUSAL_CODES)[number]
