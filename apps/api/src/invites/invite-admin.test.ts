import type { DatabaseSync } from "node:sqlite"
import { beforeEach, describe, expect, it } from "vitest"

import { migratedDatabase } from "../db/test-database"
import { generateInviteCode, inviteCodeHash } from "../lib/invites"
import {
  createInvitesStatement,
  inviteReport,
  invitesQuery,
  revokeInviteStatement,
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

describe("revokeInviteStatement", () => {
  it("revokes one code and keeps the first date when run again", () => {
    db.exec(createInvitesStatement([a, b]))
    db.exec(revokeInviteStatement(a, new Date(1_000)))
    db.exec(revokeInviteStatement(a, new Date(2_000)))

    expect(rows(a)).toMatchObject([{ revoked_at: 1_000 }])
    expect(rows(b)).toMatchObject([{ revoked_at: null }])
  })
})
