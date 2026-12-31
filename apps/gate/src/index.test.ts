import { beforeAll, describe, expect, it, vi } from "vitest"

import wranglerConfig from "../wrangler.jsonc?raw"
import gate from "./index"
import { SECURITY_HEADERS } from "./security-headers"

/** wrangler.jsonc as an object. Full-line comments only, so dropping them leaves plain JSON. */
function wrangler(): {
  assets: { run_worker_first: string[] }
  observability?: unknown
  env: {
    staging: { assets: { run_worker_first: unknown }; observability?: unknown }
  }
} {
  return JSON.parse(wranglerConfig.replace(/^\s*\/\/.*$/gm, "")) as ReturnType<
    typeof wrangler
  >
}

/** Every file in apps/web/public, as a path from that folder. `_headers` is never served. */
function publicFiles(): string[] {
  const prefix = "../../web/public/"
  return Object.keys(import.meta.glob("../../web/public/**/*"))
    .map((path) => path.slice(prefix.length))
    .filter((file) => file !== "_headers")
}

// Node has no HTMLRewriter. This one changes nothing, so these tests see the
// gate's own work: the password, the forwarding and the headers. What the gate
// writes into a page is tested in the real runtime, in pages.test.ts.
beforeAll(() => {
  vi.stubGlobal(
    "HTMLRewriter",
    class {
      on(): this {
        return this
      }
      transform(response: Response): Response {
        return response
      }
    }
  )
})

const USER = "beta"
const PASS = "a-long-random-staging-password"

/** A service binding that records what it was sent. */
function binding(
  body: string,
  headers: Record<string, string> = {}
): Fetcher & { requests: Request[] } {
  const requests: Request[] = []
  return {
    requests,
    fetch: vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(input, init))
      return Promise.resolve(new Response(body, { headers }))
    }),
    connect: vi.fn(),
  } as unknown as Fetcher & { requests: Request[] }
}

function stagingEnv(overrides: Partial<Env> = {}): Env & {
  API: ReturnType<typeof binding>
  ASSETS: ReturnType<typeof binding>
} {
  return {
    ENVIRONMENT: "staging",
    BASIC_AUTH_USER: USER,
    BASIC_AUTH_PASS: PASS,
    API: binding("api"),
    ASSETS: binding("assets"),
    ...overrides,
  } as Env & {
    API: ReturnType<typeof binding>
    ASSETS: ReturnType<typeof binding>
  }
}

function basic(user: string, pass: string): string {
  return `Basic ${btoa(`${user}:${pass}`)}`
}

function get(path: string, headers: Record<string, string> = {}): Request {
  return new Request(`https://lingoblack-staging.example.workers.dev${path}`, {
    headers,
  })
}

describe("the staging gate", () => {
  it("asks for the password before anything is served", async () => {
    const env = stagingEnv()

    const res = await gate.fetch(get("/"), env)

    expect(res.status).toBe(401)
    expect(res.headers.get("WWW-Authenticate")).toContain("Basic")
    expect(env.ASSETS.requests).toHaveLength(0)
  })

  it("serves the app with the right password", async () => {
    const env = stagingEnv()

    const res = await gate.fetch(
      get("/", { Authorization: basic(USER, PASS) }),
      env
    )

    expect(await res.text()).toBe("assets")
  })

  it("refuses a wrong password", async () => {
    const env = stagingEnv()

    const res = await gate.fetch(
      get("/api/health", { Authorization: basic(USER, "wrong") }),
      env
    )

    expect(res.status).toBe(401)
    expect(env.API.requests).toHaveLength(0)
  })

  it("forwards /api/* without the password, and with everything else", async () => {
    const env = stagingEnv()

    await gate.fetch(
      get("/api/auth/get-session", {
        Authorization: basic(USER, PASS),
        Cookie: "session=abc",
        Origin: "https://lingoblack-staging.example.workers.dev",
      }),
      env
    )

    const [forwarded] = env.API.requests
    expect(forwarded?.headers.get("Authorization")).toBeNull()
    expect(forwarded?.headers.get("Cookie")).toBe("session=abc")
    expect(forwarded?.headers.get("Origin")).toBe(
      "https://lingoblack-staging.example.workers.dev"
    )
    expect(new URL(forwarded?.url ?? "").pathname).toBe("/api/auth/get-session")
  })

  it("forwards a POST body to the API", async () => {
    const env = stagingEnv()

    await gate.fetch(
      new Request(
        "https://lingoblack-staging.example.workers.dev/api/reviews",
        {
          method: "POST",
          headers: { Authorization: basic(USER, PASS) },
          body: '{"reviews":[]}',
        }
      ),
      env
    )

    const [forwarded] = env.API.requests
    expect(forwarded?.method).toBe("POST")
    expect(await forwarded?.text()).toBe('{"reviews":[]}')
  })
})

