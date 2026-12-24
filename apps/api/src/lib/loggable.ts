/**
 * Drizzle ends a failed query's message with the values it was run with: a
 * session token, an email, a password hash. The SQL before them has only `?`.
 */
const QUERY_VALUES = /(Failed query: [\s\S]*?)\nparams: [\s\S]*/

/** D1 repeats a value it can't bind, in its error and in that error's cause. */
const UNBOUND_VALUE = /(Type '[^']*' not supported) for value [\s\S]*/

function withoutValues(text: string): string {
  return text.replace(QUERY_VALUES, "$1").replace(UNBOUND_VALUE, "$1")
}

/** The stack's lines without its first part, which repeats the message. */
function framesOf({ stack = "", message }: Error): string {
  const start = stack.indexOf(message)
  return start === -1 ? "" : stack.slice(start + message.length)
}

type Plain = Record<string, unknown>

function isPlain(value: unknown): value is Plain {
  if (typeof value !== "object" || value === null) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** One condition of a `where` list, without the value it compares with. */
function withoutValue(condition: unknown): unknown {
  if (!isPlain(condition)) return "[condition]"
  const { value: _value, ...rest } = condition
  return rest
}

/**
 * A plain object or list a library logs beside its message. Better Auth logs
 * a query's `where` list, values included: each keeps its field, never its value.
 */
function loggableData(value: Plain | unknown[], seen: Set<object>): unknown {
  if (seen.has(value)) return "[circular]"
  const inside = new Set(seen).add(value)
  if (Array.isArray(value)) return value.map((item) => clean(item, inside))
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      key === "where" && Array.isArray(item)
        ? item.map(withoutValue)
        : clean(item, inside),
    ])
  )
}

function clean(value: unknown, seen: Set<object>): unknown {
  if (typeof value === "string") return withoutValues(value)
  if (Array.isArray(value) || isPlain(value)) return loggableData(value, seen)
  if (!(value instanceof Error)) return value

  const message = withoutValues(value.message)
  const cause = clean(value.cause, seen)
  if (message === value.message && cause === value.cause) return value

  // A copy, because Drizzle's error also keeps the values in `params`.
  const safe = new Error(message, cause === undefined ? {} : { cause })
  safe.name = value.name
  safe.stack = `${value.name}: ${message}${framesOf(value)}`
  return safe
}

/**
 * What may go in the log in place of `value`: a failed query keeps its SQL and
 * reason, never its values, and a `where` list keeps its fields. Else unchanged.
 */
export function loggable(value: unknown): unknown {
  return clean(value, new Set())
}

/** Better Auth's log, cleaned. It passes errors as the message or after it. */
export function logAuth(
  level: "debug" | "info" | "warn" | "error",
  message: unknown,
  ...details: unknown[]
): void {
  const line = ["[Better Auth]", ...[message, ...details].map(loggable)]
  // Better Auth's own level is `warn`, so nothing quieter gets here.
  if (level === "error") console.error(...line)
  else console.warn(...line)
}
