import { apiErrorSchema } from "@workspace/schemas/api/error"
import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { eq } from "drizzle-orm"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { rateLimits, requestCounts } from "../db/schema"
import {
  TEST_ORIGIN,
  addInvites,
  startTestApi,
  testInviteCode,
  type TestApi,
} from "../db/test-d1"
import { AUTH_LIMIT, exactAuthRoutes } from "./auth-routes"
import { MAX_JSON_BODY_BYTES } from "./validate"

/** What stands in front of Better Auth (#395): the path, the address, the body. */

const now = new Date("2026-11-17T12:00:00.000Z")
const ADDRESS = "203.0.113.7"

const learner = {
  name: "Ana",
  email: "ana@example.com",
  password: "Correct-horse-battery",
  acceptedTermsVersion: TERMS_VERSION,
  inviteCode: testInviteCode(),
}

let api: TestApi
let emailsOn: Env

beforeAll(async () => {
  api = await startTestApi()
  emailsOn = { ...api.env, ACCOUNT_EMAILS: "on" }
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  // Only `Date` is faked: the limiter reads the clock to end a window.
  vi.useFakeTimers({ toFake: ["Date"], now })
  await api.reset()
})

afterEach(() => {
  vi.useRealTimers()
})

/** A request with no session, from `address`. */
function ask(
  path: string,
  init: RequestInit = {},
  address = ADDRESS,
  env = api.env
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set("cf-connecting-ip", address)
  return api.request(`/api/auth${path}`, { ...init, headers }, null, env)
}

function post(path: string, body: unknown, cookie = ""): Promise<Response> {
  return ask(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  })
}

function authKey(address: string): string {
  return `lingoblack|auth|address:${address}`
}

/** How many of the minute's auth requests `address` has used. */
async function used(address = ADDRESS): Promise<number> {
  const [row] = await api.db
    .select()
    .from(requestCounts)
    .where(eq(requestCounts.key, authKey(address)))
  return row?.count ?? 0
}

/** Leaves `address` this many auth requests in the minute. */
async function leave(left: number, address = ADDRESS): Promise<void> {
  await api.db.insert(requestCounts).values({
    key: authKey(address),
    count: AUTH_LIMIT.max - left,
    windowStart: Date.now(),
  })
}

async function rowsWritten(): Promise<{ auth: number; counts: number }> {
  const [auth, counts] = await Promise.all([
    api.db.select().from(rateLimits),
    api.db.select().from(requestCounts),
  ])
  return { auth: auth.length, counts: counts.length }
}

describe("the auth routes in use", () => {
  it("are the ones the app calls, and nothing else", () => {
    expect(exactAuthRoutes(api.env)).toEqual([
      "GET /get-session",
      "GET /passkey/generate-authenticate-options",
      "GET /passkey/generate-register-options",
      "GET /passkey/list-user-passkeys",
      "GET /sign-in-methods",
      "POST /change-password",
      "POST /get-session",
      "POST /passkey/delete-passkey",
      "POST /passkey/verify-authentication",
      "POST /passkey/verify-registration",
      "POST /revoke-other-sessions",
      "POST /sign-in/email",
      "POST /sign-out",
      "POST /sign-up/email",
      "POST /update-user",
    ])
  })

  it("grow with account emails and Google, each by its own routes", () => {
    const base = exactAuthRoutes(api.env)
    const added = (env: Env): string[] =>
      exactAuthRoutes(env).filter((route) => !base.includes(route))

    expect(added(emailsOn)).toEqual([
      "GET /verify-email",
      "POST /request-password-reset",
      "POST /reset-password",
      "POST /send-verification-email",
    ])
    expect(
      added({
        ...api.env,
        GOOGLE_CLIENT_ID: "lingoblack-test.apps.googleusercontent.com",
        GOOGLE_CLIENT_SECRET: "test-google-client-secret",
      } as Env)
    ).toEqual([
      "GET /callback/google",
      "GET /list-accounts",
      "POST /callback/google",
      "POST /link-social",
      "POST /sign-in/social",
    ])
  })
})

describe("an auth path nothing uses", () => {
  it("answers NOT_FOUND before any database work", async () => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const res = await ask(`/none-${String(attempt)}`)

      expect(res.status).toBe(404)
      expect(apiErrorSchema.parse(await res.json())).toEqual({
        error: { code: "NOT_FOUND" },
      })
    }
    expect(await rowsWritten()).toEqual({ auth: 0, counts: 0 })
  })

  it("is answered without the database", async () => {
    const noDatabase = { ...api.env, DB: undefined } as unknown as Env

    const res = await ask("/none", {}, ADDRESS, noDatabase)

    expect(res.status).toBe(404)
  })

  it.each([
    ["a route's other method", "GET", "/sign-out"],
    ["a longer path", "GET", "/get-session/more"],
    ["a trailing slash", "GET", "/get-session/"],
    ["other capitals", "GET", "/Get-Session"],
    ["a provider that isn't set up", "GET", "/callback/google"],
    ["a reset link while account emails are off", "GET", "/reset-password/abc"],
  ])("covers %s", async (_what, method, path) => {
    const res = await ask(path, { method, headers: { Origin: TEST_ORIGIN } })

    expect(res.status).toBe(404)
    expect(await rowsWritten()).toEqual({ auth: 0, counts: 0 })
  })

  it.each([
    ["too long", `/reset-password/${"a".repeat(65)}`],
    ["not a token's characters", "/reset-password/a%20b"],
    ["more than one part", "/reset-password/abc/def"],
  ])("covers a reset link that is %s", async (_what, path) => {
    const res = await ask(path, {}, ADDRESS, emailsOn)

    expect(res.status).toBe(404)
    expect(await rowsWritten()).toEqual({ auth: 0, counts: 0 })
  })
})

