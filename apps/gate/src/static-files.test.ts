import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createTestHarness, type TestHarness } from "wrangler"

import wranglerConfig from "../wrangler.jsonc?raw"
import { SECURITY_HEADERS } from "./security-headers"

// The gate and Cloudflare's own file serving, run for real in the local Workers
// runtime with production's `assets` settings (#302). index.test.ts covers the
// gate's code with a mocked ASSETS binding, which can't show what Cloudflare
// does with a file it serves by itself. This can.
//
// The files are apps/web/public as it is, `_headers` included, so the test
// needs no build. That folder has no index.html, so a page answers 404 here.

/** wrangler.jsonc's production `assets`. Full-line comments only, so dropping them leaves plain JSON. */
const production = JSON.parse(wranglerConfig.replace(/^\s*\/\/.*$/gm, "")) as {
  compatibility_date: string
  assets: {
    run_worker_first: string[]
    not_found_handling: "single-page-application"
  }
}

/** The gate with production's `assets` settings, over apps/web/public. */
function gate(name: string, environment: string): TestHarness {
  return createTestHarness({
    workers: [
      {
        config: {
          name,
          main: "./src/index.ts",
          compatibility_date: production.compatibility_date,
          vars: { ENVIRONMENT: environment },
          assets: {
            directory: "../web/public",
            binding: "ASSETS",
            not_found_handling: production.assets.not_found_handling,
            run_worker_first: production.assets.run_worker_first,
          },
        },
      },
    ],
  })
}

const server = gate("lingoblack-gate-test", "production")

/** What a test reads from an answer. The test server's Response is Node's, not a Worker's. */
type Answer = {
  status: number
  headers: { get(name: string): string | null }
  body: string
}

/**
 * The answer for `path`, with its body read. An unread body keeps its
 * connection open, and closing the server then waits 30 seconds for it.
 */
async function get(path: string, from: TestHarness = server): Promise<Answer> {
  const res = await from.fetch(path)
  return { status: res.status, headers: res.headers, body: await res.text() }
}

function expectSecured(answer: Answer): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(answer.headers.get(name), name).toBe(value)
  }
}

describe("production's files and pages, served by the local Workers runtime", () => {
  beforeAll(async () => {
    await server.listen()
  }, 60_000)

  afterAll(async () => {
    await server.close()
  })

  it.each([
    ["an icon", "/favicon.ico"],
    [
      "a mnemonic picture, an SVG that could carry script",
      "/mnemonics/gato.svg",
    ],
    ["the link preview picture", "/og/default.png"],
  ])(
    "puts every security header on %s, served without the gate",
    async (_label, path) => {
      const answer = await get(path)

      expect(answer.status).toBe(200)
      expectSecured(answer)
      // Checked with the origin on every load, as before #302.
      expect(answer.headers.get("Cache-Control")).toBe(
        "public, max-age=0, must-revalidate"
      )
    }
  )

  it("puts them on the answer for a file that isn't there, and gives it no long life", async () => {
    const answer = await get("/assets/gone-with-the-last-deploy.js")

    expectSecured(answer)
    expect(answer.headers.get("Cache-Control") ?? "").not.toMatch(
      /immutable|max-age=[1-9]/
    )
  })

  it("puts them on a page, which the gate answers", async () => {
    expectSecured(await get("/dashboard"))
  })

  it("puts them on an /api/* answer, which the gate answers", async () => {
    const answer = await get("/api/health")

    // No API is bound here, so this is the gate's own 503.
    expect(answer.status).toBe(503)
    expect(JSON.parse(answer.body)).toEqual({
      error: { code: "INTERNAL_ERROR" },
    })
    expectSecured(answer)
  })

  it("never serves the _headers file itself", async () => {
    const answer = await get("/_headers")

    expect(answer.body).not.toContain("Content-Security-Policy")
  })
})

// Which requests reach the gate at all? Its headers are the same as the
// file's, so they can't say. A gate that refuses everything can: outside
// production, with no password set, it answers 401 to whatever reaches it.
describe("which requests run the gate, with production's paths", () => {
  const closed = gate("lingoblack-gate-closed-test", "staging")
  const REFUSED = "Staging access is not configured."

  beforeAll(async () => {
    await closed.listen()
  }, 60_000)

  afterAll(async () => {
    await closed.close()
  })

  it.each(["/", "/dashboard", "/courses/spanish-starter", "/api/health"])(
    "runs it for %s",
    async (path) => {
      const answer = await get(path, closed)

      expect(answer.status).toBe(401)
      expect(answer.body).toBe(REFUSED)
    }
  )

  it.each([
    "/favicon.ico",
    "/icon.svg",
    "/apple-touch-icon.png",
    "/robots.txt",
    "/indexnow-key.txt",
    "/mnemonics/gato.svg",
    "/og/default.png",
  ])("skips it for %s, a file", async (path) => {
    const answer = await get(path, closed)

    expect(answer.status).toBe(200)
  })

  it.each(["/assets/gone-with-the-last-deploy.js", "/mnemonics/nope.svg"])(
    "skips it for %s, which isn't there",
    async (path) => {
      const answer = await get(path, closed)

      expect(answer.body).not.toBe(REFUSED)
    }
  )
})
