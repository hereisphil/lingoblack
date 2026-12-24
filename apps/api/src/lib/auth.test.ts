/// <reference types="node" />
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { inspect } from "node:util"
import { apiErrorSchema } from "@workspace/schemas/api/error"
import { displayNameSchema } from "@workspace/schemas/auth/display-name"
import { sessionResponseSchema } from "@workspace/schemas/auth/session"
import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { eq } from "drizzle-orm"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { app } from "../app"
import {
  accounts,
  invites,
  mnemonics,
  reviews,
  sessions,
  studyQuarterHours,
  userProgress,
  users,
} from "../db/schema"
import { apiRoot } from "../db/test-database"
import {
  TEST_ORIGIN,
  addInvites,
  addPublishedCourse,
  addMnemonic,
  startTestApi,
  testInviteCode,
  type TestApi,
} from "../db/test-d1"
import { auth } from "./auth"
import { inviteCodeHash } from "./invites"
import { stubBreachedPasswords, stubBreachListOutage } from "./test-breach-list"

const learner = {
  name: "Ana",
  email: "ana@example.com",
  password: "Correct-horse-battery",
  acceptedTermsVersion: TERMS_VERSION,
  inviteCode: testInviteCode(),
}

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
  // Enough for the most sign-ups any one test makes.
  await addInvites(api.db, [1, 2, 3, 4, 5, 6].map(testInviteCode))
})

