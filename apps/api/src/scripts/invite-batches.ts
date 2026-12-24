/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import {
  inviteBatchesQuery,
  inviteBatchReport,
  type InviteBatchRow,
} from "../invites/invite-admin"
import { fail, query, refuseUnknownFlags, targetArg } from "./d1"

/**
 * `bun run db:invite-batches [--target local|staging|production]`: sign-ups,
 * first sessions and day 7 retention per invite batch (#213). It only reads.
 */

const usage = `Usage: bun run db:invite-batches [--target local|staging|production]

  --target  Which database: local (the default), staging or production.

  A sign-up is a code that made an account. A first session is an account that
  reviewed a word. Day 7 retention counts the accounts that studied 7 or more
  days after signing up, out of the sign-ups from 7 or more days ago.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(argv, ["--target"], usage)

const target = targetArg(argv, ["local", "staging", "production"], usage)
const lines = inviteBatchReport(
  query<InviteBatchRow>(target, inviteBatchesQuery(new Date()))
)
console.log(
  [
    "",
    `Invite batches in ${target}:`,
    "",
    ...(lines.length > 0 ? lines : ["No invite codes yet."]),
    "",
  ].join("\n")
)
