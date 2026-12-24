import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import type { ContentfulStatusCode } from "hono/utils/http-status"

import { CLIENT_ADDRESS_HEADER, type AppEnv } from "../env"

/** PostHog EU ingest and static asset hosts (#211). */
const API_HOST = "eu.i.posthog.com"
const ASSET_HOST = "eu-assets.i.posthog.com"

/** Largest body the SDK may send. Larger ones are refused. */
export const PULSE_BODY_LIMIT = 1_000_000

const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "OPTIONS"])

/**
 * Paths the browser SDK uses under `api_host`. Anything else is refused so
 * this route is not an open proxy.
 */
const ALLOWED_PATH =
  /^\/(e\/?$|i\/v0\/e\/?$|flags\/?$|decide\/?$|batch\/?$|s\/?$|static\/|array\/)/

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

/**
 * Builds the PostHog request, or returns why it was refused. Cookie and
 * Authorization never leave LingoBlack. The visitor IP is passed on.
 */
export function preparePulseUpstream(
  request: Request,
  pathWithSearch: string,
  body: ArrayBuffer | null
): PulseUpstream | PulseRefusal {
  const method = request.method.toUpperCase()
  const pathOnly = pathWithSearch.split("?")[0] ?? pathWithSearch
  const refused = routeRefusal(method, pathOnly)
  if (refused !== null) return refused

  if (body !== null && body.byteLength > PULSE_BODY_LIMIT) return TOO_LARGE

  const isAsset =
    pathOnly.startsWith("/static/") || pathOnly.startsWith("/array/")
  const host = isAsset ? ASSET_HOST : API_HOST
  const headers = new Headers(request.headers)
  headers.delete("cookie")
  headers.delete("authorization")
  headers.delete("host")
  const ip = request.headers.get(CLIENT_ADDRESS_HEADER) ?? ""
  if (ip.length > 0) headers.set("X-Forwarded-For", ip)

  return {
    url: `https://${host}${pathWithSearch}`,
    method,
    headers,
    body: method === "GET" || method === "HEAD" ? null : body,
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

// Before any body is read (#395): a method or path the SDK never uses is
// refused, and a body over the limit is refused as it arrives.
pulseRoutes.use("/*", async (c, next) => {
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

  const prepared = preparePulseUpstream(c.req.raw, pathWithSearch, body)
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
    headers: upstream.headers,
  })
})
