/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import {
  accountQuery,
  accountSummary,
  deleteAccountStatement,
  deleteMnemonicsStatement,
  type AccountRow,
} from "../owner/account-admin"
import { fail, query, refuseUnknownFlags, targetArg, wrangler } from "./d1"

/**
 * `bun run db:account --email <address> [--delete <id>]`: shows one learner's
 * account, or deletes it. The options are in `usage`. Maintenance plan, 6.7.
 */

const usage = `Usage: bun run db:account --email <address> [--target local|staging|production] [--delete <id>] [--mnemonics] [--yes]

  --email      The address on the account. Without --delete, the account is shown and nothing changes.
  --target     Which database: local (the default), staging or production.
  --delete     Delete the account. Takes the id the first run showed, and it must match.
  --mnemonics  With --delete: also delete the mnemonics this learner wrote. Without it they stay, with no author.
  --yes        Needed to delete on staging or production. Without it, nothing changes.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(
  argv,
  ["--email", "--target", "--delete", "--mnemonics", "--yes"],
  usage
)

const target = targetArg(argv, ["local", "staging", "production"], usage)
const emailIndex = argv.indexOf("--email")
const email = emailIndex === -1 ? "" : (argv[emailIndex + 1] ?? "")
if (email.trim() === "" || email.startsWith("--")) {
  fail(`--email needs an address.\n\n${usage}`)
}

const found = query<AccountRow>(target, accountQuery(email))
if (found.length === 0) fail(`No account with that address in ${target}.`)
const [account] = found
if (account === undefined || found.length > 1) {
  fail(
    `${String(found.length)} accounts match that address in ${target}. Nothing changed.`
  )
}

console.log(
  ["", `Account in ${target}:`, "", ...accountSummary(account), ""].join("\n")
)

const deleteIndex = argv.indexOf("--delete")
if (deleteIndex === -1) {
  if (argv.includes("--mnemonics") || argv.includes("--yes")) {
    fail(`--mnemonics and --yes only go with --delete.\n\n${usage}`)
  }
  console.log(
    "Nothing changed. To delete this account, run again with --delete and the id above.\n"
  )
  process.exit(0)
}

const id = argv[deleteIndex + 1] ?? ""
if (id !== account.id) {
  fail(
    "--delete must be given the id shown above, to confirm which account goes. Nothing changed."
  )
}
const withMnemonics = argv.includes("--mnemonics")
if (target !== "local" && !argv.includes("--yes")) {
  fail(
    `Would delete this account in ${target}${withMnemonics ? ", and the mnemonics it wrote" : ""}. Nothing changed.\nThis can't be undone. Run again with --yes to delete it.`
  )
}

const statements = [
  ...(withMnemonics ? [deleteMnemonicsStatement(account.id)] : []),
  deleteAccountStatement(account.id),
]
wrangler(target, ["--yes", "--command", statements.join("; ")])

const left = query<AccountRow>(target, accountQuery(email))
if (left.length > 0) fail(`The account is still in ${target}. Look again.`)
const kept =
  !withMnemonics && account.mnemonics > 0
    ? ` Its ${String(account.mnemonics)} mnemonic(s) stay, with no author.`
    : ""
console.log(
  `Deleted the account in ${target}, and checked that it is gone.${kept}\n`
)
