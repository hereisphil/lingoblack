/**
 * The SQL and report behind `db:new-accounts` (#388): how many new accounts study again the next
 * day. Apart from wrangler so tests can run it. It reads counts only, never a learner.
 */

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const QUARTER_HOUR_MS = 15 * 60 * 1000

/** The next day starts 12 hours after the account was made, so a second sitting that evening isn't one. */
const NEXT_DAY_FROM_MS = 12 * HOUR_MS
/** And ends 48 hours after. An account younger than that can still come back. */
const NEXT_DAY_UNTIL_MS = 2 * DAY_MS

/** How far back `--days` may look. */
export const MAX_DAYS = 365

/** Whether `days` is a whole number of days the query accepts. */
export function isDayCount(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= MAX_DAYS
}

/**
 * One row of counts for the accounts made in the last `days` days, read from `study_quarter_hours`. An account
 * counts once its email is confirmed or it has studied: one that never got in is not a sign-up (#175).
 */
export function newAccountsQuery(now: Date, days: number): string {
  if (!isDayCount(days))
    throw new Error(`Not a number of days: ${String(days)}`)
  const since = String(now.getTime() - days * DAY_MS)
  const twoDaysAgo = String(now.getTime() - NEXT_DAY_UNTIL_MS)
  const quarter = String(QUARTER_HOUR_MS)
  return `SELECT COUNT(*) AS accounts,
  COUNT(s.user_id) AS studied,
  COALESCE(SUM(u.created_at <= ${twoDaysAgo}), 0) AS two_days_old,
  COALESCE(SUM(u.created_at <= ${twoDaysAgo} AND EXISTS (
    SELECT 1 FROM study_quarter_hours q
    WHERE q.user_id = u.id
      AND q.quarter_hour * ${quarter} >= u.created_at + ${String(NEXT_DAY_FROM_MS)}
      AND q.quarter_hour * ${quarter} < u.created_at + ${String(NEXT_DAY_UNTIL_MS)}
  )), 0) AS came_back
  FROM users u LEFT JOIN (
    SELECT DISTINCT user_id FROM study_quarter_hours
  ) s ON s.user_id = u.id
  WHERE u.created_at > ${since} AND (u.email_verified = 1 OR s.user_id IS NOT NULL)`
}

export type NewAccountsRow = {
  /** Accounts made in the window that got in. */
  accounts: number
  /** Of `accounts`, the ones that reviewed a word. */
  studied: number
  /** Of `accounts`, the ones made 48 or more hours ago: whose next day is over. */
  two_days_old: number
  /** Of `two_days_old`, the ones that studied 12 to 48 hours after the account was made. */
  came_back: number
}

/** The counts as plain text, one per line. */
export function newAccountsReport(row: NewAccountsRow): string[] {
  const cameBack =
    row.two_days_old === 0
      ? "Came back the next day: not known yet"
      : `Came back the next day: ${String(row.came_back)} of ${String(row.two_days_old)} (${String(Math.round((row.came_back / row.two_days_old) * 100))}%)`
  return [
    `New accounts: ${String(row.accounts)}`,
    `Studied at least once: ${String(row.studied)}`,
    cameBack,
  ]
}
