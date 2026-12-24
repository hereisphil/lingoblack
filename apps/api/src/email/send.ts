import { BRAND } from "@workspace/schemas/brand"

import type { Database } from "../db/client"
import { later } from "../lib/background"
import { consume, giveBack, type Limit } from "../lib/rate-limit"
import { emailCopy, type AccountEmailKind } from "./messages"
import { renderEmail } from "./render"

/** Phillip's inbox (#333). Every reply goes here, whoever the sender is (#364). */
const REPLY_TO = "phil@lingoblack.com"

/** A sender as Email Service takes it: the address and the name shown. */
type Sender = { email: string; name: string }

/** Sends the automatic emails. Nobody signs them, and it reads no mail. */
const NO_REPLY: Sender = { email: "no-reply@lingoblack.com", name: BRAND.name }

/** Sends the welcome email, the one Phillip signs and asks a reply to. */
const OWNER: Sender = { email: REPLY_TO, name: `Phil at ${BRAND.name}` }

/** Who an email is from. wrangler.jsonc allows these two addresses only. */
function senderOf(kind: AccountEmailKind): Sender {
  return kind === "welcome" ? OWNER : NO_REPLY
}

/**
 * Account emails one inbox may get of each `InboxCount` (#393). Past it they
 * are dropped, never refused, so the form can't flood an inbox or tell you so.
 */
const INBOX_LIMIT: Limit = { windowSeconds: 60 * 60, max: 5 }

/** The counts one inbox has. Both links that confirm an email share one. */
type InboxCount = "confirm" | "reset" | "existingAccount"

/** The count an email is on, or `null` for the welcome email: one per account. */
function inboxCountOf(kind: AccountEmailKind): InboxCount | null {
  if (kind === "welcome") return null
  return kind === "verify" || kind === "choosePassword" ? "confirm" : kind
}

const DAY_SECONDS = 24 * 60 * 60

/**
 * Account emails the whole site sends in a day (#393): the 3,000 a month that
 * Workers Paid includes, a day at a time. docs/security.md, "Flooding an inbox".
 */
const SITE_LIMIT: Limit = { windowSeconds: DAY_SECONDS, max: 100 }

/** The share of `SITE_LIMIT` that resets and notices may use. The rest confirms. */
const SITE_OTHER_LIMIT: Limit = { windowSeconds: DAY_SECONDS, max: 60 }

const SITE_KEY = "lingoblack|account-email|site"
const SITE_OTHER_KEY = "lingoblack|account-email|site-other"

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
async function inboxKey(address: string, count: InboxCount): Promise<string> {
  const bytes = new TextEncoder().encode(address.trim().toLowerCase())
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
  return `lingoblack|account-email|inbox:${count}:${hex}`
}

export type AccountEmail = {
  kind: AccountEmailKind
  /** The learner's address. Never logged. */
  to: string
  /** What the button opens. A function makes it only once the email may go. */
  url: string | (() => Promise<string>)
  /** The learner's `uiLocale`. */
  locale?: string | null | undefined
}

/** What a send needs. `site` is `BETTER_AUTH_URL`, so a staging footer links to staging. */
type Outbox = { mailer: SendEmail; db: Database; site: string }

type DropCode = "INBOX_LIMIT" | "SITE_LIMIT"

/**
 * Counts one email against every limit it is under. `dropped` says which one
 * had no room, and `spent` lists the counts it took, to return if no email goes.
 */
async function spendCounts(
  db: Database,
  email: AccountEmail,
  now: number
): Promise<{ dropped: DropCode | null; spent: string[] }> {
  const count = inboxCountOf(email.kind)
  // Resets and notices stop first, so a flood of them leaves room to confirm.
  const other = count === "reset" || count === "existingAccount"
  const steps: [string, Limit, DropCode][] = []
  if (count !== null) {
    steps.push([await inboxKey(email.to, count), INBOX_LIMIT, "INBOX_LIMIT"])
  }
  if (other) steps.push([SITE_OTHER_KEY, SITE_OTHER_LIMIT, "SITE_LIMIT"])
  steps.push([SITE_KEY, SITE_LIMIT, "SITE_LIMIT"])
  const spent: string[] = []
  for (const [key, limit, code] of steps) {
    const decision = await consume(db, key, limit, now)
    if (!decision.allowed) return { dropped: code, spent }
    spent.push(key)
  }
  return { dropped: null, spent }
}

/** Returns the counts an email took when it never went out (#393). */
async function returnCounts(db: Database, spent: string[]): Promise<void> {
  for (const key of spent) await giveBack(db, key, 1)
}

/** Sends now. A refusal is logged by its code alone, with no address. */
async function deliver(
  { mailer, db, site }: Outbox,
  email: AccountEmail
): Promise<void> {
  const { dropped, spent } = await spendCounts(db, email, Date.now())
  if (dropped !== null) {
    await returnCounts(db, spent)
    // Past the site's count is the owner's alert: no account email goes today.
    const log = dropped === "SITE_LIMIT" ? console.error : console.warn
    log("account email dropped", { kind: email.kind, code: dropped })
    return
  }
  const url = typeof email.url === "string" ? email.url : await email.url()
  const copy = emailCopy(email.kind, email.locale)
  const message = renderEmail(copy, url, site)
  try {
    await mailer.send({
      from: senderOf(email.kind),
      to: email.to,
      replyTo: REPLY_TO,
      ...message,
    })
  } catch (error) {
    // A send the provider refused uses up none of the inbox's or the site's counts.
    await returnCounts(db, spent)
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
