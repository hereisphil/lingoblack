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
import type { ApiBindings } from "../env"
import { isOwnProject } from "../lib/pulse-project"
import {
  preparePulseUpstream,
  PULSE_BODY_LIMIT,
  pulseResponseHeaders,
} from "./pulse"

/** A dummy project. No test reaches PostHog: the ones that forward replace `fetch`. */
const KEY = "phc_apiTestOnly"
const INVITE = "DUMMYINVITE397"

function bytes(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer
}

/** A body as the SDK batches it, for `project`. */
function batch(project: string, events = [{ event: "$pageview" }]): string {
  return JSON.stringify({
    api_key: project,
    batch: events.map((event) => ({
      ...event,
      properties: { token: project },
    })),
  })
}

function post(headers: Record<string, string> = {}): Request {
  return new Request("https://lingoblack.com/api/pulse/e/", {
    method: "POST",
    headers,
    body: "{}",
  })
}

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
  it("forwards a short list of headers, and passes the visitor IP", () => {
    const request = post({
      Cookie: "better-auth.session=secret",
      Authorization: "Bearer not-a-posthog-key",
      Referer: `https://lingoblack.com/courses/french-starter?invite=${INVITE}`,
      Origin: "https://lingoblack.com",
      "X-Forwarded-For": "198.51.100.7",
      "X-Anything-Else": "stays here",
      "CF-Connecting-IP": "203.0.113.9",
      "Content-Type": "application/json",
      "User-Agent": "A browser",
    })

    const prepared = preparePulseUpstream(
      request,
      "/e/",
      bytes(batch(KEY)),
      KEY
    )
    expect("error" in prepared).toBe(false)
    if ("error" in prepared) return

    expect(prepared.url).toBe("https://eu.i.posthog.com/e/")
    expect(Object.fromEntries(prepared.headers)).toEqual({
      "content-type": "application/json",
      "user-agent": "A browser",
      "x-forwarded-for": "203.0.113.9",
    })
  })

  it("refuses every path but the two the SDK posts events to", () => {
    for (const path of [
      "/admin",
      "/static/array.js",
      "/static/1.467.1/toolbar.js",
      `/array/${KEY}/config`,
      `/array/${KEY}/config.js`,
      "/flags/",
      "/decide/",
      "/s/",
      "/batch/",
      "/e/extra",
    ]) {
      expect(
        preparePulseUpstream(post(), path, bytes(batch(KEY)), KEY),
        path
      ).toEqual({ status: 404, error: "NOT_FOUND" })
    }
    for (const path of ["/e/", "/e/?ip=0&_=1", "/i/v0/e/", "/i/v0/e"]) {
      expect(
        "error" in preparePulseUpstream(post(), path, bytes(batch(KEY)), KEY),
        path
      ).toBe(false)
    }
  })

  it("refuses every method but POST", () => {
    for (const method of ["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]) {
      const request = new Request("https://lingoblack.com/api/pulse/e/", {
        method,
      })
      expect(preparePulseUpstream(request, "/e/", null, KEY), method).toEqual({
        status: 405,
        error: "METHOD_NOT_ALLOWED",
      })
    }
  })

  it("refuses an oversized body", () => {
    const body = new ArrayBuffer(PULSE_BODY_LIMIT + 1)
    expect(preparePulseUpstream(post(), "/e/", body, KEY)).toEqual({
      status: 413,
      error: "PAYLOAD_TOO_LARGE",
    })
  })

  it("refuses another project's events", () => {
    expect(
      preparePulseUpstream(post(), "/e/", bytes(batch("phc_someoneElse")), KEY)
    ).toEqual({ status: 403, error: "FORBIDDEN" })
  })
})

