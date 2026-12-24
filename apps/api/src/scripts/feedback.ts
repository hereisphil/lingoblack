/// <reference types="node" />
/* eslint-disable no-console -- a command-line tool: the terminal is its output */
import {
  DEFAULT_FEEDBACK_LIMIT,
  MAX_FEEDBACK_LIMIT,
  dayStart,
  feedbackQuery,
  feedbackReport,
  type FeedbackRow,
} from "../owner/feedback-admin"
import { fail, query, refuseUnknownFlags, targetArg } from "./d1"

/**
 * `bun run db:feedback [--target local|staging|production] [--since <YYYY-MM-DD>] [--limit <n>]`:
 * the newest notes learners sent, as plain text. Changes nothing. Maintenance plan, 5.1.
 */

const usage = `Usage: bun run db:feedback [--target local|staging|production] [--since <YYYY-MM-DD>] [--limit <n>]

  --target  Which database: local (the default), staging or production.
  --since   Only notes sent on or after this day, in UTC.
  --limit   How many notes at most, 1 to ${String(MAX_FEEDBACK_LIMIT)}. ${String(DEFAULT_FEEDBACK_LIMIT)} when left out.`

const argv = process.argv.slice(2)
if (argv.includes("--help")) fail(usage)
refuseUnknownFlags(argv, ["--target", "--since", "--limit"], usage)

const target = targetArg(argv, ["local", "staging", "production"], usage)

const sinceIndex = argv.indexOf("--since")
const since =
  sinceIndex === -1 ? undefined : dayStart(argv[sinceIndex + 1] ?? "")
if (since === null) fail(`--since takes a day like 2026-12-03.\n\n${usage}`)

const limitIndex = argv.indexOf("--limit")
const limit =
  limitIndex === -1 ? DEFAULT_FEEDBACK_LIMIT : Number(argv[limitIndex + 1])
if (!Number.isInteger(limit) || limit < 1 || limit > MAX_FEEDBACK_LIMIT) {
  fail(
    `--limit must be a whole number from 1 to ${String(MAX_FEEDBACK_LIMIT)}.\n\n${usage}`
  )
}

const rows = query<FeedbackRow>(target, feedbackQuery({ since, limit }))
console.log(
  [
    "",
    `Feedback in ${target}: ${String(rows.length)} note(s), newest first.`,
    "",
    ...feedbackReport(rows),
  ].join("\n")
)
