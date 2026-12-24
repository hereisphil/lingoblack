import { BRAND } from "@workspace/schemas/brand"

/** The account emails LingoBlack sends (#175). Transactional only: no promotions. */
export type AccountEmailKind =
  "verify" | "choosePassword" | "reset" | "existingAccount" | "welcome"

/** The app languages an email can be written in (`uiLocale`, docs/i18n.md). */
type EmailLocale = "en" | "es-419"

/** The footer's words. The links themselves are built in `render.ts`. */
type FooterCopy = { privacy: string; terms: string; copyright: string }

/**
 * One email's copy. `{brand}`, `{owner}` and `{year}` are filled in, and
 * names are never translated. Each line is one paragraph; `action` is the button.
 */
export type EmailTemplate = {
  subject: string
  preview: string
  lines: readonly string[]
  action: string
  after: readonly string[]
  /** Who signs it, a line each. Empty when nobody does (#331). */
  signature: readonly string[]
  /** Why the person got this email. Stands in for an unsubscribe link. */
  reason: string
  /** Under the button, before the link written out. */
  linkHelp: string
  footer: FooterCopy
}

type LocaleCopy = {
  linkHelp: string
  footer: FooterCopy
  emails: Record<AccountEmailKind, Omit<EmailTemplate, "linkHelp" | "footer">>
}

const enEmails: LocaleCopy["emails"] = {
  verify: {
    subject: "Confirm your email for {brand}",
    preview: "One tap and your account is ready.",
    lines: [
      "Thanks for joining {brand}!",
      "Tap the button to confirm your email address.",
    ],
    action: "Confirm my email",
    after: [
      "The link works for one hour.",
      "Didn't sign up? You can ignore this email.",
    ],
    signature: [],
    reason: "You got this email because someone signed up with this address.",
  },
  // Confirms an account that was already waiting: its opener sets the password (#393).
  choosePassword: {
    subject: "Finish setting up your {brand} account",
    preview: "Choose your password to confirm your email.",
    lines: [
      "Your {brand} account is almost ready.",
      "Tap the button to choose your password.",
      "That confirms your email address too.",
    ],
    action: "Choose my password",
    after: [
      "The link works for one hour.",
      "Any password chosen before stops working, so only you can sign in.",
      "Didn't sign up? You can ignore this email.",
    ],
    signature: [],
    reason: "You got this email because someone used this address at {brand}.",
  },
  reset: {
    subject: "Reset your {brand} password",
    preview: "Choose a new password for your account.",
    lines: [
      "Someone asked to reset your {brand} password.",
      "Tap the button to choose a new one.",
    ],
    action: "Choose a new password",
    after: [
      "The link works for one hour.",
      "Didn't ask for this? Ignore this email. Your password stays the same.",
    ],
    signature: [],
    reason: "You got this email because someone asked for a password reset.",
  },
  existingAccount: {
    subject: "Someone tried to sign up with your email",
    preview: "You already have a {brand} account.",
    lines: [
      "Someone tried to create a {brand} account with this email.",
      "You already have one, so nothing changed.",
      "Forgot your password? You can choose a new one.",
    ],
    action: "Reset my password",
    after: ["Wasn't you? You can ignore this email."],
    signature: [],
    reason: "You got this email because someone used this address to sign up.",
  },
  welcome: {
    subject: "Welcome to {brand}!",
    preview: "Your email is confirmed. Your first words are waiting.",
    lines: [
      "Your email is confirmed. Welcome to {brand}!",
      "Every word comes with a picture and a short story.",
      "Each word comes back right before you would forget it.",
      "A few minutes a day is enough.",
    ],
    action: "Go to my courses",
    after: [
      "Questions or ideas? Reply to this email. It reaches me.",
      "See you soon!",
    ],
    signature: ["{owner}", "Developer of {brand}"],
    reason: "We send this email once, after you confirm your address.",
  },
}

const en: LocaleCopy = {
  linkHelp: "Button not working? Paste this link into your browser:",
  footer: {
    privacy: "Privacy Policy",
    terms: "Terms",
    copyright: "© {year} {brand}",
  },
  emails: enEmails,
}

/**
 * Copy by locale. A locale without its own copy gets English, so `es-419`
 * is added here as one more entry, with no change anywhere else.
 */
const templates: Partial<Record<EmailLocale, LocaleCopy>> = { en }

/** Who signs the welcome email. A name, so never translated. */
const OWNER = "Phillip Cantu"

/** `kind`'s copy in `locale`, placeholders filled, or English. `now` dates the footer. */
export function emailCopy(
  kind: AccountEmailKind,
  locale: string | null | undefined,
  now: Date = new Date()
): EmailTemplate {
  const values: Record<string, string> = {
    brand: BRAND.name,
    owner: OWNER,
    year: String(now.getUTCFullYear()),
  }
  const fill = (text: string): string =>
    text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
  const copy = templates[locale as EmailLocale] ?? en
  const template = copy.emails[kind]
  return {
    subject: fill(template.subject),
    preview: fill(template.preview),
    lines: template.lines.map(fill),
    action: fill(template.action),
    after: template.after.map(fill),
    signature: template.signature.map(fill),
    reason: fill(template.reason),
    linkHelp: fill(copy.linkHelp),
    footer: {
      privacy: fill(copy.footer.privacy),
      terms: fill(copy.footer.terms),
      copyright: fill(copy.footer.copyright),
    },
  }
}