describe("isOwnProject", () => {
  const own = (body: string, path = "/e/"): boolean =>
    isOwnProject(path, bytes(body), KEY)

  it("accepts the bodies the SDK sends for this project", () => {
    expect(own(batch(KEY))).toBe(true)
    // One event, and a bare list of them.
    expect(own(JSON.stringify({ properties: { token: KEY } }))).toBe(true)
    expect(own(JSON.stringify([{ properties: { token: KEY } }]))).toBe(true)
    // A leaving page's beacon: base64, bare or as a form field.
    const base64 = btoa(batch(KEY))
    expect(own(base64, "/e/?compression=base64")).toBe(true)
    expect(
      own(`data=${encodeURIComponent(base64)}`, "/e/?compression=base64")
    ).toBe(true)
  })

  it("refuses a body with any event for another project", () => {
    expect(own(batch("phc_someoneElse"))).toBe(false)
    expect(
      own(
        JSON.stringify({
          api_key: KEY,
          batch: [
            { properties: { token: KEY } },
            { properties: { token: "phc_someoneElse" } },
          ],
        })
      )
    ).toBe(false)
    expect(
      own(JSON.stringify({ api_key: "phc_someoneElse", batch: [{}] }))
    ).toBe(false)
    expect(own(JSON.stringify([{ token: "phc_someoneElse" }]))).toBe(false)
    expect(own(btoa(batch("phc_someoneElse")), "/e/?compression=base64")).toBe(
      false
    )
  })

  it("refuses a body it can't read, or one that names no project", () => {
    expect(own("")).toBe(false)
    expect(own("not json")).toBe(false)
    expect(own("null")).toBe(false)
    expect(own("[]")).toBe(false)
    expect(own(JSON.stringify({ api_key: KEY, batch: [] }))).toBe(false)
    expect(own(JSON.stringify({ event: "$pageview" }))).toBe(false)
    expect(own("%%%", "/e/?compression=base64")).toBe(false)
    // Compressed: the web app turns compression off so this never happens.
    expect(own(batch(KEY), "/e/?compression=gzip-js")).toBe(false)
    expect(isOwnProject("/e/", null, KEY)).toBe(false)
  })

  it("matches no body against an empty key", () => {
    expect(isOwnProject("/e/", bytes(batch("")), "")).toBe(false)
    expect(isOwnProject("/e/", bytes(batch(KEY)), "")).toBe(false)
  })
})

describe("pulseResponseHeaders", () => {
  it("hands the browser a short list of PostHog's headers, never a cookie", () => {
    const upstream = new Headers({
      "Content-Type": "application/json",
      "Retry-After": "30",
      "Set-Cookie": "ph_tracker=1; Path=/",
      "Access-Control-Allow-Origin": "*",
      "X-Anything-Else": "dropped",
    })
    expect(Object.fromEntries(pulseResponseHeaders(upstream))).toEqual({
      "content-type": "application/json",
      "retry-after": "30",
    })
  })
})

