/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import { readFileSync, writeFileSync } from "node:fs"

import { endedSince } from "../import/ended-since"
import { fail } from "./d1"

/**
 * `bun run db:ended-since <before.sql> <after.sql> <out.sql>`: after a restore,
 * the SQL that ends again what was ended since (docs/maintenance-plan.md, 6.4).
 */

const [before, after, output] = process.argv.slice(2)
if (before === undefined || after === undefined || output === undefined) {
  fail(
    "Usage: bun run db:ended-since <before.sql> <after.sql> <out.sql>\n\n  before  An export of the database as restored: the backup, or a new export.\n  after   The export made just before the restore.\n  out     Where to write the statements. Read them before you load them."
  )
}

const ended = endedSince(
  readFileSync(before, "utf8"),
  readFileSync(after, "utf8")
)
const count = (start: string): number =>
  ended.filter((statement) => statement.startsWith(start)).length
writeFileSync(output, ended.length === 0 ? "" : `${ended.join("\n")}\n`)
console.log(
  [
    "",
    `Wrote ${String(ended.length)} statement(s) to ${output}:`,
    `  ${String(count('DELETE FROM "users"'))} deleted account(s)`,
    `  ${String(count('UPDATE "accounts"'))} changed password(s)`,
    `  ${String(count('DELETE FROM "accounts"'))} removed sign-in method(s)`,
    `  ${String(count('DELETE FROM "passkeys"'))} removed passkey(s)`,
    `  ${String(count('UPDATE "invites"'))} used or revoked invite(s)`,
    "Read the file, then load it with wrangler d1 execute --file.",
    "",
  ].join("\n")
)
