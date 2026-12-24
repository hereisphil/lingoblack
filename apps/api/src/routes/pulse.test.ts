import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { app } from "../app"
import { requestCounts } from "../db/schema"
import { startTestApi, type TestApi } from "../db/test-d1"
import { preparePulseUpstream, PULSE_BODY_LIMIT } from "./pulse"

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
})

describe("preparePulseUpstream", () => {
  it("strips Cookie and Authorization, and passes the visitor IP", () => {
    const request = new Request("https://lingoblack.com/api/pulse/e/", {
      method: "POST",
      headers: {
        Cookie: "better-auth.session=secret",
        Authorization: "Bearer not-a-posthog-key",
        "CF-Connecting-IP": "203.0.113.9",
        "Content-Type": "application/json",
      },
      body: "{}",
    })

    const prepared = preparePulseUpstream(
      request,
      "/e/",
      new TextEncoder().encode("{}").buffer as ArrayBuffer
    )
    expect("error" in prepared).toBe(false)
    if ("error" in prepared) return

    expect(prepared.url).toBe("https://eu.i.posthog.com/e/")
    expect(prepared.headers.get("Cookie")).toBeNull()
    expect(prepared.headers.get("Authorization")).toBeNull()
    expect(prepared.headers.get("X-Forwarded-For")).toBe("203.0.113.9")
    expect(prepared.headers.get("Content-Type")).toBe("application/json")
  })

  it("sends static assets to the EU asset host", () => {
    const request = new Request(
      "https://lingoblack.com/api/pulse/static/array.js",
      { method: "GET" }
    )
    const prepared = preparePulseUpstream(request, "/static/array.js", null)
    expect("error" in prepared).toBe(false)
    if ("error" in prepared) return
    expect(prepared.url).toBe("https://eu-assets.i.posthog.com/static/array.js")
  })

  it("refuses an unknown path", () => {
    const request = new Request("https://lingoblack.com/api/pulse/admin", {
      method: "GET",
    })
    expect(preparePulseUpstream(request, "/admin", null)).toEqual({
      status: 404,
      error: "NOT_FOUND",
    })
  })

  it("refuses an oversized body", () => {
    const request = new Request("https://lingoblack.com/api/pulse/e/", {
      method: "POST",
    })
    const body = new ArrayBuffer(PULSE_BODY_LIMIT + 1)
    expect(preparePulseUpstream(request, "/e/", body)).toEqual({
      status: 413,
      error: "PAYLOAD_TOO_LARGE",
    })
  })
})

describe("POST /api/pulse", () => {
  it("refuses a write with no Origin (requireSameOrigin)", async () => {
    // Straight to the app: the test helper adds an Origin to every write.
    const res = await app.request(
      "/api/pulse/e/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      },
      api.env
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: { code: "FORBIDDEN" } })
  })

  it("refuses a write from another site", async () => {
    const res = await api.request(
      "/api/pulse/e/",
      {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: "{}",
      },
      null
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: { code: "FORBIDDEN" } })
  })

  it("refuses an unknown path without calling PostHog", async () => {
    const res = await api.request(
      "/api/pulse/not-a-sdk-path",
      { method: "GET" },
      null
    )
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: "NOT_FOUND" } })
  })

  it("forwards a same-origin write to PostHog, without the learner's cookie", async () => {
    // Stands in for PostHog, so no test reaches the real host.
    const sent: { url: string; headers: Headers }[] = []
    const postHog: typeof fetch = (input, init) => {
      sent.push({ url: String(input), headers: new Headers(init?.headers) })
      return Promise.resolve(new Response('{"status":1}', { status: 202 }))
    }
    vi.stubGlobal("fetch", postHog)

    // The test helper adds the app's own Origin to every write.
    const res = await api.request(
      "/api/pulse/e/?ip=0",
      {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          Cookie: "better-auth.session_token=secret",
          Authorization: "Bearer not-a-posthog-key",
        },
        body: "{}",
      },
      null
    )

    expect(res.status).toBe(202)
    expect(await res.text()).toBe('{"status":1}')
    expect(sent.map(({ url }) => url)).toEqual([
      "https://eu.i.posthog.com/e/?ip=0",
    ])
    expect(sent[0]?.headers.get("Cookie")).toBeNull()
    expect(sent[0]?.headers.get("Authorization")).toBeNull()
  })
})

describe("a body over the size limit on /api/pulse (#395)", () => {
  /** Stands in for PostHog, and counts the requests that reach it. */
  function stubPostHog(): { calls: number } {
    const seen = { calls: 0 }
    const postHog: typeof fetch = () => {
      seen.calls += 1
      return Promise.resolve(new Response('{"status":1}', { status: 200 }))
    }
    vi.stubGlobal("fetch", postHog)
    return seen
  }

  /** A body that never ends, and how much of it was asked for. */
  function endlessBody(): { body: ReadableStream<Uint8Array>; sent: number } {
    const chunk = new TextEncoder().encode(" ".repeat(64 * 1024))
    const stream = {
      sent: 0,
      body: new ReadableStream<Uint8Array>({
        pull(controller) {
          stream.sent += chunk.length
          controller.enqueue(chunk)
        },
      }),
    }
    return stream
  }

  function send(
    path: string,
    stream: ReadableStream<Uint8Array>
  ): Promise<Response> {
    return api.request(
      path,
      {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: stream,
        duplex: "half",
      } as RequestInit,
      null
    )
  }

  it("is refused before all of it is read", async () => {
    const postHog = stubPostHog()
    const endless = endlessBody()

    const res = await send("/api/pulse/e/", endless.body)

    expect(res.status).toBe(413)
    expect(await res.json()).toEqual({ error: { code: "PAYLOAD_TOO_LARGE" } })
    expect(endless.sent).toBeLessThan(PULSE_BODY_LIMIT * 2)
    expect(postHog.calls).toBe(0)
    vi.unstubAllGlobals()
  })

  it("is refused by its Content-Length, unread", async () => {
    const postHog = stubPostHog()

    const res = await api.request(
      "/api/pulse/e/",
      {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          "Content-Length": String(PULSE_BODY_LIMIT + 1),
        },
        body: "{}",
      },
      null
    )

    expect(res.status).toBe(413)
    expect(postHog.calls).toBe(0)
    vi.unstubAllGlobals()
  })

  it("is not read at all on a path the proxy refuses", async () => {
    const endless = endlessBody()

    const res = await send("/api/pulse/not-a-sdk-path", endless.body)

    expect(res.status).toBe(404)
    expect(endless.sent).toBeLessThanOrEqual(64 * 1024)
    expect(await api.db.select().from(requestCounts)).toEqual([])
  })
})
