import type { DatabaseSync } from "node:sqlite"
import { beforeEach, describe, expect, it } from "vitest"

import { migratedDatabase } from "../db/test-database"
import { generateInviteCode, inviteCodeHash } from "../lib/invites"
import {
  createInvitesStatement,
  inviteBatchesQuery,
  inviteBatchReport,
  inviteReport,
  invitesQuery,
  revokeInviteStatement,
  type InviteBatchRow,
  type InviteRow,
} from "./invite-admin"

/** The SQL `db:create-invites` and `db:invites` send, on the real migrations. */

let db: DatabaseSync
const rows = (hash?: string): InviteRow[] =>
  db.prepare(invitesQuery(hash)).all() as InviteRow[]

const a = "a".repeat(64)
const b = "b".repeat(64)
const c = "c".repeat(64)
const d = "d".repeat(64)
const e = "e".repeat(64)

beforeEach(() => {
  db = migratedDatabase()
  db.exec(
    "INSERT INTO users (id, name, email) VALUES ('usr_ana', 'Ana', 'ana@lingoblack.test')"
  )
})

describe("generateInviteCode", () => {
  it("makes a different code each time, with a hash the statement accepts", async () => {
    const codes = Array.from({ length: 50 }, generateInviteCode)

    expect(new Set(codes).size).toBe(50)
    const hashes = await Promise.all(codes.map(inviteCodeHash))
    db.exec(createInvitesStatement(hashes))
    expect(inviteReport(rows()).open).toBe(50)
  })
})

describe("createInvitesStatement", () => {
  it("saves every hash, or none when one is already there", () => {
    db.exec(createInvitesStatement([a]))

    expect(() => db.exec(createInvitesStatement([b, a]))).toThrow(/UNIQUE/)
    expect(rows().map((row) => row.code_hash)).toEqual([a])
  })

  it("refuses anything but a hex SHA-256", () => {
    expect(() => createInvitesStatement(["x'); DROP TABLE users; --"])).toThrow(
      /Not a SHA-256/
    )
  })

  it("saves the batch with every code, and none when no batch is given", () => {
    db.exec(createInvitesStatement([a, b], "meetup-2027-02"))
    db.exec(createInvitesStatement([c]))

    expect(rows().map((row) => row.batch)).toEqual([
      "meetup-2027-02",
      "meetup-2027-02",
      null,
    ])
  })

  it.each([
    "",
    "Meetup",
    "-meetup",
    "spanish 101",
    "x'); DROP TABLE users; --",
    "a".repeat(41),
  ])("refuses the batch label %j", (label) => {
    expect(() => createInvitesStatement([a], label)).toThrow(
      /Not a batch label/
    )
  })
})

describe("inviteReport", () => {
  it("counts open, claimed, tried and revoked codes, and says who claimed which", () => {
    db.exec(createInvitesStatement([a, b, c, d, e]))
    db.exec(`UPDATE invites SET tries = 2 WHERE code_hash = '${d}'`)
    db.exec(`UPDATE invites SET tries = 3 WHERE code_hash = '${e}'`)
    db.exec(
      `UPDATE invites SET claimed_by = 'usr_ana', claimed_at = ${String(Date.UTC(2026, 10, 21))} WHERE code_hash = '${a}'`
    )
    db.exec(revokeInviteStatement(b, new Date(Date.UTC(2026, 10, 22))))

    expect(inviteReport(rows())).toEqual({
      open: 2,
      claimed: 1,
      revoked: 1,
      outOfTries: 1,
      lines: [
        "aaaaaaaa  claimed 2026-11-21 by ana@lingoblack.test",
        "bbbbbbbb  revoked 2026-11-22",
        "dddddddd  2 of 3 tries, no email confirmed yet",
        "eeeeeeee  3 of 3 tries, no email confirmed yet",
      ],
    })
  })

  it("names a deleted account as deleted", () => {
    db.exec(createInvitesStatement([a]))
    db.exec(
      `UPDATE invites SET claimed_by = 'usr_ana', claimed_at = 1 WHERE code_hash = '${a}'`
    )
    db.exec("DELETE FROM users")

    expect(inviteReport(rows()).lines).toEqual([
      "aaaaaaaa  claimed 1970-01-01 by an account since deleted",
    ])
  })
})

