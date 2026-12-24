/**
 * Reorders a `wrangler d1 export` so `wrangler d1 execute` can load it into an
 * empty database. Why: docs/rebranding/decision.md, "How the move was done".
 */

const tailStart = /\s*CREATE (?:(?:UNIQUE )?INDEX|TRIGGER)/iy

interface SplitExport {
  /** Every statement before the indexes and triggers. */
  statements: string[]
  /** The indexes and triggers, as written. Empty when there are none. */
  tail: string
}

/**
 * Splits an export on `;` and stops at its first index or trigger. Both are
 * read outside single-quoted strings only, so no saved text is taken for SQL.
 */
export function splitExport(sql: string): SplitExport {
  const tailAt = (index: number): boolean => {
    tailStart.lastIndex = index
    return tailStart.test(sql)
  }
  const found: string[] = []
  let start = 0
  let quoted = false
  for (let index = 0; index < sql.length; index++) {
    if (index === start && tailAt(index)) {
      return { statements: found, tail: sql.slice(index).trimStart() }
    }
    const char = sql[index]
    if (char === "'") quoted = !quoted
    else if (char === ";" && !quoted) {
      const statement = sql.slice(start, index + 1).trim()
      if (statement !== ";") found.push(statement)
      start = index + 1
    }
  }
  if (quoted || sql.slice(start).trim() !== "") {
    throw new Error("The export ends inside a string or without a semicolon.")
  }
  return { statements: found, tail: "" }
}

const tableName = (statement: string): string =>
  /^(?:CREATE TABLE(?: IF NOT EXISTS)?|INSERT INTO)\s+[`"]?(\w+)/i.exec(
    statement
  )?.[1] ?? ""

function parentsFirst(creates: readonly string[]): string[] {
  const parents = new Map(
    creates.map((create) => [
      tableName(create),
      [...create.matchAll(/REFERENCES\s+[`"]?(\w+)/gi)].map((m) => m[1] ?? ""),
    ])
  )
  const ordered: string[] = []
  const visit = (table: string, path: readonly string[]): void => {
    if (ordered.includes(table) || !parents.has(table)) return
    if (path.includes(table))
      throw new Error(`Tables refer in a loop: ${table}`)
    for (const parent of parents.get(table) ?? []) {
      if (parent !== table) visit(parent, [...path, table])
    }
    ordered.push(table)
  }
  for (const table of parents.keys()) visit(table, [])
  return ordered
}

/**
 * Pragmas, then every table, then the rows parents first, then the export's
 * indexes and triggers as written. Rows keep their order within a table.
 */
export function orderExport(sql: string): string {
  const { statements: all, tail } = splitExport(sql)

  const pragmas = all.filter((s) => /^PRAGMA/i.test(s))
  const creates = all.filter((s) => /^CREATE TABLE/i.test(s))
  const rows = all.filter((s) => !pragmas.includes(s) && !creates.includes(s))
  const unknown = rows.find(
    (s) => !/^INSERT INTO/i.test(s) && !/^DELETE FROM sqlite_sequence/i.test(s)
  )
  if (unknown !== undefined) {
    throw new Error(`Unexpected statement: ${unknown.slice(0, 60)}`)
  }

  // The sequence reset and its rows go last, after the tables they count.
  const order = parentsFirst(creates)
  const rank = (s: string): number => {
    const at = order.indexOf(tableName(s))
    return at === -1 ? order.length : at
  }
  const sortedRows = rows
    .map((statement, index) => ({ statement, index }))
    .sort((a, b) => rank(a.statement) - rank(b.statement) || a.index - b.index)
    .map(({ statement }) => statement)

  const body = [...pragmas, ...creates, ...sortedRows].join("\n")
  return `${body}\n${tail}`
}
