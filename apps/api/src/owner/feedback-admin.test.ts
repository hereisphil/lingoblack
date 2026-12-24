import { DatabaseSync } from "node:sqlite"
import { plainText } from "@workspace/schemas/api/feedback"
import { beforeEach, describe, expect, it } from "vitest"

import { migratedDatabase, migrations } from "../db/test-database"
import {
  dayStart,
  feedbackQuery,
  feedbackReport,
  type FeedbackRow,
} from "./feedback-admin"

/** The SQL `db:feedback` sends and what it prints, on the real migrations. */

const CLEANING = "0029_plain_text_feedback.sql"

const addLearners = `
  INSERT INTO users (id, name, email) VALUES
    ('usr_ana', 'Ana', 'ana@lingoblack.test'),
    ('usr_ben', 'Ben', 'ben@lingoblack.test')`

const controlCharacters = Array.from({ length: 0xa0 }, (_, code) =>
  String.fromCodePoint(code)
).filter((character) => plainText(character) !== character)

describe("feedbackQuery and feedbackReport", () => {
  let db: DatabaseSync
  const rows = (sql: string): FeedbackRow[] =>
    db.prepare(sql).all() as FeedbackRow[]
  const save = noteSaver(() => db)

  beforeEach(() => {
    db = migratedDatabase()
    db.exec(addLearners)
    db.exec(`
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-starter', 'Spanish', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech, gender,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-starter', 1, 'gato', 'noun', 'masculine',
          '["cat"]', '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');`)
  })

  it("lists the newest note first, with its sender and its word", () => {
    save({ id: "one", at: Date.UTC(2026, 11, 1, 9, 5), message: "First" })
    save({
      id: "two",
      userId: "usr_ben",
      at: Date.UTC(2026, 11, 2, 14, 30),
      message: "Second",
      mood: "happy",
      page: "/study/spanish-starter",
      courseId: "spanish-starter",
      cardId: "es-gato",
    })

    expect(feedbackReport(rows(feedbackQuery()))).toEqual([
      "2026-12-02 14:30 UTC  ben@lingoblack.test  happy",
      "  /study/spanish-starter  course spanish-starter  word gato",
      "  | Second",
      "",
      "2026-12-01 09:05 UTC  ana@lingoblack.test  no mood",
      "  /dashboard",
      "  | First",
      "",
    ])
  })

  it("keeps to the limit and to notes since a day", () => {
    save({ id: "old", at: Date.UTC(2026, 11, 1), message: "Old" })
    save({ id: "new", at: Date.UTC(2026, 11, 3), message: "New" })
    save({ id: "newer", at: Date.UTC(2026, 11, 4), message: "Newer" })

    const since = dayStart("2026-12-03") ?? undefined

    expect(rows(feedbackQuery({ since })).map((row) => row.message)).toEqual([
      "Newer",
      "New",
    ])
    expect(rows(feedbackQuery({ limit: 1 }))).toHaveLength(1)
  })

  it.each([0, 1.5, 501, Number.NaN])("refuses %d as a limit", (limit) => {
    expect(() => feedbackQuery({ limit })).toThrow(/Not a limit/)
  })

  it("refuses a time that is not a whole number", () => {
    expect(() => feedbackQuery({ since: Number.NaN })).toThrow(/Not a time/)
  })

  it.each(["yesterday", "2026-12-3", "2026-13-40", "2026-12-03 or 1"])(
    "does not take %j as a day",
    (day) => {
      expect(dayStart(day)).toBeNull()
    }
  )

  it("prints every field as plain text, a line of the message per row", () => {
    const report = feedbackReport([
      {
        created_at: Date.UTC(2026, 11, 2, 14, 30),
        email: "ana\u001b[2A@lingoblack.test",
        mood: null,
        page: "/a\rb\u009b",
        course_id: "c\u001b",
        word: "ga\nto",
        message: "one\u001b[1G\r\ntwo\rthree\u009b\u007f",
      },
    ])

    expect(report).toEqual([
      "2026-12-02 14:30 UTC  ana[2A@lingoblack.test  no mood",
      "  /a b  course c  word ga to",
      "  | one[1G",
      "  | two",
      "  | three",
      "",
    ])
    expect(
      controlCharacters.filter((character) =>
        report.join("").includes(character)
      )
    ).toEqual([])
  })
})

describe(CLEANING, () => {
  /** A database at the migration before the cleaning, and the cleaning itself. */
  function beforeCleaning(): { db: DatabaseSync; clean: () => void } {
    const db = new DatabaseSync(":memory:")
    db.exec("PRAGMA foreign_keys = ON")
    const all = migrations()
    const at = all.findIndex((migration) => migration.name === CLEANING)
    if (at === -1) throw new Error(`No ${CLEANING}`)
    const run = (from: number, to: number): void => {
      for (const migration of all.slice(from, to)) {
        for (const statement of migration.statements) db.exec(statement)
      }
    }
    run(0, at)
    db.exec(addLearners)
    return { db, clean: () => run(at, at + 1) }
  }

  it("leaves each saved note as the API would save it now", () => {
    const { db, clean } = beforeCleaning()
    const save = noteSaver(() => db)
    const notes = [
      "Plain, with a tab\tand a line\nand ¿qué? 👍",
      "one\r\ntwo\rthree",
      ...controlCharacters.map((character) => `a${character}b${character}`),
      "x\u0000a\u0000\u0000b\u0000c\u001b\u0000",
    ]
    notes.forEach((message, index) => {
      save({ id: `n${String(index)}`, message, page: `/${message}` })
    })

    clean()

    const saved = db
      .prepare("SELECT message, page FROM feedback ORDER BY created_at")
      .all()
    expect(saved).toEqual(
      notes.map((message) => ({
        message: plainText(message),
        page: `/${plainText(message)}`,
      }))
    )
  })

  it("keeps a note that had nothing to read in it, marked empty", () => {
    const { db, clean } = beforeCleaning()
    noteSaver(() => db)({ id: "blank", message: "\u001b\u009b\u0000" })

    clean()

    expect(db.prepare("SELECT message FROM feedback").all()).toEqual([
      { message: "(empty)" },
    ])
  })
})

type Note = {
  id: string
  message: string
  userId?: string
  at?: number
  mood?: string
  page?: string
  courseId?: string
  cardId?: string
}

/** Saves a note with bound values, so the test's own text is stored as it is. */
function noteSaver(db: () => DatabaseSync): (note: Note) => void {
  let next = Date.UTC(2026, 0, 1)
  return (note) => {
    next += 1000
    db()
      .prepare(
        `INSERT INTO feedback (id, user_id, message, mood, page, course_id, card_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        note.id,
        note.userId ?? "usr_ana",
        note.message,
        note.mood ?? null,
        note.page ?? "/dashboard",
        note.courseId ?? null,
        note.cardId ?? null,
        note.at ?? next
      )
  }
}
