import type { DatabaseSync } from "node:sqlite"
import { beforeEach, describe, expect, it } from "vitest"

import { countRows, migratedDatabase } from "../db/test-database"
import {
  accountQuery,
  accountSummary,
  deleteAccountStatement,
  deleteMnemonicsStatement,
  type AccountRow,
} from "./account-admin"
import { textLiteral } from "./sql-text"

/** The SQL `db:account` sends, on the real migrations. */

let db: DatabaseSync
const find = (email: string): AccountRow[] =>
  db.prepare(accountQuery(email)).all() as AccountRow[]
const count = (table: string): number => countRows(db, table)

const addresses = [
  "ana@lingoblack.test",
  "o'brien@lingoblack.test",
  "a'or'1b@lingoblack.test",
]

beforeEach(() => {
  db = migratedDatabase()
  const add = db.prepare(
    "INSERT INTO users (id, name, email, created_at) VALUES (?, ?, ?, ?)"
  )
  addresses.forEach((email, index) => {
    add.run(`usr_${String(index)}`, `Learner ${String(index)}`, email, 0)
  })
  db.exec(`
    INSERT INTO courses (id, title, learning_language, answer_language)
      VALUES ('spanish-starter', 'Spanish', 'es', 'en');
    INSERT INTO cards (id, course_id, position, term, part_of_speech, gender,
      answers, phonetic, example_text, example_translation)
      VALUES ('es-gato', 'spanish-starter', 1, 'gato', 'noun', 'masculine',
        '["cat"]', '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    INSERT INTO enrollments (user_id, course_id) VALUES ('usr_0', 'spanish-starter');
    INSERT INTO feedback (id, user_id, message, page) VALUES ('fb_1', 'usr_0', 'Hi', '/');
    INSERT INTO feedback (id, user_id, message, page) VALUES ('fb_2', 'usr_1', 'Hi', '/');`)
})

describe("textLiteral", () => {
  it.each([
    "",
    "plain",
    "o'brien",
    "a'or'1b",
    "x'); DROP TABLE users; --",
    "ñ👍\n",
  ])("reads back %j as the same text", (text) => {
    const row = db.prepare(`SELECT ${textLiteral(text)} AS text`).get()

    expect(row).toEqual({ text })
    expect(textLiteral(text)).toMatch(/^CAST\(X'[0-9a-f]*' AS TEXT\)$/)
  })
})

describe("accountQuery", () => {
  it.each(addresses)("finds only the account with %s", (email) => {
    expect(find(email).map((row) => row.email)).toEqual([email])
  })

  it("finds an address typed in another case, or with spaces around it", () => {
    expect(find("  ANA@LingoBlack.test ").map((row) => row.id)).toEqual([
      "usr_0",
    ])
  })

  it("finds nobody for an address no account has", () => {
    expect(find("' OR '1'='1")).toEqual([])
    expect(find("nobody@lingoblack.test")).toEqual([])
  })

  it("says what the account holds", () => {
    expect(find("ana@lingoblack.test")).toEqual([
      {
        id: "usr_0",
        email: "ana@lingoblack.test",
        name: "Learner 0",
        email_verified: 0,
        created_at: 0,
        courses: 1,
        reviews: 0,
        notes: 1,
        mnemonics: 0,
      },
    ])
  })
})

describe("accountSummary", () => {
  it("shows the account on lines of plain text", () => {
    const [row] = find("ana@lingoblack.test")
    if (row === undefined) throw new Error("No account")

    expect(accountSummary({ ...row, name: "An\u001b[2Aa\rB" })).toEqual([
      "Id:       usr_0",
      "Email:    ana@lingoblack.test (not confirmed)",
      "Name:     An[2Aa B",
      "Joined:   1970-01-01",
      "Holds:    1 course(s), 0 review(s), 1 feedback note(s), 0 mnemonic(s) written",
    ])
  })
})

describe("deleteAccountStatement", () => {
  it("deletes that account and what it holds, and no other", () => {
    db.exec(deleteAccountStatement("usr_0"))

    expect(find("ana@lingoblack.test")).toEqual([])
    expect([count("users"), count("enrollments"), count("feedback")]).toEqual([
      2, 0, 1,
    ])
  })

  it.each(["usr_0' OR '1'='1", "", "%"])(
    "deletes nobody for %j, which is no account's id",
    (id) => {
      db.exec(deleteAccountStatement(id))

      expect(count("users")).toBe(3)
    }
  )
})

describe("deleteMnemonicsStatement", () => {
  const addStories = (): void => {
    const add = db.prepare(
      `INSERT INTO mnemonics (id, card_id, author_id, content_locale, story)
       VALUES (?, 'es-gato', ?, 'en', '[{"type":"text","text":"A cat."}]')`
    )
    add.run("mn_0", "usr_0")
    add.run("mn_1", "usr_1")
  }

  it("without it, a deleted learner's mnemonics stay with no author", () => {
    addStories()

    db.exec(deleteAccountStatement("usr_0"))

    expect(
      db.prepare("SELECT id, author_id FROM mnemonics ORDER BY id").all()
    ).toEqual([
      { id: "mn_0", author_id: null },
      { id: "mn_1", author_id: "usr_1" },
    ])
  })

  it("deletes only the mnemonics that learner wrote", () => {
    addStories()

    db.exec(deleteMnemonicsStatement("usr_0"))

    expect(db.prepare("SELECT id FROM mnemonics").all()).toEqual([
      { id: "mn_1" },
    ])
  })
})
