import { DatabaseSync } from "node:sqlite"
import { describe, expect, it } from "vitest"

import { endedSince } from "./ended-since"
import { orderExport } from "./order-export"

const schema = `PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE \`users\` (\`id\` text PRIMARY KEY, \`name\` text);
CREATE TABLE \`accounts\` (\`id\` text PRIMARY KEY, \`user_id\` text NOT NULL, \`password\` text,
  FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE cascade);
CREATE TABLE \`passkeys\` (\`id\` text PRIMARY KEY, \`user_id\` text NOT NULL,
  FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE cascade);
CREATE TABLE \`invites\` (\`code_hash\` text PRIMARY KEY, \`claimed_by\` text, \`claimed_at\` integer,
  \`revoked_at\` integer, \`tries\` integer NOT NULL,
  FOREIGN KEY (\`claimed_by\`) REFERENCES \`users\`(\`id\`) ON DELETE set null);
`

const user = (id: string, name = "'Ana'"): string =>
  `INSERT INTO "users" ("id","name") VALUES('${id}',${name});\n`
const account = (id: string, userId: string, password: string): string =>
  `INSERT INTO "accounts" ("id","user_id","password") VALUES('${id}','${userId}',${password});\n`
const passkey = (id: string, userId: string): string =>
  `INSERT INTO "passkeys" ("id","user_id") VALUES('${id}','${userId}');\n`
const invite = (hash: string, state: string): string =>
  `INSERT INTO "invites" ("code_hash","claimed_by","claimed_at","revoked_at","tries") VALUES('${hash}',${state});\n`

/** The backup: two learners, one passkey each, one used invite and two open. */
const before =
  schema +
  user("u-1", "replace('Ana, (a)\\nB','\\n',char(10))") +
  user("u-2", "'it''s, Ben)'") +
  account("a-1", "u-1", "'hash-old'") +
  account("a-2", "u-2", "'hash-ben'") +
  account("a-3", "u-1", "NULL") +
  passkey("p-1", "u-1") +
  passkey("p-2", "u-1") +
  passkey("p-3", "u-2") +
  invite("i-1", "'u-1',100,NULL,0") +
  invite("i-2", "NULL,NULL,NULL,0") +
  invite("i-3", "NULL,NULL,NULL,1") +
  invite("i-4", "NULL,NULL,NULL,0")

/** Later: a new password, less ways in, one learner gone, one new. */
const after =
  schema +
  user("u-1") +
  user("u-9") +
  account("a-1", "u-1", "'hash-new'") +
  account("a-9", "u-9", "'hash-nine'") +
  passkey("p-1", "u-1") +
  invite("i-1", "'u-1',100,NULL,0") +
  invite("i-2", "NULL,NULL,200,0") +
  invite("i-3", "'u-9',300,NULL,1") +
  invite("i-4", "NULL,NULL,NULL,3") +
  invite("i-9", "NULL,NULL,NULL,0")

function restored(): DatabaseSync {
  const db = new DatabaseSync(":memory:")
  db.exec("PRAGMA foreign_keys = ON")
  db.exec(orderExport(before).replace("PRAGMA defer_foreign_keys=TRUE;", ""))
  return db
}

describe("endedSince", () => {
  it("writes nothing when nothing was ended", () => {
    expect(endedSince(before, before)).toEqual([])
  })

  it("lists each thing once, and a deleted learner's rows not at all", () => {
    expect(endedSince(before, after)).toEqual([
      `DELETE FROM "users" WHERE "id" = 'u-2';`,
      `UPDATE "accounts" SET "password" = 'hash-new' WHERE "id" = 'a-1';`,
      `DELETE FROM "accounts" WHERE "id" = 'a-3';`,
      `DELETE FROM "passkeys" WHERE "id" = 'p-2';`,
      `UPDATE "invites" SET "claimed_by" = NULL, "claimed_at" = NULL, "revoked_at" = 200, "tries" = 0 WHERE "code_hash" = 'i-2';`,
      `UPDATE "invites" SET "claimed_by" = NULL, "claimed_at" = 300, "revoked_at" = NULL, "tries" = 1 WHERE "code_hash" = 'i-3';`,
      `UPDATE "invites" SET "claimed_by" = NULL, "claimed_at" = NULL, "revoked_at" = NULL, "tries" = 3 WHERE "code_hash" = 'i-4';`,
    ])
  })

  it("leaves a restored database with the access the later one had", () => {
    const db = restored()
    db.exec(endedSince(before, after).join("\n"))
    const all = (sql: string): unknown[] => db.prepare(sql).all()

    expect(all("SELECT id FROM users")).toEqual([{ id: "u-1" }])
    expect(all("SELECT id, password FROM accounts")).toEqual([
      { id: "a-1", password: "hash-new" },
    ])
    expect(all("SELECT id FROM passkeys")).toEqual([{ id: "p-1" }])
    expect(
      all(
        "SELECT code_hash FROM invites WHERE claimed_at IS NULL AND revoked_at IS NULL AND tries = 0"
      )
    ).toEqual([])
  })

  it("refuses an export without a column it reads", () => {
    const old = before.replaceAll('"password"', '"secret"')
    expect(() => endedSince(old, after)).toThrow("No password column")
  })
})