/** A JSON POST to Better Auth, sent the way the web app's browser sends it. */
function post(
  path: string,
  body: unknown,
  headers: Record<string, string> = {}
): Promise<Response> {
  return api.request(`/api/auth${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: TEST_ORIGIN,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

/** The `name=value` pairs of a response's cookies, ready to send back. */
function cookiesOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

/** `POST /change-password` as the profile page sends it (#244). */
function changePassword(
  body: {
    currentPassword: string
    newPassword: string
    revokeOtherSessions?: boolean
  },
  cookie: string
): Promise<Response> {
  return post("/change-password", body, { Cookie: cookie })
}

/** `POST /update-user` as the profile page sends it (#244). */
function updateUser(body: object, cookie: string): Promise<Response> {
  return post("/update-user", body, { Cookie: cookie })
}

/** The learner a cookie is signed in as, or `null`. */
async function sessionUser(cookie: string): Promise<{ name: string } | null> {
  const res = await api.request("/api/auth/get-session", {
    headers: { Cookie: cookie },
  })
  const body: { user: { name: string } } | null = await res.json()
  return body?.user ?? null
}

async function codeOf(res: Response): Promise<unknown> {
  const body: { code?: unknown } = await res.json()
  return body.code
}

describe("POST /api/auth/sign-up/email", () => {
  it("creates the learner and signs them in", async () => {
    const res = await post("/sign-up/email", learner)

    expect(res.status).toBe(200)
    expect(cookiesOf(res)).toContain("better-auth.session_token=")

    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({
      name: "Ana",
      email: "ana@example.com",
      emailVerified: false,
      uiLocale: "en",
    })
    expect(await api.db.select().from(sessions)).toHaveLength(1)

    // The session the web app reads, with the day the profile page shows.
    const session = await api.request("/api/auth/get-session", {
      headers: { Cookie: cookiesOf(res) },
    })
    const parsed = sessionResponseSchema.parse(await session.json())
    expect(Date.parse(parsed?.user.createdAt ?? "")).toBe(
      user?.createdAt.getTime()
    )
  })

  it("records which Terms of Service the learner accepted, and when", async () => {
    const before = Date.now()
    await post("/sign-up/email", learner)

    const [user] = await api.db.select().from(users)
    expect(user?.termsVersion).toBe(TERMS_VERSION)
    expect(user?.termsAcceptedAt?.getTime()).toBeGreaterThanOrEqual(before)
  })

  it.each([
    ["no answer", undefined],
    ["an unticked box", ""],
    ["an older version", "2026-01-01"],
  ])(
    "refuses a sign-up with %s for the Terms, and makes no account",
    async (_label, acceptedTermsVersion) => {
      const res = await post("/sign-up/email", {
        ...learner,
        acceptedTermsVersion,
      })

      expect(res.status).toBe(400)
      expect(await codeOf(res)).toBe("TERMS_NOT_ACCEPTED")
      expect(await api.db.select().from(users)).toEqual([])
    }
  )

  it("never lets a request set the accepted Terms itself", async () => {
    const res = await post("/sign-up/email", {
      ...learner,
      termsVersion: "2099-01-01",
      termsAcceptedAt: "2000-01-01T00:00:00.000Z",
    })

    expect(res.status).toBe(400)
    expect(await api.db.select().from(users)).toEqual([])
  })

  it("stores a hash, never the password", async () => {
    await post("/sign-up/email", learner)

    const [account] = await api.db.select().from(accounts)
    expect(account?.providerId).toBe("credential")
    expect(account?.password).toBeTruthy()
    expect(account?.password).not.toContain(learner.password)
  })

  it("ignores fields a learner may not set", async () => {
    await post("/sign-up/email", {
      ...learner,
      uiLocale: "xx",
      emailVerified: true,
    })

    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({ uiLocale: "en", emailVerified: false })
  })

  it("trims a name and cuts it at 64 characters", async () => {
    await post("/sign-up/email", { ...learner, name: `  ${"N".repeat(500)}` })

    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe("N".repeat(64))
  })

  it("refuses a blank name", async () => {
    const res = await post("/sign-up/email", { ...learner, name: "   " })

    expect(res.ok).toBe(false)
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it("drops hidden characters from a name before saving it", async () => {
    await post("/sign-up/email", {
      ...learner,
      name: "\u202EA\u200Bna\u2028López\u3164",
    })

    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe("Ana López")
  })

  it("refuses a name made only of hidden characters", async () => {
    const res = await post("/sign-up/email", {
      ...learner,
      name: "\u200B\u2800",
    })

    expect(res.ok).toBe(false)
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it.each(["LingoBlack", "Lingo Black", "Ling\u043EBlack", "Klopo"])(
    "refuses %s, which passes for the product's or Klopo's name",
    async (name) => {
      const res = await post("/sign-up/email", { ...learner, name })

      expect(res.status).toBe(400)
      expect(await codeOf(res)).toBe("NAME_RESERVED")
      expect(await api.db.select().from(users)).toHaveLength(0)
    }
  )

  it("refuses an email that is not one", async () => {
    const res = await post("/sign-up/email", { ...learner, email: "ana" })

    expect(res.status).toBe(400)
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  // Klopo's address: taken first, it would stop every course import (#184).
  it.each([
    "Authors@LingoBlack.INVALID",
    "ana@lingoblack.test",
    "ana@example",
    "ana@lingoblack.localhost",
  ])("refuses %s, a domain that never gets mail", async (email) => {
    const res = await post("/sign-up/email", { ...learner, email })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("EMAIL_RESERVED")
    expect(await api.db.select().from(users)).toHaveLength(0)
    expect(await api.db.select().from(accounts)).toHaveLength(0)
  })

  it("refuses an email over 254 characters, and keeps the invite unclaimed", async () => {
    // 64 + 1 + 186 + 4 = 255, each label within DNS's 63.
    const domain = `${"b".repeat(62)}.${"c".repeat(62)}.${"d".repeat(60)}`
    const email = `${"a".repeat(64)}@${domain}.com`
    expect(email).toHaveLength(255)

    const res = await post("/sign-up/email", { ...learner, email })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("EMAIL_TOO_LONG")
    expect(await api.db.select().from(users)).toHaveLength(0)
    const [invite] = await api.db.select().from(invites)
    expect(invite?.claimedAt).toBeNull()
  })

  it("keeps an https profile image", async () => {
    const image = "https://lh3.googleusercontent.com/a/ana"

    const res = await post("/sign-up/email", { ...learner, image })

    expect(res.status).toBe(200)
    const [user] = await api.db.select().from(users)
    expect(user?.image).toBe(image)
  })

  it.each([
    ["over 2,048 characters", `https://example.com/${"x".repeat(2_029)}`],
    ["not https", "http://example.com/ana.png"],
    ["a data URL", "data:image/png;base64,AAAA"],
  ])("refuses a profile image %s", async (_label, image) => {
    const res = await post("/sign-up/email", { ...learner, image })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("IMAGE_INVALID")
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it.each([
    ["shorter than 8 characters", "Sh-ort", "PASSWORD_TOO_SHORT"],
    ["over 128 characters", `A-${"x".repeat(127)}`, "PASSWORD_TOO_LONG"],
    ["with no capital letter", "correct-horse", "PASSWORD_TOO_WEAK"],
    ["with no lowercase letter", "CORRECT-HORSE", "PASSWORD_TOO_WEAK"],
    ["with no symbol", "CorrectHorse1", "PASSWORD_TOO_WEAK"],
  ])("refuses a password %s", async (_label, password, code) => {
    const res = await post("/sign-up/email", { ...learner, password })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe(code)
    expect(await api.db.select().from(users)).toHaveLength(0)
  })
})

