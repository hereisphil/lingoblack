/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import { readFileSync, writeFileSync } from "node:fs"

import { orderExport } from "../import/order-export"
import { fail } from "./d1"

/**
 * `bun run db:order-export <export.sql> <ordered.sql>`: makes a D1 export load
 * into an empty database. Used to restore a backup (docs/maintenance-plan.md, 6.4).
 */

const [input, output] = process.argv.slice(2)
if (input === undefined || output === undefined) {
  fail("Usage: bun run db:order-export <export.sql> <ordered.sql>")
}

writeFileSync(output, orderExport(readFileSync(input, "utf8")))
console.log(`Wrote ${output}. Load it with wrangler d1 execute --file.`)
