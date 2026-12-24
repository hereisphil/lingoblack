import { describe, expect, it } from "vitest"

import { emailCopy, type AccountEmailKind } from "./messages"
import { renderEmail } from "./render"

const KINDS: AccountEmailKind[] = [
  "verify",
  "choosePassword",
  "reset",
  "existingAccount",
  "welcome",
]

/** Every line of copy one email has. */
function linesOf(kind: AccountEmailKind): string[] {
  const copy = emailCopy(kind, "en")
  return [
    copy.subject,
    copy.preview,
    ...copy.lines,
    copy.action,
    ...copy.after,
    ...copy.signature,
    copy.reason,
    copy.linkHelp,
    copy.footer.privacy,
    copy.footer.terms,
    copy.footer.copyright,
  ]
}

describe("account email copy", () => {
  it.each(KINDS)("%s fills every placeholder, with no em dash", (kind) => {
    for (const line of linesOf(kind)) {
      expect(line).not.toMatch(/[{}]/)
      expect(line).not.toContain("—")
    }
  })

  // Long sentences translate badly (i18n-foundations.mdc).
  it.each(KINDS)("%s keeps every sentence to 12 words or fewer", (kind) => {
    const sentences = linesOf(kind).flatMap((line) =>
      line.split(/(?<=[.!?:])\s+/)
    )
    for (const sentence of sentences) {
      expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(12)
    }
  })

  it("falls back to English for a locale with no copy of its own", () => {
    expect(emailCopy("welcome", "es-419")).toEqual(emailCopy("welcome", "en"))
    expect(emailCopy("welcome", null)).toEqual(emailCopy("welcome", "en"))
  })
})

describe("renderEmail", () => {
  const url =
    "https://lingoblack.com/api/auth/verify-email?token=a.b&callbackURL=%2F"
  const site = "https://lingoblack.com"
  const staging = "https://staging.lingoblack.test"
  const now = new Date("2027-03-04T00:00:00Z")

  it.each(KINDS)("%s ends with the footer, as text and as HTML", (kind) => {
    const copy = emailCopy(kind, "en", now)
    const email = renderEmail(copy, url, site)

    expect(email.text).toContain(copy.reason)
    expect(email.text).toContain("LingoBlack: https://lingoblack.com/\n")
    expect(email.text).toContain(
      "Privacy Policy: https://lingoblack.com/privacy\n"
    )
    expect(email.text).toContain("Terms: https://lingoblack.com/terms\n")
    expect(email.text.endsWith("© 2027 LingoBlack")).toBe(true)

    expect(email.html).toContain(`>${copy.reason}</p>`)
    expect(email.html).toMatch(
      /<a href="https:\/\/lingoblack\.com\/" [^>]*>LingoBlack<\/a>/
    )
    expect(email.html).toMatch(
      /<a href="https:\/\/lingoblack\.com\/privacy" [^>]*>Privacy Policy<\/a>/
    )
    expect(email.html).toMatch(
      /<a href="https:\/\/lingoblack\.com\/terms" [^>]*>Terms<\/a>/
    )
    expect(email.html).toContain("© 2027 LingoBlack</p>")
  })

  it("links the footer to the site the email came from", () => {
    const email = renderEmail(emailCopy("reset", "en"), url, staging)

    for (const path of ["/", "/privacy", "/terms"]) {
      expect(email.text).toContain(`: ${staging}${path}\n`)
      expect(email.html).toContain(`href="${staging}${path}"`)
    }
    expect(email.html).not.toContain('href="https://lingoblack.com/"')
  })

  // Opting out of these would lock someone out of confirming or resetting.
  // The welcome email goes once, so it has nothing to turn off either (#331).
  it.each(KINDS)("%s has no unsubscribe link, and says why it came", (kind) => {
    const copy = emailCopy(kind, "en")
    const email = renderEmail(copy, url, site)

    expect(`${email.text}${email.html}`).not.toMatch(/unsubscribe|opt out/i)
    expect(copy.reason).not.toBe("")
  })

  it("signs the welcome email, and no other", () => {
    for (const kind of KINDS) {
      const copy = emailCopy(kind, "en")
      const email = renderEmail(copy, url, site)
      const signed = kind === "welcome"

      expect(copy.signature.length > 0, kind).toBe(signed)
      expect(
        email.text.includes("Phillip Cantu\nDeveloper of LingoBlack")
      ).toBe(signed)
      expect(
        email.html.includes("Phillip Cantu<br>Developer of LingoBlack")
      ).toBe(signed)
      expect(email.text.includes("Reply to this email.")).toBe(signed)
    }
  })

  it("declares light and dark, and keeps the button amber in both", () => {
    const { html } = renderEmail(emailCopy("verify", "en"), url, site)

    expect(html).toContain('<meta name="color-scheme" content="light dark">')
    expect(html).toContain(
      '<meta name="supported-color-schemes" content="light dark">'
    )
    expect(html).toMatch(
      /prefers-color-scheme:dark\)\{.*\.lb-button\{background:#f59e0b!important;color:#18181b!important\}/
    )
    expect(html).toMatch(
      /class="lb-button"[^>]*style="[^"]*background:#f59e0b;color:#18181b/
    )
  })

  it("writes the link into the text and, escaped, into the HTML", () => {
    const email = renderEmail(emailCopy("verify", "en"), url, site)

    expect(email.subject).toBe("Confirm your email for LingoBlack")
    expect(email.text).toContain(`Confirm my email: ${url}`)
    expect(email.html).toContain(`href="${url.replace("&", "&amp;")}"`)
    expect(email.html).not.toContain("token=a.b&callbackURL")
  })

  it("escapes markup in a link, so a link can never break out of its attribute", () => {
    const email = renderEmail(
      emailCopy("reset", "en"),
      'https://x.test/"><script>',
      site
    )

    expect(email.html).not.toContain("<script>")
    expect(email.html).toContain("&quot;&gt;&lt;script&gt;")
  })
})
