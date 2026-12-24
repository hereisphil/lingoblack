import type { Context, MiddlewareHandler } from "hono"
import { bodyLimit } from "hono/body-limit"

import type { AppEnv } from "../env"
import { errorResponse } from "./errors"

/** The part of a Zod schema this file uses, so the API needs no Zod import. */
type Schema<T> = {
  safeParse: (value: unknown) => { success: true; data: T } | { success: false }
}

type Target = "json" | "query" | "param"

/**
 * The largest JSON body any route reads. A full review batch is about 25 KB, so
 * a bigger one is refused before it is read in full or parsed (#182).
 */
export const MAX_JSON_BODY_BYTES = 64 * 1024

/** Refuses a bigger body as it arrives. The auth routes mount it too (#395). */
export const limitBody = bodyLimit({
  maxSize: MAX_JSON_BODY_BYTES,
  onError: (c) => errorResponse(c, "INVALID_REQUEST"),
})

/**
 * A body must say it is JSON. A cross-site form can only send form or plain
 * text bodies, so this also refuses a forged write (#169).
 */
function isJson(c: Context<AppEnv>): boolean {
  const type = c.req.header("Content-Type") ?? ""
  return type.split(";")[0]?.trim().toLowerCase() === "application/json"
}

async function read(c: Context<AppEnv>, target: Target): Promise<unknown> {
  switch (target) {
    case "json":
      return isJson(c)
        ? c.req.json<unknown>().catch(() => undefined)
        : undefined
    case "query":
      return c.req.query()
    case "param":
      return c.req.param()
  }
}

/**
 * Checks the JSON body, query or path params against a schema; a refusal
 * answers 400 INVALID_REQUEST. See apps/api/README.md, "Checking a request".
 */
export function validate<T extends Target, Out extends object>(
  target: T,
  schema: Schema<Out>
  // `out` is what `c.req.valid(target)` returns in the route.
): MiddlewareHandler<AppEnv, string, { out: Record<T, Out> }> {
  return async (c, next) => {
    // Hono's `Next` returns nothing, so a refusal is set on `c.res`.
    const check = async (): Promise<void> => {
      const result = schema.safeParse(await read(c, target))
      if (!result.success) {
        c.res = errorResponse(c, "INVALID_REQUEST")
        return
      }
      c.req.addValidatedData(target, result.data)
      await next()
    }
    return target === "json" ? limitBody(c, check) : check()
  }
}