describe("invite codes", () => {
  /** The invite row for a code, as `db:invites` reads it. */
  async function inviteFor(
    code: string
  ): Promise<typeof invites.$inferSelect | undefined> {
    const [row] = await api.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, await inviteCodeHash(code)))
    return row
  }

  async function expectRefusedWithNoAccount(res: Response): Promise<void> {
    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("INVITE_INVALID")
    expect(await api.db.select().from(users)).toHaveLength(0)
    expect(await api.db.select().from(accounts)).toHaveLength(0)
  }

  it("claims the code for the account it made", async () => {
    const res = await post("/sign-up/email", learner)

    expect(res.status).toBe(200)
    const [user] = await api.db.select().from(users)
    const invite = await inviteFor(learner.inviteCode)
    expect(invite?.claimedBy).toBe(user?.id)
    expect(invite?.claimedAt).toBeInstanceOf(Date)
    // Account emails are off here: nothing waits for a confirmation (#363).
    expect(invite?.tries).toBe(0)
    expect(user?.pendingInvite).toBeNull()
  })

  it("accepts a code typed in lowercase, with spaces and dashes", async () => {
    const typed = `${learner.inviteCode.slice(0, 13)}- ${learner.inviteCode.slice(13)}`

    const res = await post("/sign-up/email", {
      ...learner,
      inviteCode: typed.toLowerCase(),
    })

    expect(res.status).toBe(200)
  })

  it.each([
    ["no code", undefined],
    ["a blank code", ""],
    ["a code of the wrong shape", "not-a-code"],
    ["a code that was never made", testInviteCode(99)],
  ])("refuses %s, and makes no account and no hash", async (_label, code) => {
    await expectRefusedWithNoAccount(
      await post("/sign-up/email", { ...learner, inviteCode: code })
    )
  })

  it("refuses a code that was already used", async () => {
    await post("/sign-up/email", learner)

    const res = await post("/sign-up/email", {
      ...learner,
      email: "ben@example.com",
    })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("INVITE_INVALID")
    expect(await api.db.select().from(users)).toHaveLength(1)
  })

  it("refuses a revoked code", async () => {
    await api.db
      .update(invites)
      .set({ revokedAt: new Date() })
      .where(eq(invites.codeHash, await inviteCodeHash(learner.inviteCode)))

    await expectRefusedWithNoAccount(await post("/sign-up/email", learner))
  })

  it("makes exactly one account when two sign-ups race with one code", async () => {
    const results = await Promise.all(
      ["ana@example.com", "ben@example.com"].map((email) =>
        post("/sign-up/email", { ...learner, email })
      )
    )

    expect(results.map((res) => res.status).sort()).toEqual([200, 400])
    const refused = results.find((res) => res.status === 400)
    expect(refused && (await codeOf(refused))).toBe("INVITE_INVALID")
    expect(await api.db.select().from(users)).toHaveLength(1)
    expect(await api.db.select().from(accounts)).toHaveLength(1)
  })

  it("leaves the code unclaimed when the email is taken", async () => {
    await post("/sign-up/email", learner)
    const second = testInviteCode(2)

    const res = await post("/sign-up/email", { ...learner, inviteCode: second })

    expect(res.status).toBe(422)
    expect((await inviteFor(second))?.claimedAt).toBeNull()
  })

  it("leaves the code unclaimed when the password was found in a breach", async () => {
    stubBreachedPasswords(["Password-123"])

    const res = await post("/sign-up/email", {
      ...learner,
      password: "Password-123",
    })

    expect(await codeOf(res)).toBe("PASSWORD_COMPROMISED")
    expect((await inviteFor(learner.inviteCode))?.claimedAt).toBeNull()
  })

  it("leaves the code unclaimed when the name is refused", async () => {
    const res = await post("/sign-up/email", {
      ...learner,
      name: "\u200B\u2800",
    })

    expect(res.ok).toBe(false)
    expect((await inviteFor(learner.inviteCode))?.claimedAt).toBeNull()
  })

  it("gives the code back when the account can't be made after the claim", async () => {
    // Both pass the taken-email check, both claim, and one insert fails.
    const codes = [testInviteCode(1), testInviteCode(2)]
    const results = await Promise.all(
      codes.map((inviteCode) =>
        post("/sign-up/email", { ...learner, inviteCode })
      )
    )

    expect(results.map((res) => res.status).sort()).toEqual([200, 422])
    expect(await api.db.select().from(users)).toHaveLength(1)
    const claimed = await Promise.all(codes.map((code) => inviteFor(code)))
    expect(
      claimed.filter((invite) => (invite?.claimedAt ?? null) !== null)
    ).toHaveLength(1)
    expect(
      claimed.filter((invite) => (invite?.claimedBy ?? null) !== null)
    ).toHaveLength(1)
  })

  it("keeps the code used after its account is deleted", async () => {
    await post("/sign-up/email", learner)
    await api.db.delete(users)

    const invite = await inviteFor(learner.inviteCode)
    expect(invite?.claimedBy).toBeNull()
    expect(invite?.claimedAt).toBeInstanceOf(Date)
    await expectRefusedWithNoAccount(await post("/sign-up/email", learner))
  })
})

