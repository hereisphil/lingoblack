import type { MiddlewareHandler } from "hono"

import type { AppEnv } from "../env"
import { auth } from "./auth"
import { errorResponse } from "./errors"
import type { Limit } from "./rate-limit"

/** Where `app.ts` mounts Better Auth. */
const AUTH_BASE = "/api/auth"

/**
 * Every auth request from one address counts here, beside each route's own
 * limit (#395). Why 300: docs/security.md, "Rate limiting".
 */
export const AUTH_LIMIT: Limit = { windowSeconds: 60, max: 300 }

/** Where Google sends the learner back: one route per provider that is set up. */
const CALLBACK_ROUTE = "/callback/:id"

/** The reset email's link, and what its token may look like. */
const RESET_LINK_ROUTE = "/reset-password/:token"
const RESET_LINK = /^\/reset-password\/[A-Za-z0-9_-]{1,64}$/

type OpenRoutes = {
  /** `GET /get-session`, and so on: a method and an exact path. */
  exact: ReadonlySet<string>
  /** The methods the reset link answers, none where account emails are off. */
  resetLink: ReadonlySet<string>
}

/** The parts of Better Auth this file reads. */
type Endpoint = { path?: unknown; options?: { method?: unknown } }
type Options = { disabledPaths?: string[]; socialProviders?: object }

function methodsOf(endpoint: Endpoint): string[] {
  const method = endpoint.options?.method
  const methods = Array.isArray(method) ? method : [method]
  return methods.filter((name): name is string => typeof name === "string")
}

/**
 * The auth routes in use here: what Better Auth registers, less what `auth.ts`
 * turned off. A route with a parameter is open only if it is named below.
 */
function readOpenRoutes(env: Env): OpenRoutes {
  const { api, options } = auth(env) as unknown as {
    api: Record<string, Endpoint>
    options: Options
  }
  const disabled = new Set(options.disabledPaths)
  const providers = Object.keys(options.socialProviders ?? {})
  const exact = new Set<string>()
  const resetLink = new Set<string>()

  for (const endpoint of Object.values(api)) {
    const { path } = endpoint
    if (typeof path !== "string" || disabled.has(path)) continue
    for (const method of methodsOf(endpoint)) {
      if (path === CALLBACK_ROUTE) {
        for (const id of providers) exact.add(`${method} /callback/${id}`)
      } else if (path === RESET_LINK_ROUTE) {
        // On with the route the link leads to, so only with account emails.
        if (!disabled.has("/reset-password")) resetLink.add(method)
      } else if (!path.includes(":")) {
        exact.add(`${method} ${path}`)
      }
    }
  }
  return { exact, resetLink }
}

// Built once per `env`, like Better Auth itself (`auth.ts`).
const cache = new WeakMap<Env, OpenRoutes>()

function openRoutes(env: Env): OpenRoutes {
  const cached = cache.get(env)
  if (cached !== undefined) return cached

  const created = readOpenRoutes(env)
  cache.set(env, created)
  return created
}

/** Whether `method path` is an auth route in use here. `path` comes after `/api/auth`. */
function isAuthRoute(env: Env, method: string, path: string): boolean {
  const { exact, resetLink } = openRoutes(env)
  return (
    exact.has(`${method} ${path}`) ||
    (resetLink.has(method) && RESET_LINK.test(path))
  )
}

/** Every exact auth route in use here, as `METHOD /path`, sorted. For tests. */
export function exactAuthRoutes(env: Env): string[] {
  return [...openRoutes(env).exact].sort()
}

/**
 * Answers `404 NOT_FOUND` for anything but an auth route in use, before Better
 * Auth or the database sees it (#395). The path is matched as it was sent.
 */
export const requireAuthRoute: MiddlewareHandler<AppEnv> = async (c, next) => {
  const path = new URL(c.req.url).pathname.slice(AUTH_BASE.length)
  if (!isAuthRoute(c.env, c.req.method, path)) {
    return errorResponse(c, "NOT_FOUND")
  }
  await next()
}
