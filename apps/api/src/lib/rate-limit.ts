import type { RateLimitName } from "@workspace/schemas/api/error"
import { and, eq, gt, lte, sql } from "drizzle-orm"
import type { Context, MiddlewareHandler } from "hono"

import { database, type Database } from "../db/client"
import { requestCounts } from "../db/schema"
import { CLIENT_ADDRESS_HEADER, type AppEnv } from "../env"
import { errorResponse } from "./errors"
import { viewerId } from "./viewer"

/** At most `max` in each window of `windowSeconds`: requests, or what `cost` counts. */
export type Limit = { windowSeconds: number; max: number }

export type Decision =
  { allowed: true } | { allowed: false; retryAfter: number }

/**
 * Counts `cost` (a request, or the reviews it saves) against `key` in D1, in one
 * statement so simultaneous requests can't slip by. A refusal writes nothing.
 */
export async function consume(
  db: Database,
  key: string,
  { windowSeconds, max }: Limit,
  now: number,
  cost = 1
): Promise<Decision> {
  if (cost > max) return { allowed: false, retryAfter: windowSeconds }
  const windowMs = windowSeconds * 1000
  const { count, windowStart } = requestCounts
  const windowOver = sql`${now} - ${windowStart} >= ${windowMs}`
  const [row] = await db
    .insert(requestCounts)
    .values({ key, count: cost, windowStart: now })
    .onConflictDoUpdate({
      target: requestCounts.key,
      set: {
        count: sql`case when ${windowOver} then ${cost} else ${count} + ${cost} end`,
        windowStart: sql`case when ${windowOver} then ${now} else ${windowStart} end`,
      },
      // Only while it fits: past the limit the row stays as it is.
      setWhere: sql`${windowOver} or ${count} + ${cost} <= ${max}`,
    })
    .returning({ count })
  if (row !== undefined) return { allowed: true }

  const [current] = await db
    .select({ windowStart })
    .from(requestCounts)
    .where(eq(requestCounts.key, key))
  const retryAfter = Math.ceil(
    ((current?.windowStart ?? now) + windowMs - now) / 1000
  )
  return { allowed: false, retryAfter: Math.max(1, retryAfter) }
}

/**
 * Returns `cost` to `key`, for work `consume` counted that then saved nothing.
 * A count that would reach 0 loses its row: the table keeps none at 0.
 */
export async function giveBack(
  db: Database,
  key: string,
  cost: number
): Promise<void> {
  const { count } = requestCounts
  const ofKey = eq(requestCounts.key, key)
  await db.batch([
    db.delete(requestCounts).where(and(ofKey, lte(count, cost))),
    db
      .update(requestCounts)
      .set({ count: sql`${count} - ${cost}` })
      .where(and(ofKey, gt(count, cost))),
  ])
}

/** What is left of a limit, and when it is whole again (`null`: nothing spent). */
export type Standing = { remaining: number; resetsAt: number | null }

/** Reads `key`'s count without spending any of it. */
export async function standing(
  db: Database,
  key: string,
  { windowSeconds, max }: Limit,
  now: number
): Promise<Standing> {
  const { count, windowStart } = requestCounts
  const [row] = await db
    .select({ count, windowStart })
    .from(requestCounts)
    .where(eq(requestCounts.key, key))
  const windowMs = windowSeconds * 1000
  if (row === undefined || now - row.windowStart >= windowMs) {
    return { remaining: max, resetsAt: null }
  }
  return {
    remaining: Math.max(0, max - row.count),
    resetsAt: row.windowStart + windowMs,
  }
}

export function learnerKey(route: string, userId: string): string {
  return `lingoblack|${route}|learner:${userId}`
}

/** An IPv6 address's eight groups, `::` filled in, each four digits. */
function ipv6Groups(address: string): string[] {
  const [head = "", tail] = address.split("::")
  const left = head === "" ? [] : head.split(":")
  if (tail === undefined) return left.map((group) => group.padStart(4, "0"))
  const right = tail === "" ? [] : tail.split(":")
  const zeros = Array<string>(8 - left.length - right.length).fill("0")
  return [...left, ...zeros, ...right].map((group) => group.padStart(4, "0"))
}

/**
 * What one address counts as: itself for IPv4, its /64 for IPv6, since one
 * subscriber gets a whole /64 to rotate through. Better Auth does the same (#184).
 */
export function addressNetwork(address: string): string {
  const lower = address.toLowerCase()
  if (!lower.includes(":")) return lower
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(lower)
  if (mapped?.[1] !== undefined) return mapped[1]
  return `${ipv6Groups(lower).slice(0, 4).join(":")}::/64`
}

function addressKey(c: Context<AppEnv>, route: string): string {
  // Locally there is no such header, so one count is shared.
  const address = c.req.header(CLIENT_ADDRESS_HEADER)
  const network = address === undefined ? "local" : addressNetwork(address)
  return `lingoblack|${route}|address:${network}`
}

/**
 * `429 RATE_LIMITED` with `Retry-After`, or `null` when every limit allowed it.
 * `limit` names the refusing limit for a client that treats it apart.
 */
export function refusal(
  c: Context<AppEnv>,
  decisions: readonly Decision[],
  limit?: RateLimitName
): Response | null {
  const waits = decisions.flatMap((decision) =>
    decision.allowed ? [] : [decision.retryAfter]
  )
  if (waits.length === 0) return null

  c.header("Retry-After", String(Math.max(...waits)))
  return errorResponse(c, "RATE_LIMITED", limit === undefined ? {} : { limit })
}

/**
 * Limits a route per learner and per address. Mount after `requireViewer`.
 * A refusal is `429 RATE_LIMITED` with `Retry-After` in seconds.
 */
export function limitRequests(
  route: string,
  limits: { perLearner: Limit; perAddress: Limit }
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const db = database(c.env.DB)
    const now = Date.now()

    // One after the other: a refused learner never spends what their network shares.
    const learner = await consume(
      db,
      learnerKey(route, viewerId(c)),
      limits.perLearner,
      now
    )
    const refused = refusal(c, [learner])
    if (refused !== null) return refused
    const address = await consume(
      db,
      addressKey(c, route),
      limits.perAddress,
      now
    )
    return refusal(c, [address]) ?? next()
  }
}

/**
 * Limits a route per learner alone. Mount after `requireViewer`. One count per
 * request, half of `limitRequests`' writes, for reads the app makes often.
 */
function limitLearner(route: string, limit: Limit): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const decision = await consume(
      database(c.env.DB),
      learnerKey(route, viewerId(c)),
      limit,
      Date.now()
    )
    return refusal(c, [decision]) ?? next()
  }
}

/**
 * Reads of one learner's data, shared by every route that mounts `limitReads`.
 * Saving a review refetches two of them, so this is twice the review limit.
 */
export const READ_LIMIT: Limit = { windowSeconds: 60, max: 120 }

/** Every route that reads a learner's data counts here (#182). */
export const limitReads = limitLearner("reads", READ_LIMIT)

/**
 * Limits a public route per address alone: a visitor has no learner id.
 * The same `429 RATE_LIMITED` refusal as `limitRequests`.
 */
export function limitAddress(
  route: string,
  limit: Limit
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const decision = await consume(
      database(c.env.DB),
      addressKey(c, route),
      limit,
      Date.now()
    )
    return refusal(c, [decision]) ?? next()
  }
}