describe("POST /api/auth/sign-in/email", () => {
  beforeEach(async () => {
    await post("/sign-up/email", learner)
  })

  it("signs in with the right password, and the session names the learner", async () => {
    const signIn = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })
    expect(signIn.status).toBe(200)

    const session = await api.request("/api/auth/get-session", {
      headers: { Cookie: cookiesOf(signIn) },
    })
    const body: { user?: { email?: string } } | null = await session.json()
    expect(body?.user?.email).toBe(learner.email)
  })

  it("says the same thing for a wrong password and an unknown email", async () => {
    const wrongPassword = await post("/sign-in/email", {
      email: learner.email,
      password: "not the password",
    })
    const unknownEmail = await post("/sign-in/email", {
      email: "nobody@example.com",
      password: learner.password,
    })

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect(await codeOf(wrongPassword)).toBe("INVALID_EMAIL_OR_PASSWORD")
    expect(await codeOf(unknownEmail)).toBe("INVALID_EMAIL_OR_PASSWORD")
  })

  it("has no session without a cookie", async () => {
    const res = await api.request("/api/auth/get-session")

    expect(await res.json()).toBeNull()
  })
})

describe("passwords found in a breach", () => {
  const breached = "Password-123"

  it("refuses to sign up with one", async () => {
    stubBreachedPasswords([breached])

    const res = await post("/sign-up/email", { ...learner, password: breached })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("PASSWORD_COMPROMISED")
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it("refuses to change to one", async () => {
    const cookie = cookiesOf(await post("/sign-up/email", learner))
    stubBreachedPasswords([breached])

    const res = await changePassword(
      { currentPassword: learner.password, newPassword: breached },
      cookie
    )

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("PASSWORD_COMPROMISED")
  })

  it("still lets a learner sign in with one they already have", async () => {
    await post("/sign-up/email", learner)
    stubBreachedPasswords([learner.password])

    const res = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })

    expect(res.status).toBe(200)
  })

  it("creates no account while the breach list is down", async () => {
    stubBreachListOutage()

    const res = await post("/sign-up/email", learner)

    expect(res.status).toBe(500)
    expect(await api.db.select().from(users)).toHaveLength(0)
  })
})

