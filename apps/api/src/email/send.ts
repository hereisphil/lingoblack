import { BRAND } from "@workspace/schemas/brand"

import type { Database } from "../db/client"
import { later } from "../lib/background"
import { consume, type Limit } from "../lib/rate-limit"
import { emailCopy, type AccountEmailKind } from "./messages"
import { renderEmail } from "./render"

/** The one address LingoBlack mails from. wrangler.jsonc allows no other. */
const SENDER = { email: "no-reply@lingoblack.com", name: BRAND.name }

/** Where a reply goes, since `SENDER` reads no mail. #333's inbox replaces it here. */
const REPLY_TO = "hello@phillipcantu.com"

/**
 * Account emails one inbox may get, of every kind together. Past it they are
 * dropped, never refused, so the form can't flood an inbox or tell you so.
 */
const INBOX_LIMIT: Limit = { windowSeconds: 60 * 60, max: 5 }

/** Email Service's own refusals, the ones worth naming in a log (#175). */
const KNOWN_FAILURES = new Set([
  "E_RECIPIENT_PLAN_RESTRICTED",
  "E_RECIPIENT_NOT_ALLOWED",
  "E_RECIPIENT_SUPPRESSED",
  "E_DAILY_LIMIT_EXCEEDED",
  "E_RATE_LIMIT_EXCEEDED",
  "E_SENDER_DOMAIN_NOT_AVAILABLE",
  "E_SENDER_DOMAIN_NOT_CONFIGURED",
  "E_EMAIL_SENDING_NOT_READY",
  "E_ACCOUNT_SUSPENDED",
  "E_DELIVERY_FAILED",
])

/** The `code` Email Service put on a failed send, or `UNKNOWN`. */
function failureCode(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined
  return typeof code === "string" && KNOWN_FAILURES.has(code) ? code : "UNKNOWN"
}

/** SHA-256 of the address, so the count's key never holds the address itself. */
async function inboxKey(address: string): Promise<string> {
  const bytes = new TextEncoder().encode(address.trim().toLowerCase())
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
  return `lingoblack|account-email|inbox:${hex}`
}

export type AccountEmail = {
  kind: AccountEmailKind
  /** The learner's address. Never logged. */
  to: string
  /** What the button opens. */
  url: string
  /** The learner's `uiLocale`. */
  locale?: string | null | undefined
}

/** What a send needs. `site` is `BETTER_AUTH_URL`, so a staging footer links to staging. */
type Outbox = { mailer: SendEmail; db: Database; site: string }

/** Sends now. A refusal is logged by its code alone, with no address. */
async function deliver(
  { mailer, db, site }: Outbox,
  email: AccountEmail
): Promise<void> {
  // The welcome email goes once per account, so only the others count.
  const counted = email.kind !== "welcome"
  const budget = counted
    ? await consume(db, await inboxKey(email.to), INBOX_LIMIT, Date.now())
    : { allowed: true }
  if (!budget.allowed) {
    console.warn("account email dropped", {
      kind: email.kind,
      code: "INBOX_LIMIT",
    })
    return
  }
  const copy = emailCopy(email.kind, email.locale)
  const message = renderEmail(copy, email.url, site)
  try {
    await mailer.send({
      from: SENDER,
      to: email.to,
      replyTo: REPLY_TO,
      ...message,
    })
  } catch (error) {
    console.error("account email not sent", {
      kind: email.kind,
      code: failureCode(error),
    })
  }
}

/**
 * Sends after the answer goes out. Sign-up, reset and resend answer the same
 * whether or not an email went, and take as long (docs/security.md).
 */
export function sendLater(outbox: Outbox, email: AccountEmail): void {
  later(deliver(outbox, email), `${email.kind} email`)
}
