/**
 * Text as a SQL value, for the scripts that reach D1 through `wrangler d1 execute`,
 * which takes no bound values. Only hex digits reach the statement, whatever was typed.
 */
export function textLiteral(text: string): string {
  const hex = Array.from(new TextEncoder().encode(text), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
  return `CAST(X'${hex}' AS TEXT)`
}