describe("a signed-in learner changing their account", () => {
  let cookie: string

  beforeEach(async () => {
    cookie = cookiesOf(await post("/sign-up/email", learner))
  })

  it("can't change to a password that breaks the rules", async () => {
    const res = await changePassword(
      { currentPassword: learner.password, newPassword: "correct-horse" },
      cookie
    )

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("PASSWORD_TOO_WEAK")
  })

  it("can change to one that follows them, then signs in with it", async () => {
    const res = await changePassword(
      { currentPassword: learner.password, newPassword: "Another-horse" },
      cookie
    )
    expect(res.status).toBe(200)

    const old = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })
    const fresh = await post("/sign-in/email", {
      email: learner.email,
      password: "Another-horse",
    })
    expect(old.status).toBe(401)
    expect(fresh.status).toBe(200)
  })

  it("can't change it without the current password", async () => {
    const res = await changePassword(
      { currentPassword: "Not-my-password", newPassword: "Another-horse" },
      cookie
    )

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("INVALID_PASSWORD")
  })

  it("signs out every other device, even when the body says not to", async () => {
    const phone = cookiesOf(
      await post("/sign-in/email", {
        email: learner.email,
        password: learner.password,
      })
    )
    expect(await sessionUser(phone)).not.toBeNull()

    const res = await changePassword(
      {
        currentPassword: learner.password,
        newPassword: "Another-horse",
        revokeOtherSessions: false,
      },
      cookie
    )
    expect(res.status).toBe(200)

    expect(await sessionUser(phone)).toBeNull()
    // The device that changed it gets a new session and stays signed in.
    expect(await sessionUser(cookiesOf(res))).not.toBeNull()
  })

  it("can't change a password or a name while signed out", async () => {
    const password = await changePassword(
      { currentPassword: learner.password, newPassword: "Another-horse" },
      ""
    )
    const name = await updateUser({ name: "Lucía" }, "")

    expect(password.status).toBe(401)
    expect(name.status).toBe(401)
  })

  it("can rename themselves, and the session says the new name", async () => {
    const res = await updateUser({ name: "  Lucía  " }, cookie)
    expect(res.status).toBe(200)

    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe("Lucía")
    expect(await sessionUser(cookie)).toMatchObject({ name: "Lucía" })
  })

  it.each([
    ["blank", " \u200B ", "NAME_REQUIRED"],
    ["over 64 characters", "M".repeat(65), "NAME_TOO_LONG"],
    ["LingoBlack's", "LINGOBLACK", "NAME_RESERVED"],
    ["Klopo's", "Kl0po", "NAME_RESERVED"],
  ])("can't take a name sign-up refuses: %s", async (_, name, code) => {
    expect(displayNameSchema.safeParse(name).success).toBe(false)

    const res = await updateUser({ name }, cookie)

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe(code)
    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe(learner.name)
  })

  it("can take a name of exactly 64 characters", async () => {
    const res = await updateUser({ name: "M".repeat(64) }, cookie)

    expect(res.status).toBe(200)
    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe("M".repeat(64))
  })

  it.each([
    { name: "Lucía", image: "https://example.com/me.png" },
    { image: "javascript:alert(1)" },
    { email: "someone@example.com" },
    { uiLocale: "es-419" },
    { name: "Lucía", termsVersion: "0" },
    {},
  ])("can change nothing but the name: %o", async (body) => {
    const res = await updateUser(body, cookie)

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe("ONLY_NAME_CHANGES")
    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({
      name: learner.name,
      email: learner.email,
      image: null,
      uiLocale: "en",
    })
  })

  it("gets hidden characters dropped from a new name too", async () => {
    const res = await updateUser({ name: "\u202ELucía\u200B" }, cookie)
    expect(res.status).toBe(200)

    const [user] = await api.db.select().from(users)
    expect(user?.name).toBe("Lucía")
  })
})

