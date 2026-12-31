import { countRequest } from "./agents"
import { servePage } from "./pages"
import { withSecurityHeaders } from "./security-headers"

const REALM = "LingoBlack Staging"

// The gate has no attempt limit, so its password must be too long to guess:
// `openssl rand -base64 18` or longer (#184). A shorter one keeps staging closed.
const MIN_PASSWORD_LENGTH = 24

function unauthorized(message: string): Response {
  return new Response(message, {
    status: 401,
    headers: {
      "WWW-Authenticate": `Basic realm="${REALM}", charset="UTF-8"`,
    },
  })
}

// Hash both values, then compare the digests, so credential length and
// contents do not leak through response timing.
async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ])
  const aBytes = new Uint8Array(aDigest)
  const bBytes = new Uint8Array(bDigest)
  let mismatch = 0
  for (let i = 0; i < aBytes.length; i++) {
    mismatch |= aBytes[i] ^ bBytes[i]
  }
  return mismatch === 0
}

// For a gate run without an API (a bare `wrangler dev`), and for an API that
// can't be reached. The API's own error shape (@workspace/schemas/api/error),
// so the web app shows its error state.
function apiUnavailable(): Response {
  return Response.json({ error: { code: "INTERNAL_ERROR" } }, { status: 503 })
}

// The API signs in with cookies and never reads `Authorization`. On staging it
// holds the gate's password, which the API Worker has no reason to see (#184).
function withoutCredentials(request: Request): Request {
  const headers = new Headers(request.headers)
  headers.delete("Authorization")
  return new Request(request, { headers })
}

// An error the gate throws is stored with the request's full path, and a reset
// link's path holds its token (#214). So a failed call is answered, not thrown,
// and not logged here: the API Worker's own metrics count it.
async function callApi(request: Request, env: Env): Promise<Response> {
  if (!env.API) return apiUnavailable()
  try {
    return await env.API.fetch(withoutCredentials(request))
  } catch {
    return apiUnavailable()
  }
}

/** JSON is never a search result (#212). The header says so, since JSON has no tag to say it in. */
function notForSearch(response: Response): Response {
  const marked = new Response(response.body, response)
  marked.headers.set("X-Robots-Tag", "noindex")
  return marked
}

// Without this, /api/* falls through to the SPA fallback and answers with index.html.
async function serve(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return notForSearch(await callApi(request, env))
  }
  return servePage(request, env)
}

async function handle(request: Request, env: Env): Promise<Response> {
  // Closed unless this is production: a missing or mistyped ENVIRONMENT asks
  // for the password rather than opening staging (#184).
  if (env.ENVIRONMENT === "production") {
    return serve(request, env)
  }

  // Fail closed: if the gate is enabled but secrets are missing or weak, deny.
  if (
    !env.BASIC_AUTH_USER ||
    !env.BASIC_AUTH_PASS ||
    env.BASIC_AUTH_PASS.length < MIN_PASSWORD_LENGTH
  ) {
    return unauthorized("Staging access is not configured.")
  }

  const authHeader = request.headers.get("Authorization")
  if (!authHeader) {
    return unauthorized("Access Denied")
  }

  const [scheme, encoded] = authHeader.split(" ")
  if (scheme !== "Basic" || !encoded) {
    return unauthorized("Access Denied")
  }

  let decoded: string
  try {
    decoded = atob(encoded)
  } catch {
    return unauthorized("Access Denied")
  }

  // Split only on the first ":" — passwords may legitimately contain colons.
  const separator = decoded.indexOf(":")
  const username = separator === -1 ? decoded : decoded.slice(0, separator)
  const password = separator === -1 ? "" : decoded.slice(separator + 1)

  const userOk = await timingSafeEqual(username, env.BASIC_AUTH_USER)
  const passOk = await timingSafeEqual(password, env.BASIC_AUTH_PASS)

  if (userOk && passOk) {
    return serve(request, env)
  }

  // Re-issue 401 (not 403) so the browser re-prompts for credentials.
  return unauthorized("Invalid Credentials")
}

export default {
  // Every answer, the 401s and the 503 included, carries the security
  // headers (#168). Production runs this for every page and for /api/*, and
  // skips it for the static folders (run_worker_first in wrangler.jsonc, #302):
  // those files get the same headers from apps/web/public/_headers.
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = withSecurityHeaders(await handle(request, env))
    // After the answer is made, so the count can't change it (#214).
    countRequest(request, response.status)
    return response
  },
}