describe("which environments skip the password", () => {
  it("serves production with no password", async () => {
    const env = stagingEnv({ ENVIRONMENT: "production" })

    const res = await gate.fetch(get("/api/health"), env)

    expect(await res.text()).toBe("api")
  })

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["mistyped", "Production"],
    ["another name", "prod"],
  ])("asks for the password when ENVIRONMENT is %s", async (_label, value) => {
    const env = stagingEnv({ ENVIRONMENT: value } as unknown as Partial<Env>)

    const res = await gate.fetch(get("/api/health"), env)

    expect(res.status).toBe(401)
    expect(env.API.requests).toHaveLength(0)
  })

  it("stays closed when the password is under 24 characters, even typed right", async () => {
    const short = "x".repeat(23)
    const env = stagingEnv({ BASIC_AUTH_PASS: short })

    const res = await gate.fetch(
      get("/", { Authorization: basic(USER, short) }),
      env
    )

    expect(res.status).toBe(401)
    expect(await res.text()).toBe("Staging access is not configured.")
    expect(env.ASSETS.requests).toHaveLength(0)
  })

  it("opens with a password of 24 characters", async () => {
    const env = stagingEnv({ BASIC_AUTH_PASS: "x".repeat(24) })

    const res = await gate.fetch(
      get("/", { Authorization: basic(USER, "x".repeat(24)) }),
      env
    )

    expect(res.status).toBe(200)
  })

  it("stays closed when the password secrets are missing", async () => {
    const env = stagingEnv({
      BASIC_AUTH_USER: undefined,
      BASIC_AUTH_PASS: undefined,
    } as unknown as Partial<Env>)

    const res = await gate.fetch(
      get("/", { Authorization: basic("", "") }),
      env
    )

    expect(res.status).toBe(401)
    expect(await res.text()).toBe("Staging access is not configured.")
    expect(env.ASSETS.requests).toHaveLength(0)
  })
})

describe("the security headers", () => {
  function expectSecured(res: Response): void {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(res.headers.get(name), name).toBe(value)
    }
  }

  const PAGE = "<!doctype html><title>LingoBlack</title>"
  const JSON_ANSWER = '{"status":"ok"}'

  function servedEnv(environment: string): Env {
    return stagingEnv({
      ENVIRONMENT: environment,
      ASSETS: binding(PAGE, { "Content-Type": "text/html; charset=utf-8" }),
      API: binding(JSON_ANSWER, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      }),
    } as unknown as Partial<Env>)
  }

  it.each(["production", "staging"])(
    "go on an HTML page on %s, which keeps its own headers and body",
    async (environment) => {
      const res = await gate.fetch(
        get("/privacy", { Authorization: basic(USER, PASS) }),
        servedEnv(environment)
      )

      expect(res.status).toBe(200)
      expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8")
      expectSecured(res)
      expect(await res.text()).toBe(PAGE)
    }
  )

  it.each(["production", "staging"])(
    "go on an /api/* answer on %s, which keeps its own headers and body",
    async (environment) => {
      const res = await gate.fetch(
        get("/api/health", { Authorization: basic(USER, PASS) }),
        servedEnv(environment)
      )

      expect(res.headers.get("Content-Type")).toBe("application/json")
      expect(res.headers.get("Cache-Control")).toBe("no-store")
      expectSecured(res)
      expect(await res.text()).toBe(JSON_ANSWER)
    }
  )

  it.each(["production", "staging"])(
    "come with noindex on an /api/* answer on %s: JSON is never a search result",
    async (environment) => {
      const res = await gate.fetch(
        get("/api/catalog", { Authorization: basic(USER, PASS) }),
        servedEnv(environment)
      )

      expect(res.headers.get("X-Robots-Tag")).toBe("noindex")
    }
  )

  it("leave a page that search may list without a noindex header", async () => {
    const res = await gate.fetch(get("/privacy"), servedEnv("production"))

    expect(res.headers.get("X-Robots-Tag")).toBeNull()
  })

  it("replace any the API sends, so the gate's are the ones that count", async () => {
    const env = stagingEnv({
      ENVIRONMENT: "production",
      API: binding(JSON_ANSWER, { "X-Frame-Options": "SAMEORIGIN" }),
    } as unknown as Partial<Env>)

    const res = await gate.fetch(get("/api/health"), env)

    expect(res.headers.get("X-Frame-Options")).toBe("DENY")
  })

  it("go on the staging gate's 401", async () => {
    const res = await gate.fetch(get("/"), stagingEnv())

    expect(res.status).toBe(401)
    expect(res.headers.get("WWW-Authenticate")).toContain("Basic")
    expectSecured(res)
  })

  it("go on the 401 when staging's password isn't set", async () => {
    const env = stagingEnv({
      BASIC_AUTH_PASS: undefined,
    } as unknown as Partial<Env>)

    const res = await gate.fetch(get("/"), env)

    expect(res.status).toBe(401)
    expectSecured(res)
  })

  it("go on the 503 from a gate with no API", async () => {
    const env = stagingEnv({
      ENVIRONMENT: "production",
      API: undefined,
    } as unknown as Partial<Env>)

    const res = await gate.fetch(get("/api/health"), env)

    expect(res.status).toBe(503)
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex")
    expectSecured(res)
  })

  it("reach staging's pages and files: its Worker runs for every path", () => {
    expect(wrangler().env.staging.assets.run_worker_first).toBe(true)
  })
})