describe("auth routes LingoBlack doesn't use", () => {
  /** The auth routes the web app calls (`apps/web/src/lib/auth.ts`, `queries.ts`). */
  const AUTH_PATHS_IN_USE = [
    "/sign-up/email",
    "/sign-in/email",
    "/sign-out",
    "/get-session",
    // The profile page (#244): a new name, and a new password.
    "/update-user",
    "/change-password",
    // "Sign out everywhere else" on the profile page (#186).
    "/revoke-other-sessions",
    // Passkeys (#107): sign in with one, and add, list and remove them in Settings.
    "/passkey/generate-authenticate-options",
    "/passkey/verify-authentication",
    "/passkey/generate-register-options",
    "/passkey/verify-registration",
    "/passkey/list-user-passkeys",
    "/passkey/delete-passkey",
    // Which buttons the sign-in page shows (#107).
    "/sign-in-methods",
  ]

  /** Every route Better Auth registers, with a stand-in for each parameter. */
  function registeredPaths(): string[] {
    return Object.values(auth(api.env).api)
      .map((endpoint) => (endpoint as { path?: unknown }).path)
      .filter((path): path is string => typeof path === "string")
      .map((path) => path.replace(/:[a-z]+/gi, "x"))
  }

  it("answer 404, whatever the method", async () => {
    const unused = registeredPaths().filter(
      (path) => !AUTH_PATHS_IN_USE.includes(path)
    )
    expect(unused).toContain("/verify-password")
    // Open for the profile page (#244), and nothing else of the account.
    expect(unused).not.toContain("/update-user")
    expect(unused).not.toContain("/change-password")
    expect(unused).toEqual(
      expect.arrayContaining(["/change-email", "/delete-user"])
    )

    for (const path of unused) {
      for (const method of ["GET", "POST"]) {
        const res = await api.request(`/api/auth${path}`, {
          method,
          headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
          body: method === "POST" ? "{}" : undefined,
        })
        expect(res.status, `${method} ${path}`).toBe(404)
      }
    }
  })

  it.each(["/verify-password/", "//verify-password", "/Verify-Password"])(
    "answer 404 written as %s too",
    async (path) => {
      const res = await post(path, { password: learner.password })

      expect(res.status).toBe(404)
    }
  )

  it("leave the routes the app calls answering", async () => {
    expect(registeredPaths()).toEqual(expect.arrayContaining(AUTH_PATHS_IN_USE))
    const res = await post("/sign-up/email", learner)

    expect(res.status).toBe(200)
  })
})

