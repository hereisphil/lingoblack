/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import {
  isDayCount,
  MAX_DAYS,
  newAccountsQuery,
  newAccountsReport,
  type NewAccountsRow,
} from "../accounts/new-accounts"
import { fail, query, refuseUnknownFlags, targetArg } from "./d1"

/**
 * `bun run db:new-accounts [--days <n>] [--target local|staging|production]`: how many
 * new accounts studied, and how many came back the next day (#388). It only reads.
 */

const usage = `Usage: bun run db:new-accounts [--days <n>] [--target local|staging|production]

  --days    How many days back an account may have been made: 1 to ${String(MAX_DAYS)}. 30 when absent.
  --target  Which database: local (the default), staging or production.

  A new account is one made in those days that confirmed its email or studied.
  It came back the next day if it studied 12 to 48 hours after it was made,
  counted out of the accounts made 48 or more hours ago.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(argv, ["--days", "--target"], usage)

const target = targetArg(argv, ["local", "staging", "production"], usage)
const daysAt = argv.indexOf("--days")
const days = daysAt === -1 ? 30 : Number(argv[daysAt + 1])
if (!isDayCount(days)) {
  fail(`--days takes a whole number from 1 to ${String(MAX_DAYS)}.\n\n${usage}`)
}

const [row] = query<NewAccountsRow>(target, newAccountsQuery(new Date(), days))
if (row === undefined) fail("The database gave no answer.")
console.log(
  [
    "",
    `Accounts made in the last ${String(days)} day(s), in ${target}:`,
    "",
    ...newAccountsReport(row),
    "",
  ].join("\n")
)
