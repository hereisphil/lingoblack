/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import { createInvitesStatement, isBatchLabel } from "../invites/invite-admin"
import { generateInviteCode, inviteCodeHash } from "../lib/invites"
import { appOrigin, fail, refuseUnknownFlags, targetArg, wrangler } from "./d1"

/**
 * `bun run db:create-invites --count <n> [--batch <label>] [--target local|staging|production] [--yes]`.
 * Prints each code once and stores only its hash. README, "Invite codes".
 */

const MAX_COUNT = 500

const usage = `Usage: bun run db:create-invites --count <n> [--batch <label>] [--target local|staging|production] [--yes]

  --count   How many codes to make, 1 to ${String(MAX_COUNT)}.
  --batch   The channel these codes are for, such as meetup-2027-02: 1 to 40
            lowercase letters, digits and dashes. db:invite-batches counts by it.
  --target  Where to make them: local (the default), staging or production.
  --yes     Needed to change staging or production. Without it, nothing changes.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(argv, ["--count", "--batch", "--target", "--yes"], usage)

const target = targetArg(argv, ["local", "staging", "production"], usage)
const countIndex = argv.indexOf("--count")
const count = Number(countIndex === -1 ? NaN : argv[countIndex + 1])
if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
  fail(
    `--count must be a whole number from 1 to ${String(MAX_COUNT)}.\n\n${usage}`
  )
}

const batchIndex = argv.indexOf("--batch")
const batch = batchIndex === -1 ? undefined : (argv[batchIndex + 1] ?? "")
if (batch !== undefined && !isBatchLabel(batch)) {
  fail(
    `--batch must be 1 to 40 lowercase letters, digits and dashes, and start with a letter or digit.\n\n${usage}`
  )
}
const inBatch = batch === undefined ? "" : ` in batch ${batch}`

if (target !== "local" && !argv.includes("--yes")) {
  fail(
    `Would make ${String(count)} invite code(s)${inBatch} in ${target}. Nothing changed.\nRun again with --yes to make them.`
  )
}

// Read first: nothing that can fail may come between saving the codes and printing them.
const origin = appOrigin(target)
const codes = Array.from({ length: count }, generateInviteCode)
const hashes = await Promise.all(codes.map(inviteCodeHash))
// Saved first: a code is printed only once the database knows it.
wrangler(target, ["--yes", "--command", createInvitesStatement(hashes, batch)])

console.log(
  [
    "",
    `Made ${String(count)} invite code(s)${inBatch} in ${target}. They are shown this once:`,
    "the database keeps only their hashes. Copy them somewhere safe now.",
    "",
    ...codes.map((code) => `${code}  ${origin}/signup?invite=${code}`),
    "",
  ].join("\n")
)
