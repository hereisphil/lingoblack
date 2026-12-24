/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import { isInviteCodeShape } from "@workspace/schemas/auth/invite"

import {
  invitesQuery,
  inviteReport,
  revokeInviteStatement,
  type InviteRow,
} from "../invites/invite-admin"
import { inviteCodeHash } from "../lib/invites"
import { fail, query, refuseUnknownFlags, targetArg, wrangler } from "./d1"

/**
 * `bun run db:invites [--target local|staging|production] [--revoke <code> [--yes]]`:
 * how many codes are left and who claimed which, or stop one working.
 */

const usage = `Usage: bun run db:invites [--target local|staging|production] [--revoke <code>] [--yes]

  --target  Which database: local (the default), staging or production.
  --revoke  Stop this code working. It still counts as used if it made an account.
            An account still waiting on its confirmation email can't confirm it any more.
  --yes     Needed to revoke on staging or production. Without it, nothing changes.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(argv, ["--target", "--revoke", "--yes"], usage)

const target = targetArg(argv, ["local", "staging", "production"], usage)
const revokeIndex = argv.indexOf("--revoke")

if (revokeIndex !== -1) {
  const code = argv[revokeIndex + 1] ?? ""
  if (!isInviteCodeShape(code))
    fail(`"${code}" isn't an invite code.\n\n${usage}`)
  const hash = await inviteCodeHash(code)
  const [row] = query<InviteRow>(target, invitesQuery(hash))
  if (row === undefined) fail(`No such code in ${target}.`)
  if (row.revoked_at !== null) fail(`That code was already revoked.`)
  if (target !== "local" && !argv.includes("--yes")) {
    fail(
      `Would revoke ${hash.slice(0, 8)} in ${target}. Nothing changed.\nRun again with --yes to revoke it.`
    )
  }
  wrangler(target, [
    "--yes",
    "--command",
    revokeInviteStatement(hash, new Date()),
  ])
  const note =
    row.claimed_at === null
      ? "It can no longer make an account."
      : "It had already made an account, which is not changed."
  console.log(`\nRevoked ${hash.slice(0, 8)} in ${target}. ${note}\n`)
  process.exit(0)
}

const report = inviteReport(query<InviteRow>(target, invitesQuery()))
console.log(
  [
    "",
    `Invites in ${target}: ${String(report.open)} open, ${String(report.claimed)} claimed, ${String(report.outOfTries)} out of tries, ${String(report.revoked)} revoked.`,
    ...(report.lines.length > 0 ? ["", ...report.lines] : []),
    "",
  ].join("\n")
)
