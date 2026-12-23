import { INVITE_TRIES } from "../lib/invites"

/**
 * The SQL and report behind `db:create-invites` and `db:invites` (#191),
 * apart from wrangler so tests can run it. README, "Invite codes".
 */

const HASH = /^[0-9a-f]{64}$/

/** A hash is our own hex digest; checked anyway, since it goes into SQL as text. */
function hashLiteral(hash: string): string {
  if (!HASH.test(hash)) throw new Error(`Not a SHA-256 hex digest: ${hash}`)
  return `'${hash}'`
}

/** Saves new codes' hashes, as one statement: all of them or none. */
export function createInvitesStatement(hashes: readonly string[]): string {
  if (hashes.length === 0) throw new Error("No invites to create")
  const values = hashes.map((hash) => `(${hashLiteral(hash)})`).join(", ")
  return `INSERT INTO invites (code_hash) VALUES ${values}`
}

/** Stops a code working. A code already revoked keeps its first date. */
export function revokeInviteStatement(hash: string, now: Date): string {
  return `UPDATE invites SET revoked_at = ${String(now.getTime())} WHERE code_hash = ${hashLiteral(hash)} AND revoked_at IS NULL`
}

/** One row per invite, or the one with `hash`, oldest first, with the email of the account it made. */
export function invitesQuery(hash?: string): string {
  const where =
    hash === undefined ? "" : ` WHERE i.code_hash = ${hashLiteral(hash)}`
  return `SELECT i.code_hash, i.created_at, i.claimed_at, i.revoked_at, i.tries,
  u.email AS claimed_by_email
  FROM invites i LEFT JOIN users u ON u.id = i.claimed_by${where}
  ORDER BY i.created_at, i.code_hash`
}

export type InviteRow = {
  code_hash: string
  created_at: number
  claimed_at: number | null
  revoked_at: number | null
  /** Sign-ups that waited on an email, at most `INVITE_TRIES` (#363). */
  tries: number
  claimed_by_email: string | null
}

export type InviteReport = {
  open: number
  claimed: number
  revoked: number
  /** Three sign-ups and no confirmed email yet: only the last of them still can. */
  outOfTries: number
  /** One line per used, tried or revoked code, by the first 8 characters of its hash. */
  lines: string[]
}

const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

/** Counts, and what happened to each code that is no longer untouched. */
export function inviteReport(rows: readonly InviteRow[]): InviteReport {
  const report: InviteReport = {
    open: 0,
    claimed: 0,
    revoked: 0,
    outOfTries: 0,
    lines: [],
  }
  for (const row of rows) {
    const id = row.code_hash.slice(0, 8)
    if (row.claimed_at !== null) {
      report.claimed += 1
      const who = row.claimed_by_email ?? "an account since deleted"
      report.lines.push(`${id}  claimed ${day(row.claimed_at)} by ${who}`)
    } else if (row.revoked_at !== null) {
      report.revoked += 1
      report.lines.push(`${id}  revoked ${day(row.revoked_at)}`)
    } else {
      if (row.tries < INVITE_TRIES) report.open += 1
      else report.outOfTries += 1
      if (row.tries > 0) {
        report.lines.push(
          `${id}  ${String(row.tries)} of ${String(INVITE_TRIES)} tries, no email confirmed yet`
        )
      }
    }
  }
  return report
}
