import { BRAND } from "@workspace/schemas/brand"

import type { EmailTemplate } from "./messages"

/** What `SendEmail.send` takes besides the addresses. */
export type RenderedEmail = { subject: string; text: string; html: string }

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? "")
}

/** The footer's three links, on the site the email came from. */
type FooterLinks = { home: string; privacy: string; terms: string }

function footerLinks(site: string): FooterLinks {
  return {
    home: new URL("/", site).href,
    privacy: new URL("/privacy", site).href,
    terms: new URL("/terms", site).href,
  }
}

/** Plain text first: some readers show only it, and it never fails to render. */
function renderText(copy: EmailTemplate, url: string, site: string): string {
  const links = footerLinks(site)
  const footer = [
    `${BRAND.name}: ${links.home}`,
    `${copy.footer.privacy}: ${links.privacy}`,
    `${copy.footer.terms}: ${links.terms}`,
    copy.footer.copyright,
  ]
  return [
    ...copy.lines,
    `${copy.action}: ${url}`,
    ...copy.after,
    ...(copy.signature.length > 0 ? [copy.signature.join("\n")] : []),
    copy.reason,
    footer.join("\n"),
  ].join("\n\n")
}

const paragraph =
  'class="lb-text" style="margin:0 0 16px;font-size:16px;line-height:24px;color:#18181b"'

const footerLink = 'style="color:#52525b;text-decoration:underline"'

// A mail app that honors the declared schemes uses these and recolors nothing.
// One that ignores <style> keeps the light look from the inline styles.
const DARK_STYLES = [
  ":root{color-scheme:light dark;supported-color-schemes:light dark}",
  "@media (prefers-color-scheme:dark){",
  ".lb-page{background:#09090b!important}",
  ".lb-card{background:#18181b!important}",
  ".lb-text{color:#fafafa!important}",
  ".lb-muted,.lb-muted a{color:#a1a1aa!important}",
  ".lb-button{background:#f59e0b!important;color:#18181b!important}",
  "}",
].join("")

function renderFooter(copy: EmailTemplate, site: string): string {
  const links = footerLinks(site)
  const link = (href: string, label: string): string =>
    `<a href="${escapeHtml(href)}" ${footerLink}>${escapeHtml(label)}</a>`
  return [
    '<div class="lb-muted" style="max-width:480px;margin:0 auto;padding:24px 32px 0;font-size:13px;line-height:20px;color:#52525b;text-align:center">',
    `<p style="margin:0 0 8px">${escapeHtml(copy.reason)}</p>`,
    '<p style="margin:0 0 8px">',
    [
      link(links.home, BRAND.name),
      link(links.privacy, copy.footer.privacy),
      link(links.terms, copy.footer.terms),
    ].join(" &middot; "),
    "</p>",
    `<p style="margin:0">${escapeHtml(copy.footer.copyright)}</p>`,
    "</div>",
  ].join("")
}

// Every color is inline, since some mail apps drop <style> blocks.
function renderHtml(copy: EmailTemplate, url: string, site: string): string {
  const paragraphs = (lines: readonly string[]): string =>
    lines.map((line) => `<p ${paragraph}>${escapeHtml(line)}</p>`).join("")
  const signature =
    copy.signature.length > 0
      ? `<p ${paragraph}>${copy.signature.map(escapeHtml).join("<br>")}</p>`
      : ""
  const href = escapeHtml(url)
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    '<meta name="supported-color-schemes" content="light dark">',
    `<title>${escapeHtml(copy.subject)}</title>`,
    `<style>${DARK_STYLES}</style></head>`,
    '<body class="lb-page" style="margin:0;padding:24px;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif">',
    `<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(copy.preview)}</div>`,
    '<div class="lb-card" style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">',
    `<p class="lb-text" style="margin:0 0 24px;font-size:20px;font-weight:700;color:#18181b">${escapeHtml(BRAND.name)}</p>`,
    paragraphs(copy.lines),
    `<p style="margin:24px 0"><a class="lb-button" href="${href}" style="display:inline-block;padding:14px 24px;background:#f59e0b;color:#18181b;font-size:16px;font-weight:700;text-decoration:none;border-radius:8px">${escapeHtml(copy.action)}</a></p>`,
    paragraphs(copy.after),
    signature,
    `<p class="lb-muted" style="margin:24px 0 0;font-size:13px;line-height:20px;color:#52525b">${escapeHtml(copy.linkHelp)}<br><a href="${href}" style="color:#52525b;word-break:break-all">${href}</a></p>`,
    "</div>",
    renderFooter(copy, site),
    "</body></html>",
  ].join("")
}

/**
 * One email, as text and HTML, from its copy and the link its button opens.
 * `site` is where the footer's links lead: the environment's own address.
 */
export function renderEmail(
  copy: EmailTemplate,
  url: string,
  site: string
): RenderedEmail {
  return {
    subject: copy.subject,
    text: renderText(copy, url, site),
    html: renderHtml(copy, url, site),
  }
}
