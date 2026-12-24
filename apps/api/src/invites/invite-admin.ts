import { INVITE_TRIES } from "../lib/invites"

/**
 * The SQL and reports behind `db:create-invites`, `db:invites` (#191) and
 * `db:invite-batches` (#213), apart from wrangler so tests can run it.
 */

const HASH = /^[0-9a-f]{64}$/

/** A hash is our own hex digest; checked anyway, since it goes into SQL as text. */
function hashLiteral(hash: string): string {
  if (!HASH.test(hash)) throw new Error(`Not a SHA-256 hex digest: ${hash}`)
  return `'${hash}'`
}

const BATCH = /^[a-z0-9][a-z0-9-]{0,39}$/

/** A batch label: 1 to 40 lowercase letters, digits and dashes, such as `meetup-2027-02`. */
export function isBatchLabel(label: string): boolean {
  return BATCH.test(label)
}

function batchLiteral(batch: string | undefined): string {
  if (batch === undefined) return "NULL"
  if (!isBatchLabel(batch)) throw new Error(`Not a batch label: ${batch}`)
  return `'${batch}'`
}

/** A stored label, safe to print: whatever a hand-run statement put there. */
function shownBatch(batch: string): string {
  return batch.replace(/[^\x20-\x7e]/g, "?").slice(0, 40)
}

/** Saves new codes' hashes with their batch, as one statement: all of them or none. */
export function createInvitesStatement(
  hashes: readonly string[],
  batch?: string
): string {
  if (hashes.length === 0) throw new Error("No invites to create")
  const label = batchLiteral(batch)
  const values = hashes
    .map((hash) => `(${hashLiteral(hash)}, ${label})`)
    .join(", ")
  return `INSERT INTO invites (code_hash, batch) VALUES ${values}`
}

/** Stops a code working. A code already revoked keeps its first date. */
export function revokeInviteStatement(hash: string, now: Date): string {
  return `UPDATE invites SET revoked_at = ${String(now.getTime())} WHERE code_hash = ${hashLiteral(hash)} AND revoked_at IS NULL`
}

/** One row per invite, or the one with `hash`, oldest first, with the email of the account it made. */
export function invitesQuery(hash?: string): string {
  const where =
    hash === undefined ? "" : ` WHERE i.code_hash = ${hashLiteral(hash)}`
  return `SELECT i.code_hash, i.created_at, i.claimed_at, i.revoked_at, i.tries, i.batch,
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
  /** The channel the code was handed out in (#213). `null` on a code made without one. */
  batch: string | null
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
    const from = row.batch === null ? "" : `, batch ${shownBatch(row.batch)}`
    if (row.claimed_at !== null) {
      report.claimed += 1
      const who = row.claimed_by_email ?? "an account since deleted"
      report.lines.push(
        `${id}  claimed ${day(row.claimed_at)} by ${who}${from}`
      )
    } else if (row.revoked_at !== null) {
      report.revoked += 1
      report.lines.push(`${id}  revoked ${day(row.revoked_at)}${from}`)
    } else {
      if (row.tries < INVITE_TRIES) report.open += 1
      else report.outOfTries += 1
      if (row.tries > 0) {
        report.lines.push(
          `${id}  ${String(row.tries)} of ${String(INVITE_TRIES)} tries, no email confirmed yet${from}`
        )
      }
    }
  }
  return report
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const QUARTER_HOUR_MS = 15 * 60 * 1000

/**
 * One row per batch, codes without one last (#213). A sign-up is a claimed
 * code. Studied and stayed come from `study_quarter_hours`.
 */
export function inviteBatchesQuery(now: Date): string {
  const weekAgo = String(now.getTime() - WEEK_MS)
  return `SELECT i.batch,
  COUNT(*) AS codes,
  COUNT(i.claimed_at) AS sign_ups,
  COUNT(s.user_id) AS studied,
  COALESCE(SUM(i.claimed_at <= ${weekAgo}), 0) AS week_old,
  COALESCE(SUM(i.claimed_at <= ${weekAgo}
    AND (s.last + 1) * ${String(QUARTER_HOUR_MS)} > i.claimed_at + ${String(WEEK_MS)}), 0) AS stayed
  FROM invites i LEFT JOIN (
    SELECT user_id, MAX(quarter_hour) AS last FROM study_quarter_hours GROUP BY user_id
  ) s ON s.user_id = i.claimed_by
  GROUP BY i.batch
  ORDER BY i.batch IS NULL, i.batch`
}

export type InviteBatchRow = {
  batch: string | null
  codes: number
  sign_ups: number
  /** Sign-ups whose account has reviewed a word: a first session. */
  studied: number
  /** Sign-ups from 7 or more days ago: the ones day 7 retention can count. */
  week_old: number
  /** Of `week_old`, the accounts that studied 7 or more days after signing up. */
  stayed: number
}

/** One line per batch, as plain text: codes, sign-ups, first sessions, day 7 retention. */
export function inviteBatchReport(rows: readonly InviteBatchRow[]): string[] {
  return rows.map((row) => {
    const name = row.batch === null ? "(no batch)" : shownBatch(row.batch)
    const retention =
      row.week_old === 0
        ? "day 7 retention not known yet"
        : `day 7 retention ${String(row.stayed)} of ${String(row.week_old)} (${String(Math.round((row.stayed / row.week_old) * 100))}%)`
    return `${name}  ${String(row.codes)} code(s), ${String(row.sign_ups)} sign-up(s), ${String(row.studied)} first session(s), ${retention}`
  })
}
