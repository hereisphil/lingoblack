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

/**
 * What may go in the log in place of `value`: a failed query keeps its SQL, the
 * database's reason and its stack, never its values. Anything else is unchanged.
 */
export function loggable(value: unknown): unknown {
  if (typeof value === "string") return withoutValues(value)
  if (!(value instanceof Error)) return value

  const message = withoutValues(value.message)
  const cause = loggable(value.cause)
  if (message === value.message && cause === value.cause) return value

  // A copy, because Drizzle's error also keeps the values in `params`.
  const safe = new Error(message, cause === undefined ? {} : { cause })
  safe.name = value.name
  safe.stack = `${value.name}: ${message}${framesOf(value)}`
  return safe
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