describe("the limit all auth requests from one address share", () => {
  it("counts different routes together", async () => {
    await leave(3)

    const statuses = [
      (await ask("/get-session")).status,
      (await ask("/sign-in-methods")).status,
      (await post("/sign-out", {})).status,
      (await ask("/get-session")).status,
      (await ask("/passkey/generate-authenticate-options")).status,
    ]

    expect(statuses).toEqual([200, 200, 200, 429, 429])
  })

  it("answers RATE_LIMITED with Retry-After, and lets the address back in later", async () => {
    await leave(0)

    const res = await ask("/get-session")
    expect(res.status).toBe(429)
    expect(res.headers.get("Retry-After")).toBe("60")
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "RATE_LIMITED" },
    })

    vi.setSystemTime(now.getTime() + 60_000)
    expect((await ask("/get-session")).status).toBe(200)
  })

  it("counts each address on its own", async () => {
    await leave(0)

    expect((await ask("/get-session")).status).toBe(429)
    expect((await ask("/get-session", {}, "203.0.113.8")).status).toBe(200)
  })

  it("counts many paths from one address together", async () => {
    // The minute is mostly spent already, so the test needn't send 300.
    const left = 30
    await leave(left)
    const statuses: number[] = []
    for (let attempt = 0; attempt < left + 20; attempt += 1) {
      const res = await ask(
        `/reset-password/token${String(attempt)}`,
        { redirect: "manual" },
        ADDRESS,
        emailsOn
      )
      statuses.push(res.status)
    }

    expect(statuses.slice(0, left)).not.toContain(429)
    expect(statuses.slice(left)).toEqual(Array<number>(20).fill(429))
    const rows = await rowsWritten()
    expect(rows.counts).toBe(1)
    expect(rows.auth).toBe(left)
  })

  it("leaves a learner's busy minute well inside it", async () => {
    await addInvites(api.db, [testInviteCode()])
    const statuses: number[] = []
    const note = (res: Response): Response => {
      statuses.push(res.status)
      return res
    }

    // Sign up, sign out, then what the sign-in page asks before signing in.
    note(await post("/sign-up/email", learner))
    note(await ask("/sign-in-methods"))
    note(await ask("/passkey/generate-authenticate-options"))
    const signIn = note(
      await post("/sign-in/email", {
        email: learner.email,
        password: learner.password,
      })
    )
    const cookie = signIn.headers
      .getSetCookie()
      .map((part) => part.split(";")[0])
      .join("; ")
    // The web app asks for the session once per page load, and studying asks
    // the auth routes for nothing else. 20 loads in a minute is a lot.
    for (let load = 0; load < 20; load += 1) {
      note(await ask("/get-session", { headers: { Cookie: cookie } }))
    }
    note(await post("/sign-out", {}, cookie))

    expect(statuses).toEqual(Array<number>(statuses.length).fill(200))
    // A tenth of the limit, so ten learners this busy share one address.
    expect(await used()).toBe(statuses.length)
    expect(statuses.length).toBeLessThanOrEqual(AUTH_LIMIT.max / 10)
  })
})

describe("a body over the size limit on an auth route", () => {
  it("is refused before all of it is read", async () => {
    // A body that would never end. The limit stops reading it.
    let sent = 0
    const chunk = new TextEncoder().encode(" ".repeat(1024))
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += chunk.length
        controller.enqueue(chunk)
      },
    })

    const res = await ask("/sign-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: endless,
      duplex: "half",
    } as RequestInit)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
    expect(sent).toBeLessThan(MAX_JSON_BODY_BYTES * 2)
  })

  it("is refused by its Content-Length, unread", async () => {
    const res = await ask("/sign-in/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(MAX_JSON_BODY_BYTES + 1),
      },
      body: JSON.stringify({ email: learner.email, password: "x" }),
    })

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
  })

  it("leaves a body under the limit alone, sent in parts too", async () => {
    await addInvites(api.db, [testInviteCode()])
    const body = new TextEncoder().encode(JSON.stringify(learner))
    const parts = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(body.subarray(0, 10))
        controller.enqueue(body.subarray(10))
        controller.close()
      },
    })

    const res = await ask("/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: parts,
      duplex: "half",
    } as RequestInit)

    expect(res.status).toBe(200)
  })
})