describe("POST /api/pulse", () => {
  /** The API as production runs it: the proxy on, and the project's key set. */
  const withProject = (): ApiBindings => ({
    ...api.env,
    ANALYTICS_PROXY: "on",
    POSTHOG_PROJECT_KEY: KEY,
  })

  /** Stands in for PostHog, so no test reaches the real host. */
  function standInForPostHog(): {
    url: string
    headers: Headers
    body: string
  }[] {
    const sent: { url: string; headers: Headers; body: string }[] = []
    const postHog: typeof fetch = (input, init) => {
      sent.push({
        url: String(input),
        headers: new Headers(init?.headers),
        body: new TextDecoder().decode(init?.body as ArrayBuffer),
      })
      return Promise.resolve(
        new Response('{"status":1}', {
          status: 202,
          headers: {
            "Content-Type": "application/json",
            "Set-Cookie": "ph_tracker=1; Path=/",
          },
        })
      )
    }
    vi.stubGlobal("fetch", postHog)
    return sent
  }

  it("refuses a write with no Origin (requireSameOrigin)", async () => {
    // Straight to the app: the test helper adds an Origin to every write.
    const res = await app.request(
      "/api/pulse/e/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: batch(KEY),
      },
      withProject()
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
        body: batch(KEY),
      },
      null,
      withProject()
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: { code: "FORBIDDEN" } })
  })

  it("refuses an unknown path, a script and the project's settings without calling PostHog", async () => {
    const sent = standInForPostHog()
    for (const path of [
      "/api/pulse/not-a-sdk-path",
      "/api/pulse/static/1.467.1/toolbar.js",
      `/api/pulse/array/${KEY}/config`,
    ]) {
      const res = await api.request(
        path,
        { method: "POST", body: batch(KEY) },
        null,
        withProject()
      )
      expect(res.status, path).toBe(404)
      expect(await res.json()).toEqual({ error: { code: "NOT_FOUND" } })
    }
    expect(sent).toEqual([])
  })

  it("refuses another project's events without calling PostHog", async () => {
    const sent = standInForPostHog()
    const res = await api.request(
      "/api/pulse/e/",
      { method: "POST", body: batch("phc_someoneElse") },
      null,
      withProject()
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: { code: "FORBIDDEN" } })
    expect(sent).toEqual([])
  })

  it("forwards nothing where the proxy is off, as locally and on staging", async () => {
    const sent = standInForPostHog()
    const res = await api.request(
      "/api/pulse/e/",
      { method: "POST", body: batch(KEY) },
      null,
      { ...withProject(), ANALYTICS_PROXY: "off" }
    )
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: "NOT_FOUND" } })
    expect(api.env.ANALYTICS_PROXY).toBe("off")
    expect(sent).toEqual([])
  })

  it("checks no project until the key is set", async () => {
    const sent = standInForPostHog()
    const res = await api.request(
      "/api/pulse/e/",
      { method: "POST", body: batch("phc_someoneElse") },
      null,
      { ...api.env, ANALYTICS_PROXY: "on" }
    )
    expect(res.status).toBe(202)
    expect(sent).toHaveLength(1)
  })

  it("forwards this project's events to PostHog, without the learner's cookie", async () => {
    const sent = standInForPostHog()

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
        body: batch(KEY),
      },
      null,
      withProject()
    )

    expect(res.status).toBe(202)
    expect(await res.text()).toBe('{"status":1}')
    expect(res.headers.get("Set-Cookie")).toBeNull()
    expect(sent.map(({ url }) => url)).toEqual([
      "https://eu.i.posthog.com/e/?ip=0",
    ])
    expect(sent[0]?.headers.get("Cookie")).toBeNull()
    expect(sent[0]?.headers.get("Authorization")).toBeNull()
    expect(sent[0]?.body).toBe(batch(KEY))
  })

  it("no request it forwards holds an invite code from the page's address", async () => {
    const sent = standInForPostHog()

    // A request whose headers hold the address of the page it came from.
    const res = await api.request(
      "/api/pulse/e/?compression=base64",
      {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          Referer: `https://lingoblack.com/courses/french-starter?invite=${INVITE}`,
        },
        body: btoa(batch(KEY, [{ event: "$pageleave" }])),
      },
      null,
      withProject()
    )

    expect(res.status).toBe(202)
    expect(sent).toHaveLength(1)
    for (const { url, headers, body } of sent) {
      expect(url).not.toContain(INVITE)
      expect(body).not.toContain(INVITE)
      expect(JSON.stringify([...headers])).not.toContain(INVITE)
      expect(headers.get("Referer")).toBeNull()
    }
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

  /** The proxy on, as in production (#397). Off, it refuses before any of this. */
  const proxyOn = (): ApiBindings => ({ ...api.env, ANALYTICS_PROXY: "on" })

  function send(
    path: string,
    stream: ReadableStream<Uint8Array>,
    env: ApiBindings = proxyOn()
  ): Promise<Response> {
    return api.request(
      path,
      {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: stream,
        duplex: "half",
      } as RequestInit,
      null,
      env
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
      null,
      proxyOn()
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

  it("is not read at all where the proxy is off (#397)", async () => {
    const endless = endlessBody()

    const res = await send("/api/pulse/e/", endless.body, api.env)

    expect(res.status).toBe(404)
    expect(endless.sent).toBeLessThanOrEqual(64 * 1024)
    expect(await api.db.select().from(requestCounts)).toEqual([])
  })
})