describe("POST /api/auth/sign-out", () => {
  it("deletes the session on the server, not just the cookie", async () => {
    const signUp = await post("/sign-up/email", learner)
    const cookie = cookiesOf(signUp)

    const res = await post("/sign-out", {}, { Cookie: cookie })
    expect(res.status).toBe(200)

    const [user] = await api.db
      .select()
      .from(users)
      .where(eq(users.email, learner.email))
    expect(user).toBeDefined()
    expect(await api.db.select().from(sessions)).toHaveLength(0)

    const session = await api.request("/api/auth/get-session", {
      headers: { Cookie: cookie },
    })
    expect(await session.json()).toBeNull()
  })
})

describe("the logs", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  /** Collects every console line, so a test can read what a request logged. */
  function captureLogs(): unknown[][] {
    const logged: unknown[][] = []
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        logged.push(args)
      })
    }
    return logged
  }

  /** As the console prints it. JSON would leave out an error's message and stack. */
  const printed = (logged: unknown[][]): string =>
    inspect(logged, {
      depth: null,
      maxStringLength: null,
      maxArrayLength: null,
    })

  /** Runs `work` while the database refuses every insert into `table`. */
  async function refusingInserts(
    table: string,
    work: () => Promise<void>
  ): Promise<void> {
    await api.env.DB.prepare(
      `CREATE TRIGGER refuse_insert BEFORE INSERT ON ${table}
       BEGIN SELECT RAISE(ABORT, 'refused by the test'); END`
    ).run()
    try {
      await work()
    } finally {
      await api.env.DB.prepare("DROP TRIGGER refuse_insert").run()
    }
  }

  it("never hold a password, a session token or a cookie", async () => {
    const logged = captureLogs()
    const weak = "weakpassword"
    const breached = "Breached-password-1"
    const wrong = "Wrong-password-1"
    stubBreachedPasswords([breached])

    const signUp = await post("/sign-up/email", learner)
    await post("/sign-up/email", { ...learner, password: weak })
    await post("/sign-up/email", { ...learner, password: breached })
    await post("/sign-in/email", { email: learner.email, password: wrong })
    const signIn = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })
    const cookie = cookiesOf(signIn)
    await api.request("/api/auth/get-session", {
      headers: { Cookie: cookie },
    })
    // A cross-origin write and a burst of tries both make Better Auth log.
    await post("/sign-out", {}, { Cookie: cookie, Origin: "https://x.example" })
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await post("/sign-in/email", { email: learner.email, password: wrong })
    }
    // The profile page (#244): a wrong current password, then a weak new one.
    await changePassword(
      { currentPassword: wrong, newPassword: "Another-horse" },
      cookie
    )
    await changePassword(
      { currentPassword: learner.password, newPassword: weak },
      cookie
    )
    await updateUser({ name: "LingoBlack" }, cookie)
    await post("/sign-out", {}, { Cookie: cookiesOf(signUp) })

    const text = printed(logged)
    const tokens = [cookiesOf(signUp), cookie]
      .flatMap((value) => value.split("; "))
      .map((pair) => decodeURIComponent(pair.split("=")[1] ?? ""))
      .map((value) => value.split(".")[0] ?? "")
    for (const secret of [learner.password, weak, breached, wrong, ...tokens]) {
      expect(secret.length).toBeGreaterThan(8)
      expect(text).not.toContain(secret)
    }
    expect(text).not.toContain("session_token")
    // Something was logged, so the check above looked at real output.
    expect(logged.length).toBeGreaterThan(0)
  })

  it("hold no value of a sign-up that failed to save", async () => {
    const logged = captureLogs()

    for (const table of ["users", "accounts", "sessions"]) {
      await refusingInserts(table, async () => {
        const res = await post("/sign-up/email", learner)

        expect(res.status).toBeGreaterThanOrEqual(400)
        const text = printed(logged)
        // Still enough to debug with: the statement and the reason.
        expect(text).toContain(`insert into "${table}"`)
        expect(text).toContain("SQLITE_CONSTRAINT")
        expect(text).not.toContain("params")
        expect(text).not.toContain(learner.email)
        // A password hash and a session token are both long random runs.
        expect(text).not.toMatch(/[0-9a-f]{32}:[0-9a-f]{64}/)
        expect(text).not.toMatch(/\b[A-Za-z0-9]{32}\b/)
      })
      await api.reset()
      await addInvites(api.db, [testInviteCode()])
      logged.length = 0
    }
  })

  it("hold no session token or address when a sign-in fails to save", async () => {
    const signUp = await post("/sign-up/email", learner)
    const token = decodeURIComponent(cookiesOf(signUp).split("=")[1] ?? "")
    const address = "203.0.113.7"
    const logged = captureLogs()

    await refusingInserts("rate_limits", async () => {
      await post(
        "/sign-in/email",
        { email: learner.email, password: learner.password },
        { "cf-connecting-ip": address }
      )
    })
    expect(printed(logged)).toContain('insert into "rate_limits"')

    // A session lookup is a read, so take its table away instead.
    await api.env.DB.prepare("ALTER TABLE sessions RENAME TO gone").run()
    try {
      const res = await api.request("/api/courses", {
        headers: { Cookie: cookiesOf(signUp) },
      })
      expect(res.status).toBe(500)
    } finally {
      await api.env.DB.prepare("ALTER TABLE gone RENAME TO sessions").run()
    }
    const text = printed(logged)
    expect(text).toContain("no such table: sessions")
    expect(token.length).toBeGreaterThan(32)
    expect(text).not.toContain(token.split(".")[0])
    expect(text).not.toContain(address)
    expect(text).not.toContain("params")
  })
})

