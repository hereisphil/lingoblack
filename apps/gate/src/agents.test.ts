import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { AI_AGENTS, agentFor } from "./agents"
import gate from "./index"

// The count of AI agents (#214, docs/aeo.md): what the gate logs, and what it never does.

// Node has no HTMLRewriter. This one changes nothing: the pages are tested in pages.test.ts.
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

afterEach(() => {
  vi.restoreAllMocks()
})

const GPTBOT =
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot"
const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36"
const ADDRESS = "203.0.113.7"
const PASS = "a-long-random-staging-password"

function binding(body: string): Fetcher & { requests: Request[] } {
  const requests: Request[] = []
  return {
    requests,
    fetch: vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(input, init))
      return Promise.resolve(
        new Response(body, { headers: { "Content-Type": "text/html" } })
      )
    }),
    connect: vi.fn(),
  } as unknown as Fetcher & { requests: Request[] }
}

function env(environment: "production" | "staging") {
  return {
    ENVIRONMENT: environment,
    BASIC_AUTH_USER: "beta",
    BASIC_AUTH_PASS: PASS,
    API: binding("api"),
    ASSETS: binding("assets"),
  } as unknown as Env & {
    API: ReturnType<typeof binding>
    ASSETS: ReturnType<typeof binding>
  }
}

/** A request as Cloudflare hands it over: the caller's address is a header. */
function get(path: string, userAgent: string | null): Request {
  const headers = new Headers({ "CF-Connecting-IP": ADDRESS })
  if (userAgent !== null) headers.set("User-Agent", userAgent)
  return new Request(`https://lingoblack.com${path}`, { headers })
}

function spy() {
  return vi.spyOn(console, "log").mockImplementation(() => {})
}

