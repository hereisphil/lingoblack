import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import type { ContentfulStatusCode } from "hono/utils/http-status"

import { CLIENT_ADDRESS_HEADER, type AppEnv } from "../env"
import { isOwnProject } from "../lib/pulse-project"

/** PostHog's EU ingest host (#211). */
const API_HOST = "eu.i.posthog.com"

/** Largest body the SDK may send. Larger ones are refused. */
export const PULSE_BODY_LIMIT = 1_000_000

/** The SDK only posts. A GET could carry an event in its address, past the project check. */
const ALLOWED_METHODS = new Set(["POST"])

/**
 * The two paths the SDK posts events to. With the web app's options it asks for
 * nothing else, so settings, flags, recordings and scripts are refused (#397).
 */
const ALLOWED_PATH = /^\/(e|i\/v0\/e)\/?$/

/** What PostHog needs from the browser's request. Every other header stays here (#397). */
const FORWARDED_REQUEST_HEADERS = ["accept", "content-type", "user-agent"]

/** What the SDK needs from PostHog's answer. Every other header, `Set-Cookie` included, is dropped. */
const FORWARDED_RESPONSE_HEADERS = ["content-type", "retry-after"]

type PulseRefusal = { status: ContentfulStatusCode; error: string }

/** Why a method or path is refused, or `null`. Asked before the body is read. */
function routeRefusal(method: string, pathOnly: string): PulseRefusal | null {
  if (!ALLOWED_METHODS.has(method)) {
    return { status: 405, error: "METHOD_NOT_ALLOWED" }
  }
  if (!ALLOWED_PATH.test(pathOnly)) {
    return { status: 404, error: "NOT_FOUND" }
  }
  return null
}

const TOO_LARGE: PulseRefusal = { status: 413, error: "PAYLOAD_TOO_LARGE" }

export type PulseUpstream = {
  url: string
  method: string
  headers: Headers
  body: ArrayBuffer | null
}

function pick(from: Headers, names: readonly string[]): Headers {
  const headers = new Headers()
  for (const name of names) {
    const value = from.get(name)
    if (value !== null) headers.set(name, value)
  }
  return headers
}

/** The headers PostHog gets: a short list, plus the visitor's address. */
function pulseRequestHeaders(request: Request): Headers {
  const headers = pick(request.headers, FORWARDED_REQUEST_HEADERS)
  const ip = request.headers.get(CLIENT_ADDRESS_HEADER) ?? ""
  if (ip.length > 0) headers.set("X-Forwarded-For", ip)
  return headers
}

/** The headers the browser gets back from PostHog. */
export function pulseResponseHeaders(upstream: Headers): Headers {
  return pick(upstream, FORWARDED_RESPONSE_HEADERS)
}

/**
 * Builds the PostHog request, or returns why it was refused. Cookie, Authorization
 * and Referer never leave LingoBlack. The visitor IP is passed on.
 */
export function preparePulseUpstream(
  request: Request,
  pathWithSearch: string,
  body: ArrayBuffer | null,
  projectKey: string | undefined
): PulseUpstream | PulseRefusal {
  const method = request.method.toUpperCase()
  const pathOnly = pathWithSearch.split("?")[0] ?? pathWithSearch
  const refused = routeRefusal(method, pathOnly)
  if (refused !== null) return refused

  if (body !== null && body.byteLength > PULSE_BODY_LIMIT) return TOO_LARGE

  // Where the owner has set the key, only that project's events pass.
  if (
    projectKey !== undefined &&
    !isOwnProject(pathWithSearch, body, projectKey)
  ) {
    return { status: 403, error: "FORBIDDEN" }
  }

  return {
    url: `https://${API_HOST}${pathWithSearch}`,
    method,
    headers: pulseRequestHeaders(request),
    body,
  }
}

/** The path PostHog sees: `/api/pulse`, where this is mounted, taken off. */
function upstreamPath(url: URL): string {
  return url.pathname.replace(/^\/api\/pulse/, "") || "/"
}

/**
 * First-party PostHog proxy at `/api/pulse/*`. No database, no session lookup,
 * no rate-limit row. Name is deliberate: blockers match `analytics` / `posthog`.
 */
export const pulseRoutes = new Hono<AppEnv>()

// Before any body is read (#395): a method or path the SDK never uses is refused, as is
// every request where the proxy is off (#397). A body over the limit is refused as it arrives.
pulseRoutes.use("/*", async (c, next) => {
  // Off everywhere but production: no other environment sends analytics.
  if (c.env.ANALYTICS_PROXY !== "on") {
    return c.json({ error: { code: "NOT_FOUND" } }, 404)
  }
  const refused = routeRefusal(
    c.req.method.toUpperCase(),
    upstreamPath(new URL(c.req.url))
  )
  if (refused !== null) {
    return c.json({ error: { code: refused.error } }, refused.status)
  }
  await next()
})
pulseRoutes.use(
  "/*",
  bodyLimit({
    maxSize: PULSE_BODY_LIMIT,
    onError: (c) =>
      c.json({ error: { code: TOO_LARGE.error } }, TOO_LARGE.status),
  })
)

pulseRoutes.all("/*", async (c) => {
  const url = new URL(c.req.url)
  const pathWithSearch = upstreamPath(url) + url.search

  const method = c.req.method.toUpperCase()
  const body =
    method === "GET" || method === "HEAD" || method === "OPTIONS"
      ? null
      : await c.req.raw.arrayBuffer()

  const prepared = preparePulseUpstream(
    c.req.raw,
    pathWithSearch,
    body,
    c.env.POSTHOG_PROJECT_KEY
  )
  if ("error" in prepared) {
    return c.json({ error: { code: prepared.error } }, prepared.status)
  }

  const upstream = await fetch(prepared.url, {
    method: prepared.method,
    headers: prepared.headers,
    body: prepared.body,
    redirect: "follow",
  })

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: pulseResponseHeaders(upstream.headers),
  })
})
