/**
 * Compares two `wrangler d1 export` files and writes the SQL that ends again
 * what was ended between them. Why: docs/maintenance-plan.md, 6.4.
 */
import { splitExport } from "./order-export"

/** One row: each column's value as the export wrote it, still SQL. */
type Row = ReadonlyMap<string, string>

const insert = /^INSERT INTO\s+[`"]?(\w+)[`"]?\s*\(([^)]*)\)\s*VALUES\s*\(/i

/** Splits a row's values on the commas outside strings and brackets. */
function values(list: string): string[] {
  const found: string[] = []
  let start = 0
  let depth = 0
  let quoted = false
  for (let index = 0; index < list.length; index++) {
    const char = list[index]
    if (char === "'") quoted = !quoted
    else if (quoted) continue
    else if (char === "(") depth++
    else if (char === ")") depth--
    else if (char === "," && depth === 0) {
      found.push(list.slice(start, index).trim())
      start = index + 1
    }
  }
  return [...found, list.slice(start).trim()]
}

type Rows = Map<string, Row>

/** A table's rows by the SQL of their key. */
function rows(statements: readonly string[], table: string, key: string): Rows {
  const found = new Map<string, Row>()
  for (const statement of statements) {
    const match = insert.exec(statement)
    if (match?.[1] !== table) continue
    const columns = (match[2] ?? "")
      .split(",")
      .map((column) => column.trim().replace(/[`"]/g, ""))
    const list = statement.slice(match[0].length, statement.lastIndexOf(")"))
    const cells = values(list)
    if (cells.length !== columns.length) {
      throw new Error(`A ${table} row doesn't match its columns.`)
    }
    const row = new Map(columns.map((column, at) => [column, cells[at] ?? ""]))
    found.set(cell(row, key), row)
  }
  return found
}

function cell(row: Row, column: string): string {
  const value = row.get(column)
  if (value === undefined) throw new Error(`No ${column} column in the export.`)
  return value
}

const INVITE_STATE = ["claimed_at", "revoked_at", "tries"] as const

/**
 * What to run on a database restored to `before` so that it ends what `after`,
 * the export made just before the restore, had ended. It adds nothing back.
 */
export function endedSince(before: string, after: string): string[] {
  const was = splitExport(before).statements
  const is = splitExport(after).statements
  const table = (name: string, key = "id"): Record<"was" | "is", Rows> => ({
    was: rows(was, name, key),
    is: rows(is, name, key),
  })
  const users = table("users")
  const gone = (userId: string): boolean => !users.is.has(userId)
  const ended: string[] = []

  for (const id of users.was.keys()) {
    if (gone(id)) ended.push(`DELETE FROM "users" WHERE "id" = ${id};`)
  }

  // A deleted learner's rows go with the learner, so only the others are listed.
  const accounts = table("accounts")
  for (const [id, account] of accounts.was) {
    if (gone(cell(account, "user_id"))) continue
    const now = accounts.is.get(id)
    if (now === undefined) {
      ended.push(`DELETE FROM "accounts" WHERE "id" = ${id};`)
    } else if (cell(now, "password") !== cell(account, "password")) {
      ended.push(
        `UPDATE "accounts" SET "password" = ${cell(now, "password")} WHERE "id" = ${id};`
      )
    }
  }

  const passkeys = table("passkeys")
  for (const [id, passkey] of passkeys.was) {
    if (gone(cell(passkey, "user_id")) || passkeys.is.has(id)) continue
    ended.push(`DELETE FROM "passkeys" WHERE "id" = ${id};`)
  }

  const invites = table("invites", "code_hash")
  for (const [hash, invite] of invites.was) {
    const now = invites.is.get(hash)
    if (now === undefined) continue
    if (INVITE_STATE.every((c) => cell(now, c) === cell(invite, c))) continue
    // An account made after `before` is not in the restored database.
    const claimer = cell(now, "claimed_by")
    const claimedBy =
      users.was.has(claimer) && !gone(claimer) ? claimer : "NULL"
    ended.push(
      `UPDATE "invites" SET "claimed_by" = ${claimedBy}, ${INVITE_STATE.map(
        (c) => `"${c}" = ${cell(now, c)}`
      ).join(", ")} WHERE "code_hash" = ${hash};`
    )
  }
  return ended
}