describe("the list of AI agents", () => {
  it("names each agent once, with a kind and its vendor's own page", () => {
    const names = AI_AGENTS.map((agent) => agent.name.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
    for (const agent of AI_AGENTS) {
      expect(["training", "search", "user-request"]).toContain(agent.kind)
      expect(agent.source).toMatch(/^https:\/\//)
    }
  })

  it("has no name inside another, so a user agent means one agent", () => {
    for (const agent of AI_AGENTS) {
      const others = AI_AGENTS.filter((other) => other !== agent)
      for (const other of others) {
        expect(agent.name.toLowerCase()).not.toContain(other.name.toLowerCase())
      }
    }
  })

  it.each([
    [GPTBOT, "GPTBot", "training"],
    ["Mozilla/5.0 (compatible; OAI-SearchBot/1.4)", "OAI-SearchBot", "search"],
    [
      "Mozilla/5.0 (compatible; ChatGPT-User/1.0)",
      "ChatGPT-User",
      "user-request",
    ],
    ["Mozilla/5.0 (compatible; ClaudeBot/1.0)", "ClaudeBot", "training"],
    [
      "Mozilla/5.0 (compatible; Claude-SearchBot/1.0)",
      "Claude-SearchBot",
      "search",
    ],
    [
      "Mozilla/5.0 (compatible; Claude-User/1.0)",
      "Claude-User",
      "user-request",
    ],
    ["Mozilla/5.0 (compatible; PerplexityBot/1.0)", "PerplexityBot", "search"],
    [
      "Mozilla/5.0 (compatible; Perplexity-User/1.0)",
      "Perplexity-User",
      "user-request",
    ],
    ["Mozilla/5.0 (compatible; Googlebot/2.1)", "Googlebot", "search"],
    ["Mozilla/5.0 (compatible; Google-Agent)", "Google-Agent", "user-request"],
    ["Mozilla/5.0 (compatible; BINGBOT/2.0)", "bingbot", "search"],
  ])("reads %s as %s, a %s agent", (userAgent, name, kind) => {
    expect(agentFor(userAgent)).toMatchObject({ name, kind })
  })

  it.each([null, "", CHROME, "curl/8.7.1", "SomeOtherBot/1.0"])(
    "doesn't take %s for a listed agent",
    (userAgent) => {
      expect(agentFor(userAgent)).toBeNull()
    }
  )
})

describe("what the gate logs", () => {
  it("counts a known bot's page request once: name, kind, path and status", async () => {
    const log = spy()

    const res = await gate.fetch(
      get("/courses?utm_source=chatgpt.com", GPTBOT),
      env("production")
    )

    expect(res.status).toBe(200)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith({
      event: "aeo_request",
      agent: "GPTBot",
      kind: "training",
      path: "/courses",
      status: 200,
    })
  })

  it("keeps the address and the user agent string out of the line", async () => {
    const log = spy()

    await gate.fetch(get("/", GPTBOT), env("production"))

    const line = JSON.stringify(log.mock.calls)
    expect(line).not.toContain(ADDRESS)
    expect(line).not.toContain("Mozilla")
    expect(line).not.toContain("openai.com")
  })

  it("doesn't count an unknown agent as a bot", async () => {
    const log = spy()

    await gate.fetch(get("/", CHROME), env("production"))
    await gate.fetch(get("/courses", "SomeOtherBot/1.0"), env("production"))
    await gate.fetch(get("/api/catalog", null), env("production"))

    expect(log).not.toHaveBeenCalled()
  })

  it.each(["/llms.txt", "/.well-known/search"])(
    "counts %s for any caller, with no agent named",
    async (path) => {
      const log = spy()

      const res = await gate.fetch(
        get(`${path}?q=spanish`, CHROME),
        env("production")
      )

      expect(log).toHaveBeenCalledTimes(1)
      expect(log).toHaveBeenCalledWith({
        event: "aeo_request",
        path,
        status: res.status,
      })
    }
  )

  it("counts a listed agent on a watched path once, not twice", async () => {
    const log = spy()

    await gate.fetch(get("/llms.txt", GPTBOT), env("production"))

    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0]?.[0]).toMatchObject({
      agent: "GPTBot",
      path: "/llms.txt",
    })
  })

  it.each(["/api/catalog", "/api/catalog/french-starter"])(
    "counts %s, the public catalog",
    async (path) => {
      const log = spy()

      await gate.fetch(get(path, GPTBOT), env("production"))

      expect(log).toHaveBeenCalledTimes(1)
      expect(log.mock.calls[0]?.[0]).toMatchObject({ path })
    }
  )

  // Cloudflare stores the full path beside the line, so there must be no line.
  it.each([
    "/api",
    "/api/auth/reset-password/abc123",
    "/api/catalogue",
    "/api/catalog/../auth/reset-password/abc123",
    "/api/catalog/%2e%2e/auth/reset-password/abc123",
  ])("writes nothing for %s, a private API path", async (path) => {
    const log = spy()

    const production = await gate.fetch(get(path, GPTBOT), env("production"))
    const staging = await gate.fetch(get(path, GPTBOT), env("staging"))

    expect(production.status).toBe(200)
    expect(staging.status).toBe(401)
    expect(log).not.toHaveBeenCalled()
  })

  it("answers the same with and without the count", async () => {
    spy()

    const asBot = await gate.fetch(get("/courses", GPTBOT), env("production"))
    const asPerson = await gate.fetch(
      get("/courses", CHROME),
      env("production")
    )

    expect(asBot.status).toBe(asPerson.status)
    expect(await asBot.text()).toBe(await asPerson.text())
    expect([...asBot.headers]).toEqual([...asPerson.headers])
  })

  it("makes no request of its own to count one", async () => {
    spy()
    const withBot = env("production")
    const withPerson = env("production")

    await gate.fetch(get("/courses", GPTBOT), withBot)
    await gate.fetch(get("/courses", CHROME), withPerson)

    expect(withBot.ASSETS.requests).toHaveLength(
      withPerson.ASSETS.requests.length
    )
    expect(withBot.API.requests).toHaveLength(withPerson.API.requests.length)
  })

  it("still serves the page when the log throws", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {
      throw new Error("no log")
    })

    const res = await gate.fetch(get("/courses", GPTBOT), env("production"))

    expect(res.status).toBe(200)
  })
})

describe("staging, with the count on", () => {
  it("still answers 401 without its password, to a bot too", async () => {
    const log = spy()
    const staging = env("staging")

    const res = await gate.fetch(get("/", GPTBOT), staging)

    expect(res.status).toBe(401)
    expect(res.headers.get("WWW-Authenticate")).toContain("Basic")
    expect(staging.ASSETS.requests).toHaveLength(0)
    expect(log).toHaveBeenCalledWith({
      event: "aeo_request",
      agent: "GPTBot",
      kind: "training",
      path: "/",
      status: 401,
    })
  })

  it("still answers 401 for a watched path without its password", async () => {
    spy()
    const staging = env("staging")

    const res = await gate.fetch(get("/llms.txt", CHROME), staging)

    expect(res.status).toBe(401)
    expect(staging.ASSETS.requests).toHaveLength(0)
  })
})