// Workers Logs (#214). An invocation log holds the caller's address and user
// agent, which the aeo_request line leaves out on purpose.
describe("stored logs", () => {
  it("keep no invocation logs, in production or on staging", () => {
    expect(wrangler().observability).toEqual({
      enabled: true,
      redact_query_string: true,
      logs: { enabled: true, invocation_logs: false },
      traces: { enabled: false },
    })
    // Staging inherits the block above. One of its own would replace it.
    expect(wrangler().env.staging.observability).toBeUndefined()
  })

  // Cloudflare stores a thrown error with the full path, for any visitor.
  it("get no thrown error from an API that fails, so no reset token", async () => {
    const env = stagingEnv({
      ENVIRONMENT: "production",
      API: {
        fetch: () => Promise.reject(new Error("unreachable")),
        connect: vi.fn(),
      },
    } as unknown as Partial<Env>)
    const written = (["log", "warn", "error"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {})
    )

    const res = await gate.fetch(get("/api/auth/reset-password/abc123"), env)

    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: { code: "INTERNAL_ERROR" } })
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex")
    for (const spy of written) {
      expect(spy).not.toHaveBeenCalled()
      spy.mockRestore()
    }
  })
})

// Production skips the gate for the static folders (#302). Their files get
// the headers from apps/web/public/_headers: see security-headers.test.ts.
describe("which paths run the gate in production", () => {
  const patterns = wrangler().assets.run_worker_first

  it("runs it for every page and /api/*, and skips the static folders", () => {
    expect(patterns).toEqual([
      "/*",
      "!/assets/*",
      "!/meaning-pictures/*",
      "!/mnemonics/*",
      "!/og/*",
      "!/favicon.ico",
      "!/icon.svg",
      "!/apple-touch-icon.png",
      "!/robots.txt",
      "!/indexnow-key.txt",
    ])
  })

  it("skips it for every file in apps/web/public, so none costs a Worker request", () => {
    // Vite's build writes its own files to /assets/, which is on the list.
    const skipped = new Set(patterns.filter((pattern) => pattern !== "/*"))
    const files = publicFiles()
    expect(files).toContain("favicon.ico")
    const unlisted = files
      // A search engine's ownership file is asked for at its exact address, a
      // few times in all. Only the gate answers it there (pages.test.ts).
      .filter((file) => !/^[^/]+\.html$/.test(file))
      .map((file) => {
        const [first, ...rest] = file.split("/")
        return rest.length > 0 ? `!/${first}/*` : `!/${first}`
      })
      .filter((pattern) => !skipped.has(pattern))

    expect([...new Set(unlisted)]).toEqual([])
  })
})
