import { plainText } from "@workspace/schemas/api/feedback"

/**
 * The SQL and report behind `db:feedback` (#399), apart from wrangler so tests
 * can run it. Maintenance plan, 5.1.
 */

export const DEFAULT_FEEDBACK_LIMIT = 50
export const MAX_FEEDBACK_LIMIT = 500

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** A `YYYY-MM-DD` day as the UTC millisecond it starts at, or `null` when it isn't one. */
export function dayStart(day: string): number | null {
  if (!DAY.test(day)) return null
  const start = Date.parse(`${day}T00:00:00Z`)
  return Number.isNaN(start) ? null : start
}

export type FeedbackQuery = {
  /** Only notes sent at or after this time, in milliseconds. */
  since?: number
  limit?: number
}

/** The newest notes first, each with its sender's email and its word. */
export function feedbackQuery({
  since,
  limit = DEFAULT_FEEDBACK_LIMIT,
}: FeedbackQuery = {}): string {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_FEEDBACK_LIMIT)
    throw new Error(`Not a limit: ${String(limit)}`)
  if (since !== undefined && !Number.isInteger(since))
    throw new Error(`Not a time: ${String(since)}`)
  const where =
    since === undefined ? "" : ` WHERE f.created_at >= ${String(since)}`
  return `SELECT f.created_at, u.email, f.mood, f.page, f.course_id, c.term AS word, f.message
  FROM feedback f JOIN users u ON u.id = f.user_id
  LEFT JOIN cards c ON c.id = f.card_id${where}
  ORDER BY f.created_at DESC, f.id LIMIT ${String(limit)}`
}

export type FeedbackRow = {
  created_at: number
  email: string
  mood: string | null
  page: string
  course_id: string | null
  word: string | null
  message: string
}

/** One line of plain text, whatever it was saved as. */
export function oneLine(text: string): string {
  return plainText(text).replace(/[\n\t]+/g, " ")
}

const minute = (ms: number): string =>
  `${new Date(ms).toISOString().slice(0, 16).replace("T", " ")} UTC`

/**
 * What the terminal shows for each note. Every line of a message starts with a bar,
 * so a note's own text can't pass for another note's heading.
 */
export function feedbackReport(rows: readonly FeedbackRow[]): string[] {
  return rows.flatMap((row) => {
    const where = [
      oneLine(row.page),
      ...(row.course_id === null ? [] : [`course ${oneLine(row.course_id)}`]),
      ...(row.word === null ? [] : [`word ${oneLine(row.word)}`]),
    ]
    return [
      `${minute(row.created_at)}  ${oneLine(row.email)}  ${row.mood === null ? "no mood" : oneLine(row.mood)}`,
      `  ${where.join("  ")}`,
      ...plainText(row.message)
        .split("\n")
        .map((line) => `  | ${line}`),
      "",
    ]
  })
}
