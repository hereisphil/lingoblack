/**
 * The security headers every LingoBlack answer carries (#168). One place for
 * both ways an answer leaves: the gate sets them on everything it sends
 * (`withSecurityHeaders`), and Cloudflare sets them on the files it serves
 * without running the gate, from `apps/web/public/_headers` (#302). That file
 * is written from this one: `staticHeadersFile` below.
 */

/**
 * The inline script in `apps/web/index.html` that sets the theme before the
 * first paint. Allowed by its hash, never by 'unsafe-inline'. Edit the script
 * and this must change too: `security-headers.test.ts` hashes the file and
 * fails until it does.
 */
export const THEME_SCRIPT_HASH =
  "sha256-PkSVr/HSGWmJi4/XYk9mw5oiBQmDLxzxfa/I4UU7feI="

/**
 * Hosts mnemonic pictures may come from besides LingoBlack itself. None today:
 * `mnemonicImageSrcSchema` only allows `/mnemonics/` on our own origin. When
 * learner uploads get their own host (#187), it goes here and in that schema,
 * together (docs/security.md, "Community content").
 */
const MNEMONIC_IMAGE_HOSTS: readonly string[] = []

const DIRECTIVES: Record<string, readonly string[]> = {
  // Anything not named below: our own origin only.
  "default-src": ["'self'"],
  "script-src": ["'self'", `'${THEME_SCRIPT_HASH}'`],
  // No inline <style>. The style prop React sets is not covered, so it still works.
  "style-src": ["'self'"],
  "img-src": ["'self'", ...MNEMONIC_IMAGE_HOSTS],
  "font-src": ["'self'"],
  // The API and cookieless PostHog (/api/pulse, #211) are both same-origin.
  "connect-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'self'"],
  // No site may show LingoBlack in a frame, so none can trick a click (clickjacking).
  "frame-ancestors": ["'none'"],
}

export const CONTENT_SECURITY_POLICY = Object.entries(DIRECTIVES)
  .map(([name, sources]) => [name, ...sources].join(" "))
  .join("; ")

/** Every header the gate sets, by name. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  // frame-ancestors for browsers too old to read it.
  "X-Frame-Options": "DENY",
  // A file is only ever the type we say, so an upload can't run as a script.
  "X-Content-Type-Options": "nosniff",
  // Other sites see that a visitor came from lingoblack.com, never the page.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // HTTPS only, for a year, on lingoblack.com and every subdomain. Browsers
  // ignore it on plain http://localhost. No `preload`: getting off that list
  // takes months, so it waits until the domain has run on this for a while.
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
}

/** A copy of `response` with the security headers set. */
export function withSecurityHeaders(response: Response): Response {
  const secured = new Response(response.body, response)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    secured.headers.set(name, value)
  }
  return secured
}

/**
 * The text of `apps/web/public/_headers`: the same headers, for every file
 * Cloudflare serves without running the gate (#302). Production skips the gate
 * for the static folders (`run_worker_first` in wrangler.jsonc), so this file
 * is the only thing that puts the headers on a script, a font or a picture.
 *
 * Change a header above and that file must change too: run
 * `bun run headers:write`. `security-headers.test.ts` fails until it matches.
 *
 * No `Cache-Control` rule, on purpose. A rule for `/assets/*` also lands on
 * the answer for a file that isn't there, so a browser that asked during a
 * deploy would keep "not found" for as long as the rule says
 * (docs/security.md, "Security headers").
 */
export function staticHeadersFile(): string {
  const lines = [
    "# Written by `bun run headers:write` from apps/gate/src/security-headers.ts.",
    "# Do not edit by hand: apps/gate/src/security-headers.test.ts compares the two.",
    "/*",
    ...Object.entries(SECURITY_HEADERS).map(
      ([name, value]) => `  ${name}: ${value}`
    ),
  ]
  return `${lines.join("\n")}\n`
}