describe("inviteReport, with batches", () => {
  it("names the batch of a claimed, revoked or tried code", () => {
    db.exec(createInvitesStatement([a, b, c], "class-pack"))
    db.exec(
      `UPDATE invites SET claimed_by = 'usr_ana', claimed_at = 1 WHERE code_hash = '${a}'`
    )
    db.exec(revokeInviteStatement(b, new Date(1)))
    db.exec(`UPDATE invites SET tries = 1 WHERE code_hash = '${c}'`)

    expect(inviteReport(rows()).lines).toEqual([
      "aaaaaaaa  claimed 1970-01-01 by ana@lingoblack.test, batch class-pack",
      "bbbbbbbb  revoked 1970-01-01, batch class-pack",
      "cccccccc  1 of 3 tries, no email confirmed yet, batch class-pack",
    ])
  })
})

describe("inviteBatchesQuery", () => {
  const DAY = 24 * 60 * 60 * 1000
  const now = new Date(Date.UTC(2027, 1, 20))
  const daysAgo = (days: number): number => now.getTime() - days * DAY
  const batches = (): InviteBatchRow[] =>
    db.prepare(inviteBatchesQuery(now)).all() as InviteBatchRow[]

  /** Makes a learner who claimed `hash` `claimedDaysAgo` days ago and studied on `studyDays`, counted from the claim. */
  function signUp(
    id: string,
    hash: string,
    claimedDaysAgo: number,
    studyDays: readonly number[]
  ): void {
    const claimedAt = daysAgo(claimedDaysAgo)
    db.exec(
      `INSERT INTO users (id, name, email) VALUES ('${id}', '${id}', '${id}@lingoblack.test')`
    )
    db.exec(
      `UPDATE invites SET claimed_by = '${id}', claimed_at = ${String(claimedAt)} WHERE code_hash = '${hash}'`
    )
    for (const studyDay of studyDays) {
      const quarterHour = Math.floor((claimedAt + studyDay * DAY) / 900_000)
      db.exec(
        `INSERT INTO study_quarter_hours (user_id, quarter_hour) VALUES ('${id}', ${String(quarterHour)})`
      )
    }
  }

  it("counts sign-ups, first sessions and day 7 retention per batch", () => {
    const f = "f".repeat(64)
    db.exec(createInvitesStatement([a, b, c, d], "meetup-2027-02"))
    db.exec(createInvitesStatement([e], "class-pack"))
    db.exec(createInvitesStatement([f]))
    // Stayed: studied on the day of sign-up and again on day 8.
    signUp("usr_stayed", a, 10, [0, 8])
    // Old enough, and studied only in the first week.
    signUp("usr_left", b, 10, [0, 3])
    // Signed up, never studied.
    signUp("usr_idle", c, 9, [])
    // Too new for day 7 retention to count.
    signUp("usr_new", e, 2, [0, 1])

    expect(batches()).toEqual([
      {
        batch: "class-pack",
        codes: 1,
        sign_ups: 1,
        studied: 1,
        week_old: 0,
        stayed: 0,
      },
      {
        batch: "meetup-2027-02",
        codes: 4,
        sign_ups: 3,
        studied: 2,
        week_old: 3,
        stayed: 1,
      },
      {
        batch: null,
        codes: 1,
        sign_ups: 0,
        studied: 0,
        week_old: 0,
        stayed: 0,
      },
    ])
    expect(inviteBatchReport(batches())).toEqual([
      "class-pack  1 code(s), 1 sign-up(s), 1 first session(s), day 7 retention not known yet",
      "meetup-2027-02  4 code(s), 3 sign-up(s), 2 first session(s), day 7 retention 1 of 3 (33%)",
      "(no batch)  1 code(s), 0 sign-up(s), 0 first session(s), day 7 retention not known yet",
    ])
  })

  it("still counts the sign-up of an account since deleted", () => {
    db.exec(createInvitesStatement([a], "meetup-2027-02"))
    signUp("usr_gone", a, 10, [0, 8])
    db.exec("DELETE FROM users WHERE id = 'usr_gone'")

    expect(batches()).toEqual([
      {
        batch: "meetup-2027-02",
        codes: 1,
        sign_ups: 1,
        studied: 0,
        week_old: 1,
        stayed: 0,
      },
    ])
  })

  it("prints a label a hand-run statement stored as plain text", () => {
    db.exec(createInvitesStatement([a]))
    db.prepare("UPDATE invites SET batch = ?").run("x\u001b[31m\ny")

    expect(inviteBatchReport(batches())[0]).toMatch(/^x\?\[31m\?y {2}1 code/)
  })
})

describe("revokeInviteStatement", () => {
  it("revokes one code and keeps the first date when run again", () => {
    db.exec(createInvitesStatement([a, b]))
    db.exec(revokeInviteStatement(a, new Date(1_000)))
    db.exec(revokeInviteStatement(a, new Date(2_000)))

    expect(rows(a)).toMatchObject([{ revoked_at: 1_000 }])
    expect(rows(b)).toMatchObject([{ revoked_at: null }])
  })
})
