import type { ApiError, ApiErrorCode } from "@workspace/schemas/api/error"
import type { Context, ErrorHandler, NotFoundHandler } from "hono"
import type { ContentfulStatusCode } from "hono/utils/http-status"

import { loggable } from "./loggable"

// One HTTP status per code, decided here once. `satisfies` makes TypeScript
// fail the build when a new code is added to the schema without a status.
const STATUS = {
  INVALID_REQUEST: 400,
  NOT_FOUND: 404,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const satisfies Record<ApiErrorCode, ContentfulStatusCode>

/**
 * The only way a route should send an error: a stable code and its status,
 * never a sentence. `return errorResponse(c, "NOT_FOUND")`.
 */
export function errorResponse(
  c: Context,
  code: ApiErrorCode,
  detail: Omit<ApiError["error"], "code"> = {}
): Response {
  const body: ApiError = { error: { code, ...detail } }
  return c.json(body, STATUS[code])
}

export const handleNotFound: NotFoundHandler = (c) =>
  errorResponse(c, "NOT_FOUND")

/**
 * A route threw. The client gets only the code. The log gets the details,
 * without a failed query's values (docs/security.md, "Logs and privacy").
 */
export const handleError: ErrorHandler = (err, c) => {
  console.error(loggable(err))
  return errorResponse(c, "INTERNAL_ERROR")
}