describe("deleting a learner", () => {
  it("removes their sessions, accounts, progress, reviews and study quarter hours, and keeps their mnemonics", async () => {
    const signUp = await post("/sign-up/email", learner)
    const [user] = await api.db.select().from(users)
    if (user === undefined) throw new Error("sign-up made no learner")
    const [cardId] = await addPublishedCourse(api.db, "spanish", 1)
    if (cardId === undefined) throw new Error("no card")
    await addMnemonic(api.db, {
      id: "mn-1",
      cardId,
      upvotes: 0,
      authorId: user.id,
    })
    const review = await api.request("/api/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookiesOf(signUp),
      },
      body: JSON.stringify({
        reviews: [
          {
            reviewId: crypto.randomUUID(),
            cardId,
            outcome: "got_it",
            reviewedAt: new Date().toISOString(),
            durationMs: 2_000,
          },
        ],
      }),
    })
    expect(review.status).toBe(200)

    await api.db.delete(users).where(eq(users.id, user.id))

    expect(await api.db.select().from(sessions)).toHaveLength(0)
    expect(await api.db.select().from(accounts)).toHaveLength(0)
    expect(await api.db.select().from(userProgress)).toHaveLength(0)
    expect(await api.db.select().from(reviews)).toHaveLength(0)
    expect(await api.db.select().from(studyQuarterHours)).toHaveLength(0)
    const [kept] = await api.db.select().from(mnemonics)
    expect(kept?.authorId).toBeNull()
  })
})

describe("the API's environment", () => {
  it("answers INTERNAL_ERROR, and nothing else, when the secret is missing", async () => {
    const res = await app.request(
      "/api/auth/get-session",
      {},
      { ...api.env, BETTER_AUTH_SECRET: undefined }
    )

    expect(res.status).toBe(500)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INTERNAL_ERROR" },
    })
  })

  it("refuses the secret .dev.vars.example ships with, if it was never replaced", async () => {
    const example = readFileSync(join(apiRoot, ".dev.vars.example"), "utf8")
    const placeholder = /^BETTER_AUTH_SECRET=(.+)$/m.exec(example)?.[1]
    expect(placeholder?.length).toBeGreaterThanOrEqual(32)

    const res = await app.request(
      "/api/auth/get-session",
      {},
      { ...api.env, BETTER_AUTH_SECRET: placeholder }
    )

    expect(res.status).toBe(500)
  })
})
