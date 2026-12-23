import { describe, expect, it } from "vitest"

import indexHtml from "../../web/index.html?raw"
import headersFile from "../../web/public/_headers?raw"
import {
  CONTENT_SECURITY_POLICY,
  SECURITY_HEADERS,
  staticHeadersFile,
  THEME_SCRIPT_HASH,
  withSecurityHeaders,
} from "./security-headers"

function directive(name: string): string[] {
  const found = CONTENT_SECURITY_POLICY.split("; ").find((part) =>
    part.startsWith(`${name} `)
  )
  if (!found) throw new Error(`The policy has no ${name}`)
  return found.split(" ").slice(1)
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  )
  return `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`
}

/** The body of every <script> in the page that has no src. */
function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1])
    .filter((body): body is string => body !== undefined)
}

describe("the Content Security Policy", () => {
  it("allows the theme script in index.html by its hash", async () => {
    const scripts = inlineScripts(indexHtml)

    expect(scripts).toHaveLength(1)
    expect(await sha256(scripts[0] ?? "")).toBe(THEME_SCRIPT_HASH)
    expect(directive("script-src")).toContain(`'${THEME_SCRIPT_HASH}'`)
  })

  it("never allows inline code, eval or another host", () => {
    expect(CONTENT_SECURITY_POLICY).not.toContain("'unsafe-inline'")
    expect(CONTENT_SECURITY_POLICY).not.toContain("'unsafe-eval'")
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:|\*|data:|blob:/)
  })

  it("loads scripts, styles, images and fonts from our own origin", () => {
    expect(directive("default-src")).toEqual(["'self'"])
    expect(directive("script-src")).toEqual([
      "'self'",
      `'${THEME_SCRIPT_HASH}'`,
    ])
    expect(directive("style-src")).toEqual(["'self'"])
    expect(directive("img-src")).toEqual(["'self'"])
    expect(directive("font-src")).toEqual(["'self'"])
    expect(directive("connect-src")).toEqual(["'self'"])
    expect(directive("object-src")).toEqual(["'none'"])
    expect(directive("base-uri")).toEqual(["'none'"])
  })

  it("lets no site put LingoBlack in a frame", () => {
    expect(directive("frame-ancestors")).toEqual(["'none'"])
  })
})

describe("withSecurityHeaders", () => {
  it("adds the policy and keeps the status, headers and body", async () => {
    const original = new Response("not here", {
      status: 404,
      headers: { "Content-Type": "text/plain" },
    })

    const secured = withSecurityHeaders(original)

    expect(secured.status).toBe(404)
    expect(secured.headers.get("Content-Type")).toBe("text/plain")
    expect(secured.headers.get("Content-Security-Policy")).toBe(
      CONTENT_SECURITY_POLICY
    )
    expect(secured.headers.get("X-Frame-Options")).toBe("DENY")
    expect(secured.headers.get("X-Content-Type-Options")).toBe("nosniff")
    expect(secured.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin"
    )
    expect(secured.headers.get("Strict-Transport-Security")).toBe(
      "max-age=31536000; includeSubDomains"
    )
    expect(await secured.text()).toBe("not here")
  })
})

// Cloudflare reads apps/web/public/_headers for the files it serves without
// running the gate (#302). Its limits are from the Workers static assets docs.
describe("the _headers file for static files", () => {
  const lines = headersFile.split("\n")
  const rules = lines.filter((line) => /^[/h]/.test(line))

  it("is exactly what the gate's headers write: run `bun run headers:write`", () => {
    expect(headersFile).toBe(staticHeadersFile())
  })

  it("puts every security header on every path", () => {
    expect(rules).toEqual(["/*"])
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(lines, name).toContain(`  ${name}: ${value}`)
    }
  })

  it("stays inside Cloudflare's limits: 100 rules, 2,000 characters a line", () => {
    expect(rules.length).toBeLessThanOrEqual(100)
    for (const line of lines) {
      expect(line.length, line.slice(0, 40)).toBeLessThanOrEqual(2000)
    }
  })

  it("sets no cache lifetime, which a missing file would inherit", () => {
    expect(headersFile).not.toMatch(/cache-control/i)
  })
})
