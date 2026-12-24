import { oneLine } from "./feedback-admin"
import { textLiteral } from "./sql-text"

/**
 * The SQL and summary behind `db:account` (#399), apart from wrangler so tests
 * can run it. Maintenance plan, 6.7.
 */

/** The account with this email address, in any case, with what it holds. */
export function accountQuery(email: string): string {
  return `SELECT u.id, u.email, u.name, u.email_verified, u.created_at,
  (SELECT count(*) FROM enrollments e WHERE e.user_id = u.id) AS courses,
  (SELECT count(*) FROM reviews r WHERE r.user_id = u.id) AS reviews,
  (SELECT count(*) FROM feedback f WHERE f.user_id = u.id) AS notes,
  (SELECT count(*) FROM mnemonics m WHERE m.author_id = u.id) AS mnemonics
  FROM users u WHERE lower(u.email) = lower(${textLiteral(email.trim())})`
}

export type AccountRow = {
  id: string
  email: string
  name: string
  email_verified: number
  created_at: number
  courses: number
  reviews: number
  notes: number
  mnemonics: number
}

/** Deletes one account by its id. Everything that belongs to it goes with it. */
export function deleteAccountStatement(id: string): string {
  return `DELETE FROM users WHERE id = ${textLiteral(id)}`
}

/** Deletes the stories one learner wrote. Without it they stay, with no author. */
export function deleteMnemonicsStatement(authorId: string): string {
  return `DELETE FROM mnemonics WHERE author_id = ${textLiteral(authorId)}`
}

/** The account as the terminal shows it before anything is deleted. */
export function accountSummary(row: AccountRow): string[] {
  return [
    `Id:       ${oneLine(row.id)}`,
    `Email:    ${oneLine(row.email)}${row.email_verified === 1 ? "" : " (not confirmed)"}`,
    `Name:     ${oneLine(row.name)}`,
    `Joined:   ${new Date(row.created_at).toISOString().slice(0, 10)}`,
    `Holds:    ${String(row.courses)} course(s), ${String(row.reviews)} review(s), ${String(row.notes)} feedback note(s), ${String(row.mnemonics)} mnemonic(s) written`,
  ]
}
