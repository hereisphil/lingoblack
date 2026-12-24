import type { DatabaseSync } from "node:sqlite"
import { beforeEach, describe, expect, it } from "vitest"

import { migratedDatabase } from "../db/test-database"
import {
  newAccountsQuery,
  newAccountsReport,
  type NewAccountsRow,
} from "./new-accounts"

/** The SQL `db:new-accounts` sends, on the real migrations (#388). */

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const now = new Date("2027-01-20T12:00:00.000Z")
const ago = (ms: number): number => now.getTime() - ms

let db: DatabaseSync
const counts = (days = 30): NewAccountsRow =>
  db.prepare(newAccountsQuery(now, days)).get() as NewAccountsRow

function account(id: string, madeAt: number, confirmed = true): void {
  db.prepare(
    "INSERT INTO users (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, id, `${id}@lingoblack.test`, confirmed ? 1 : 0, madeAt, madeAt)
}

/** A quarter hour of study, as the trigger on `reviews` writes it. */
function studied(id: string, at: number): void {
  db.prepare(
    "INSERT OR IGNORE INTO study_quarter_hours (user_id, quarter_hour) VALUES (?, ?)"
  ).run(id, Math.floor(at / (15 * 60 * 1000)))
}

beforeEach(() => {
  db = migratedDatabase()
})

describe("newAccountsQuery", () => {
  it("answers zeros for an empty database", () => {
    expect(counts()).toEqual({
      accounts: 0,
      studied: 0,
      two_days_old: 0,
      came_back: 0,
    })
  })

  it("counts who studied, and who came back 12 to 48 hours after signing up", () => {
    // Studied at sign-up and the next morning: came back.
    account("usr_back", ago(5 * DAY))
    studied("usr_back", ago(5 * DAY))
    studied("usr_back", ago(5 * DAY - 14 * HOUR))
    // Studied at sign-up and an hour later: one day's study.
    account("usr_once", ago(5 * DAY))
    studied("usr_once", ago(5 * DAY))
    studied("usr_once", ago(5 * DAY - HOUR))
    // Came back, but only on the fourth day.
    account("usr_late", ago(5 * DAY))
    studied("usr_late", ago(2 * DAY))
    // Confirmed, never studied.
    account("usr_idle", ago(5 * DAY))

    expect(counts()).toEqual({
      accounts: 4,
      studied: 3,
      two_days_old: 4,
      came_back: 1,
    })
  })

  it("leaves an account younger than 48 hours out of the next day's count", () => {
    account("usr_young", ago(30 * HOUR))
    studied("usr_young", ago(30 * HOUR))
    studied("usr_young", ago(10 * HOUR))

    expect(counts()).toEqual({
      accounts: 1,
      studied: 1,
      two_days_old: 0,
      came_back: 0,
    })
  })

  it("counts answers given before the account as study, not as coming back", () => {
    // A visitor's first words, saved to the account they made ten minutes later (#387).
    account("usr_visitor", ago(3 * DAY))
    studied("usr_visitor", ago(3 * DAY + 10 * 60 * 1000))

    expect(counts()).toMatchObject({
      studied: 1,
      two_days_old: 1,
      came_back: 0,
    })
  })

  it("leaves out an account that never confirmed its email and never studied", () => {
    account("usr_never", ago(5 * DAY), false)
    // Where account emails are off, no email is confirmed: studying shows the account got in.
    account("usr_local", ago(5 * DAY), false)
    studied("usr_local", ago(5 * DAY))

    expect(counts()).toMatchObject({ accounts: 1, studied: 1 })
  })

  it("looks back only as many days as asked", () => {
    account("usr_old", ago(40 * DAY))
    account("usr_new", ago(3 * DAY))

    expect(counts(30).accounts).toBe(1)
    expect(counts(60).accounts).toBe(2)
  })

  it("refuses anything but a whole number of days", () => {
    for (const days of [0, -1, 1.5, 366, Number.NaN]) {
      expect(() => newAccountsQuery(now, days)).toThrow(/Not a number of days/)
    }
  })

  it("selects counts only: no id, name or email", () => {
    account("usr_back", ago(5 * DAY))
    studied("usr_back", ago(5 * DAY))

    expect(Object.keys(counts()).sort()).toEqual([
      "accounts",
      "came_back",
      "studied",
      "two_days_old",
    ])
    expect(Object.values(counts()).every(Number.isInteger)).toBe(true)
  })
})

describe("newAccountsReport", () => {
  it("prints the counts as plain text", () => {
    expect(
      newAccountsReport({
        accounts: 12,
        studied: 9,
        two_days_old: 8,
        came_back: 3,
      })
    ).toEqual([
      "New accounts: 12",
      "Studied at least once: 9",
      "Came back the next day: 3 of 8 (38%)",
    ])
  })

  it("says so when no account is old enough yet", () => {
    expect(
      newAccountsReport({
        accounts: 2,
        studied: 2,
        two_days_old: 0,
        came_back: 0,
      })
    ).toContain("Came back the next day: not known yet")
  })
})
