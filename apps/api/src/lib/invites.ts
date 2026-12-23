import {
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  isInviteCodeShape,
  normalizeInviteCode,
} from "@workspace/schemas/auth/invite"
import {
  and,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import type { Database } from "../db/client"
import { accounts, enrollments, invites, sessions, users } from "../db/schema"

/**
 * Beta invite codes (#191). The database keeps only a code's SHA-256 hash: a
 * code is 130 random bits, so a plain hash can't be guessed back. README, "Invite codes".
 */

/** A new random code, as `db:create-invites` prints it. */
export function generateInviteCode(): string {
  // 256 is a multiple of 32, so `byte % 32` picks every letter equally often.
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_CODE_LENGTH))
  return Array.from(bytes, (byte) => INVITE_CODE_ALPHABET[byte % 32]).join("")
}

/** The hex SHA-256 of a code as typed, after `normalizeInviteCode`. */
export async function inviteCodeHash(code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizeInviteCode(code))
  )
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

/** The hash of a sign-up body's `inviteCode`, or `null` when it has none of the right shape. */
export async function bodyInviteHash(body: unknown): Promise<string | null> {
  const code =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).inviteCode
      : undefined
  if (typeof code !== "string" || !isInviteCodeShape(code)) return null
  return inviteCodeHash(code)
}

/**
 * Sign-ups one code may start before an account made with it is confirmed, so
 * a code can't send emails to many strangers (#363).
 */
export const INVITE_TRIES = 3

const open = (hash: string): SQL | undefined =>
  and(
    eq(invites.codeHash, hash),
    isNull(invites.claimedAt),
    isNull(invites.revokedAt),
    lt(invites.tries, INVITE_TRIES)
  )

/** True when the code can still make an account. Read-only: the claim comes later. */
export async function isInviteOpen(
  db: Database,
  hash: string
): Promise<boolean> {
  const [row] = await db
    .select({ hash: invites.codeHash })
    .from(invites)
    .where(open(hash))
  return row !== undefined
}

/**
 * Marks the code used, in one statement, so of two sign-ups racing with it
 * exactly one wins. Returns false for the other, and for a used or revoked code.
 */
export async function claimInvite(
  db: Database,
  hash: string,
  now: Date
): Promise<boolean> {
  const result = await db
    .update(invites)
    .set({ claimedAt: now })
    .where(open(hash))
    .run()
  return result.meta.changes === 1
}

/** Names the account a claimed code made, once its `users` row exists. */
export async function recordInviteAccount(
  db: Database,
  hash: string,
  userId: string
): Promise<void> {
  await db.batch([
    db
      .update(invites)
      .set({ claimedBy: userId })
      .where(and(eq(invites.codeHash, hash), isNull(invites.claimedBy))),
    db.delete(users).where(rivalsOf(db, userId)),
  ])
}

/**
 * Gives a claimed code back when the sign-up that claimed it made no account.
 * Only that claim: the same `claimed_at`, and no account named yet.
 */
export async function releaseInvite(
  db: Database,
  hash: string,
  claimedAt: Date
): Promise<void> {
  await db
    .update(invites)
    .set({ claimedAt: null })
    .where(
      and(
        eq(invites.codeHash, hash),
        eq(invites.claimedAt, claimedAt),
        isNull(invites.claimedBy)
      )
    )
}

/**
 * The only accounts these functions may delete: waiting for its email to be
 * confirmed, finished being made, and never signed in to or studied with.
 */
function neverConfirmed(db: Database): SQL | undefined {
  const one = { one: sql`1` }
  return and(
    isNotNull(users.pendingInvite),
    eq(users.emailVerified, false),
    // Half made: another sign-up is still adding its password.
    exists(db.select(one).from(accounts).where(eq(accounts.userId, users.id))),
    notExists(
      db.select(one).from(sessions).where(eq(sessions.userId, users.id))
    ),
    notExists(
      db.select(one).from(enrollments).where(eq(enrollments.userId, users.id))
    )
  )
}

/** The account waits on a code that `userId` holds. */
const waitsOnCodeOf = (db: Database, userId: string): SQL =>
  inArray(
    users.pendingInvite,
    db
      .select({ hash: invites.codeHash })
      .from(invites)
      .where(eq(invites.claimedBy, userId))
  )

/** The unconfirmed accounts that lost their code to `userId`. */
const rivalsOf = (db: Database, userId: string): SQL | undefined =>
  and(neverConfirmed(db), ne(users.id, userId), waitsOnCodeOf(db, userId))

/**
 * Counts one try and deletes the account an earlier one made, in one batch: a D1
 * transaction. False, changing nothing, for a dead code. README, "Invite codes".
 */
export async function spendInviteTry(
  db: Database,
  hash: string,
  email: string
): Promise<boolean> {
  const stillOpen = exists(
    db.select({ hash: invites.codeHash }).from(invites).where(open(hash))
  )
  const deadCodes = db
    .select({ hash: invites.codeHash })
    .from(invites)
    .where(or(isNotNull(invites.claimedAt), isNotNull(invites.revokedAt)))
  const [, spent] = await db.batch([
    db.delete(users).where(
      and(
        neverConfirmed(db),
        stillOpen,
        or(
          eq(users.pendingInvite, hash),
          // Its own code can't confirm it any more, so it only holds the address.
          and(
            eq(users.email, email.toLowerCase()),
            inArray(users.pendingInvite, deadCodes)
          )
        )
      )
    ),
    db
      .update(invites)
      .set({ tries: sql`${invites.tries} + 1` })
      .where(open(hash)),
  ])
  return spent.meta.changes === 1
}

/** Gives a try back when its sign-up was refused, so no email went out. */
export async function returnInviteTry(
  db: Database,
  hash: string
): Promise<void> {
  await db
    .update(invites)
    .set({ tries: sql`${invites.tries} - 1` })
    .where(and(eq(invites.codeHash, hash), gt(invites.tries, 0)))
}

/**
 * Uses up the code an account waited on, as its email is confirmed. False when it
 * must not be: deleted since, or its code was revoked or went to another account.
 */
export async function confirmInvite(
  db: Database,
  userId: string,
  now: Date
): Promise<boolean> {
  const pending = db
    .select({ hash: users.pendingInvite })
    .from(users)
    .where(eq(users.id, userId))
  await db.batch([
    db
      .update(invites)
      .set({ claimedAt: now, claimedBy: userId })
      .where(
        and(
          inArray(invites.codeHash, pending),
          isNull(invites.claimedAt),
          isNull(invites.revokedAt)
        )
      ),
    db.delete(users).where(rivalsOf(db, userId)),
    db
      .update(users)
      .set({ pendingInvite: null })
      .where(and(eq(users.id, userId), waitsOnCodeOf(db, userId))),
  ])
  const [account] = await pending
  return account !== undefined && account.hash === null
}
