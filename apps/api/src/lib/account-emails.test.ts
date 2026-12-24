import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { createEmailVerificationToken } from "better-auth/api"
import { eq } from "drizzle-orm"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import {
  accounts,
  invites,
  passkeys,
  requestCounts,
  sessions,
  users,
  verifications,
} from "../db/schema"
import {
  TEST_ORIGIN,
  addInvites,
  startTestApi,
  testInviteCode,
  type SentEmail,
  type TestApi,
} from "../db/test-d1"
import { auth } from "./auth"
import { inviteCodeHash } from "./invites"
import { stubBreachedPasswords } from "./test-breach-list"

// Account emails, on as in staging (#175). Production turns them on with Workers Paid.

const learner = {
  name: "Ana",
  email: "ana@example.com",
  password: "Correct-horse-battery",
  acceptedTermsVersion: TERMS_VERSION,
  inviteCode: testInviteCode(1),
}

// The starter author, as `course-import.ts` adds it: no password, an address that gets no mail.
const KLOPO = {
  id: "usr_klopo",
  name: "Klopo",
  email: "authors@lingoblack.invalid",
}

let api: TestApi
let emailsOn: Env

beforeAll(async () => {
  api = await startTestApi()
  emailsOn = { ...api.env, ACCOUNT_EMAILS: "on" }
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
  await addInvites(api.db, [1, 2, 3, 4].map(testInviteCode))
})

/** A JSON POST to Better Auth with account emails on, from `address`. */
function post(
  path: string,
  body: unknown,
  { cookie, address }: { cookie?: string; address?: string } = {}
): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Origin: TEST_ORIGIN,
  }
  if (cookie !== undefined) headers.Cookie = cookie
  if (address !== undefined) headers["cf-connecting-ip"] = address
  return api.request(
    `/api/auth${path}`,
    { method: "POST", headers, body: JSON.stringify(body) },
    null,
    emailsOn
  )
}

/** A GET with account emails on, as a mail app's link opens it. */
function open(url: string, cookie?: string): Promise<Response> {
  const { pathname, search } = new URL(url, TEST_ORIGIN)
  return api.request(
    `${pathname}${search}`,
    {
      redirect: "manual",
      headers: cookie === undefined ? {} : { Cookie: cookie },
    },
    null,
    emailsOn
  )
}

function cookiesOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

async function codeOf(res: Response): Promise<unknown> {
  const body: { code?: unknown } = await res.json()
  return body.code
}

/** The emails sent so far, once every one has gone out. */
async function sent(): Promise<SentEmail[]> {
  await api.settle()
  return api.emails
}

/** The link an email's button opens, from its text version. */
function linkIn(email: SentEmail | undefined): string {
  const match = /: (https?:\/\/\S+)/.exec(email?.text ?? "")
  if (match?.[1] === undefined) throw new Error("no link in the email")
  return match[1]
}

const CHOOSE_PASSWORD = "Finish setting up your LingoBlack account"

/** The same POST where account emails are off, as in production today. */
function postOff(path: string, body: unknown): Promise<Response> {
  return api.request(
    `/api/auth${path}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
      body: JSON.stringify(body),
    },
    null
  )
}

function signIn(password: string, email = learner.email): Promise<Response> {
  return post("/sign-in/email", { email, password })
}

/** The learner a cookie is signed in as, or `null`. */
async function sessionEmail(cookie: string): Promise<string | null> {
  const res = await open("/api/auth/get-session", cookie)
  const body = (await res.json()) as { user?: { email?: string } } | null
  return body?.user?.email ?? null
}

/** Opens an emailed link that sets a password, and sets it. */
async function choosePassword(
  email: SentEmail | undefined,
  newPassword: string
): Promise<{ page: URL; res: Response }> {
  const opened = await open(linkIn(email))
  const page = new URL(opened.headers.get("Location") ?? "", TEST_ORIGIN)
  const res = await post("/reset-password", {
    token: page.searchParams.get("token"),
    newPassword,
  })
  return { page, res }
}

/** Signs `learner` up and confirms their email through the link it got. */
async function confirmedLearner(): Promise<void> {
  await post("/sign-up/email", learner)
  const [verify] = await sent()
  await open(linkIn(verify))
  await api.settle()
  api.emails.length = 0
}

describe("sign-up with account emails on", () => {
  it("opens no session, and mails a link that confirms without signing in", async () => {
    const res = await post("/sign-up/email", {
      ...learner,
      callbackURL: "/email-confirmed?redirect=%2Fdashboard",
    })

    expect(res.status).toBe(200)
    expect(cookiesOf(res)).not.toContain("session_token")
    expect(await api.db.select().from(sessions)).toEqual([])

    const [verify, ...others] = await sent()
    expect(others).toEqual([])
    expect(verify?.to).toBe(learner.email)
    expect(verify?.from).toEqual({
      email: "no-reply@lingoblack.com",
      name: "LingoBlack",
    })
    expect(verify?.subject).toBe("Confirm your email for LingoBlack")

    const link = linkIn(verify)
    expect(link).toMatch(
      /^http:\/\/localhost:5173\/api\/auth\/verify-email\?token=/
    )
    const confirmed = await open(link)

    expect(confirmed.status).toBe(302)
    expect(confirmed.headers.get("Location")).toBe(
      "/email-confirmed?redirect=%2Fdashboard"
    )
    expect(cookiesOf(confirmed)).not.toContain("session_token")
    expect(await api.db.select().from(sessions)).toEqual([])
    const [user] = await api.db.select().from(users)
    expect(user?.emailVerified).toBe(true)
    expect((await signIn(learner.password)).status).toBe(200)
  })

  it("sends one welcome email, after the email is confirmed", async () => {
    await post("/sign-up/email", learner)
    const [verify] = await sent()

    await open(linkIn(verify))
    await open(linkIn(verify))

    const welcomes = (await sent()).filter(
      (email) => email.subject === "Welcome to LingoBlack!"
    )
    expect(welcomes).toHaveLength(1)
    expect(linkIn(welcomes[0])).toBe("http://localhost:5173/dashboard")
  })

  it("answers a registered email the same way as a new one", async () => {
    await confirmedLearner()

    const known = await post("/sign-up/email", {
      ...learner,
      name: "Someone else",
      password: "Another-good-pass",
      inviteCode: testInviteCode(2),
    })
    const fresh = await post("/sign-up/email", {
      ...learner,
      email: "new@example.com",
      inviteCode: testInviteCode(3),
    })

    expect(known.status).toBe(fresh.status)
    expect(await known.text()).toBe(await fresh.text())
    expect(cookiesOf(known)).toBe(cookiesOf(fresh))
    expect([...known.headers.keys()]).toEqual([...fresh.headers.keys()])
    expect(await api.db.select().from(users)).toHaveLength(2)
  })

  // The password is hashed either way, and emails go out after the answer. Taken
  // in turns, and the fastest of five compared: load only ever adds time.
  it(
    "takes about as long for a registered email as for a new one",
    { timeout: 30_000 },
    async () => {
      await addInvites(api.db, [5, 6, 7, 8, 9, 10, 11].map(testInviteCode))
      await confirmedLearner()
      const timed = async (body: object, address: string): Promise<number> => {
        const start = performance.now()
        await post("/sign-up/email", { ...learner, ...body }, { address })
        return performance.now() - start
      }
      const known: number[] = []
      const fresh: number[] = []
      for (const n of [2, 3, 4, 5, 6]) {
        known.push(
          await timed(
            { inviteCode: testInviteCode(n) },
            `198.51.100.${String(n)}`
          )
        )
        fresh.push(
          await timed(
            {
              email: `new${String(n)}@example.com`,
              inviteCode: testInviteCode(n + 5),
            },
            `198.51.101.${String(n)}`
          )
        )
      }

      const [faster, slower] = [Math.min(...known), Math.min(...fresh)].sort(
        (a, b) => a - b
      )
      // Skipping the hash would make one several times faster. 2x leaves
      // room for a busy CI machine.
      expect(slower ?? 0).toBeLessThan((faster ?? 0) * 2)
    }
  )

  it("tells the real owner someone tried, with a way to reset", async () => {
    await confirmedLearner()

    await post("/sign-up/email", { ...learner, inviteCode: testInviteCode(2) })

    const [notice, ...others] = await sent()
    expect(others).toEqual([])
    expect(notice?.to).toBe(learner.email)
    expect(notice?.subject).toBe("Someone tried to sign up with your email")
    expect(linkIn(notice)).toBe("http://localhost:5173/forgot-password")
  })

  it("sends the welcome email from Phil, and the other three from no-reply", async () => {
    await post("/sign-up/email", learner)
    await open(linkIn((await sent())[0]))
    await post("/sign-up/email", { ...learner, inviteCode: testInviteCode(2) })
    await post("/request-password-reset", { email: learner.email })

    const senders = Object.fromEntries(
      (await sent()).map((email) => [email.subject, email.from])
    )
    const noReply = { email: "no-reply@lingoblack.com", name: "LingoBlack" }
    expect(senders).toEqual({
      "Welcome to LingoBlack!": {
        email: "phil@lingoblack.com",
        name: "Phil at LingoBlack",
      },
      "Confirm your email for LingoBlack": noReply,
      "Reset your LingoBlack password": noReply,
      "Someone tried to sign up with your email": noReply,
    })
  })

  it("sends all four with a reply address and a footer on this site", async () => {
    await post("/sign-up/email", learner)
    await open(linkIn((await sent())[0]))
    await post("/sign-up/email", { ...learner, inviteCode: testInviteCode(2) })
    await post("/request-password-reset", { email: learner.email })

    const emails = await sent()
    expect(emails.map((email) => email.subject).sort()).toEqual([
      "Confirm your email for LingoBlack",
      "Reset your LingoBlack password",
      "Someone tried to sign up with your email",
      "Welcome to LingoBlack!",
    ])
    for (const email of emails) {
      expect(email.replyTo, email.subject).toBe("phil@lingoblack.com")
      expect(email.text).toContain("LingoBlack: http://localhost:5173/\n")
      expect(email.html).toContain('href="http://localhost:5173/privacy"')
      expect(email.html).toContain('href="http://localhost:5173/terms"')
    }
  })

  it("keeps a sign-in out until the email is confirmed, and sends a link that sets the password", async () => {
    await post("/sign-up/email", learner)
    await sent()
    api.emails.length = 0

    const res = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })

    expect(res.status).toBe(403)
    expect(await codeOf(res)).toBe("EMAIL_NOT_VERIFIED")
    expect(cookiesOf(res)).not.toContain("session_token")
    const [again, ...others] = await sent()
    expect(others).toEqual([])
    expect(again?.subject).toBe(CHOOSE_PASSWORD)
  })

  it("answers a resend the same for a known and an unknown email", async () => {
    await post("/sign-up/email", learner)
    await sent()
    api.emails.length = 0

    const known = await post("/send-verification-email", {
      email: learner.email,
    })
    const unknown = await post("/send-verification-email", {
      email: "nobody@example.com",
    })

    expect(known.status).toBe(200)
    expect(await known.text()).toBe(await unknown.text())
    const emails = await sent()
    expect(emails.map((email) => email.to)).toEqual([learner.email])
  })
})

describe("the invite code, until an email is confirmed", () => {
  const CODE = testInviteCode(1)
  const KNOWN = "known@example.com"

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

  /** Signs `email` up with a code, each time from another address. */
  let calls = 0
  function signUpAs(
    email: string,
    body: Record<string, unknown> = {}
  ): Promise<Response> {
    calls += 1
    return post(
      "/sign-up/email",
      { ...learner, email, ...body },
      {
        address: `198.51.100.${String(calls % 250)}`,
      }
    )
  }

  /** The newest confirmation link sent to `email`. */
  async function linkFor(email: string): Promise<string> {
    const links = (await sent()).filter(
      ({ to, subject }) => to === email && subject.startsWith("Confirm")
    )
    return linkIn(links.at(-1))
  }

  const emailsOf = async (): Promise<string[]> =>
    (await api.db.select().from(users)).map(({ email }) => email).sort()

  const errorOf = (res: Response): string | null =>
    new URL(res.headers.get("Location") ?? "", TEST_ORIGIN).searchParams.get(
      "error"
    )

  /** A confirmed account, added without the slow password hash. */
  async function registerKnown(): Promise<void> {
    await api.db.insert(users).values({
      id: "usr_known",
      name: "Known",
      email: KNOWN,
      emailVerified: true,
    })
    await api.db.insert(accounts).values({
      id: "acc_known",
      userId: "usr_known",
      accountId: "usr_known",
      providerId: "credential",
      password: "not-a-hash",
    })
  }

  /** What anyone outside can see of an answer. */
  async function seen(res: Response): Promise<unknown> {
    return {
      status: res.status,
      body: await res.text(),
      cookies: cookiesOf(res),
      headers: [...res.headers].filter(([name]) => name !== "date"),
    }
  }

  it("signs up again with another address, and the first link stops working", async () => {
    await signUpAs("typo@example.com", { callbackURL: "/email-confirmed" })
    const oldLink = await linkFor("typo@example.com")

    expect((await signUpAs("ana@example.com")).status).toBe(200)
    expect(await emailsOf()).toEqual(["ana@example.com"])
    expect((await inviteFor(CODE))?.claimedAt).toBeNull()

    const old = await open(oldLink)
    expect(errorOf(old)).toBe("USER_NOT_FOUND")
    expect(cookiesOf(old)).not.toContain("session_token")

    const confirmed = await open(await linkFor("ana@example.com"))
    expect(cookiesOf(confirmed)).not.toContain("session_token")
    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({ emailVerified: true, pendingInvite: null })
    const invite = await inviteFor(CODE)
    expect(invite?.claimedBy).toBe(user?.id)
    expect(invite?.claimedAt).toBeInstanceOf(Date)

    const third = await signUpAs("third@example.com")
    expect(await codeOf(third)).toBe("INVITE_INVALID")
    expect(await emailsOf()).toEqual(["ana@example.com"])
  })

  it("signs up again with the same address, and keeps the newest password", async () => {
    await signUpAs(learner.email)
    const oldLink = await linkFor(learner.email)
    await signUpAs(learner.email, { password: "Another-good-pass" })

    expect(errorOf(await open(oldLink))).toBe("INVALID_TOKEN")
    await open(await linkFor(learner.email))
    const res = await post("/sign-in/email", {
      email: learner.email,
      password: "Another-good-pass",
    })
    expect(res.status).toBe(200)
  })

  it.each([1, 2, 3])(
    "can't tell a registered address from a new one on try %i",
    async (tryNumber) => {
      await registerKnown()
      const outcome = async (code: string, email: string): Promise<unknown> => {
        await api.db
          .update(invites)
          .set({ tries: tryNumber - 1 })
          .where(eq(invites.codeHash, await inviteCodeHash(code)))
        const answer = await seen(await signUpAs(email, { inviteCode: code }))
        const { tries, claimedAt, claimedBy } = (await inviteFor(code)) ?? {}
        const next = await signUpAs(`next-${code.slice(-1)}@example.com`, {
          inviteCode: code,
        })
        return { answer, tries, claimedAt, claimedBy, next: await seen(next) }
      }

      const known = await outcome(testInviteCode(2), KNOWN)
      const fresh = await outcome(testInviteCode(3), "fresh@example.com")

      expect(known).toEqual(fresh)
      expect(known).toMatchObject({
        answer: { status: 200, body: '{"status":true}' },
        tries: tryNumber,
        claimedAt: null,
        next: { status: tryNumber < 3 ? 200 : 400 },
      })
    }
  )

  it.each([
    ["a new", "fresh@example.com"],
    ["a registered", KNOWN],
  ])(
    "stops the first link when the second address is %s one",
    async (_label, second) => {
      await registerKnown()
      await signUpAs("mine@example.com")
      const link = await linkFor("mine@example.com")

      await signUpAs(second)

      expect(errorOf(await open(link))).toBe("USER_NOT_FOUND")
      expect(await emailsOf()).not.toContain("mine@example.com")
      expect(await emailsOf()).toContain(KNOWN)
    }
  )

  it.each([
    ["a weak password", { password: "alllowercase-123" }],
    ["a breached password", { password: "Breached-Password-1" }],
    ["a short password", { password: "Sh-ort" }],
    ["an image no page could use", { image: "http://example.com/a.png" }],
    ["a blank name", { name: " " }],
    ["old Terms", { acceptedTermsVersion: "2020-01-01" }],
  ])("costs no try and tells nothing with %s", async (_label, body) => {
    stubBreachedPasswords(["Breached-Password-1"])
    await registerKnown()

    const known = await seen(await signUpAs(KNOWN, body))
    const afterKnown = (await inviteFor(CODE))?.tries
    const fresh = await seen(await signUpAs("fresh@example.com", body))

    expect(known).toEqual(fresh)
    expect(known).toMatchObject({ status: 400 })
    expect(afterKnown).toBe(0)
    expect((await inviteFor(CODE))?.tries).toBe(0)
  })

  // Better Auth refuses this one before our `hooks.after` can give the try back.
  it("costs a new and a registered address the same for a body of the wrong shape", async () => {
    await registerKnown()
    const body = { password: 12_345_678 }

    const known = await seen(await signUpAs(KNOWN, body))
    const afterKnown = (await inviteFor(CODE))?.tries
    const fresh = await seen(await signUpAs("fresh@example.com", body))

    expect(known).toEqual(fresh)
    expect((await inviteFor(CODE))?.tries).toBe((afterKnown ?? 0) * 2)
  })

  it("stops at three tries, and the third account can still confirm", async () => {
    for (const n of [1, 2, 3]) await signUpAs(`try${String(n)}@example.com`)

    const fourth = await signUpAs("try4@example.com")

    expect(fourth.status).toBe(400)
    expect(await codeOf(fourth)).toBe("INVITE_INVALID")
    expect((await sent()).map(({ to }) => to)).toEqual([
      "try1@example.com",
      "try2@example.com",
      "try3@example.com",
    ])
    expect(await emailsOf()).toEqual(["try3@example.com"])
    await open(await linkFor("try3@example.com"))
    const [user] = await api.db.select().from(users)
    expect(user?.emailVerified).toBe(true)
  })

  it("never spends more than three tries, however many arrive at once", async () => {
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => signUpAs(`at-once${String(n)}@example.com`))
    )

    expect(results.map((res) => res.status).sort()).toEqual([
      200, 200, 200, 400, 400,
    ])
    expect(await sent()).toHaveLength(3)
  })

  it("makes one confirmed account when two sign-ups race on one code", async () => {
    const racers = ["ana@example.com", "ben@example.com"] as const
    await Promise.all(racers.map((email) => signUpAs(email)))
    const links = [await linkFor(racers[0]), await linkFor(racers[1])]

    await Promise.all(links.map((link) => open(link)))
    await Promise.all(links.map((link) => open(link)))

    const rows = await api.db.select().from(users)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.emailVerified).toBe(true)
    expect((await inviteFor(CODE))?.claimedBy).toBe(rows[0]?.id)
  })

  it("answers two sign-ups at once for one address as it does a registered one", async () => {
    await registerKnown()
    const twice = async (email: string, code: string): Promise<unknown> => {
      const results = await Promise.all(
        [1, 2].map(() => signUpAs(email, { inviteCode: code }))
      )
      return {
        answers: await Promise.all(results.map(seen)),
        tries: (await inviteFor(code))?.tries,
      }
    }

    const fresh = await twice("fresh@example.com", testInviteCode(2))

    expect(fresh).toEqual(await twice(KNOWN, testInviteCode(3)))
    expect(fresh).toMatchObject({
      answers: [{ status: 200 }, { status: 200 }],
      tries: 2,
    })
  })

  it("keeps the account whose link opens while the code is tried again", async () => {
    for (const n of [1, 2]) {
      const code = testInviteCode(n)
      const first = `first${String(n)}@example.com`
      await signUpAs(first, { inviteCode: code })
      const link = await linkFor(first)

      await Promise.all([
        open(link),
        signUpAs(`second${String(n)}@example.com`, { inviteCode: code }),
      ])

      // Whichever came first, at most one is confirmed, and it holds the code.
      const { claimedAt, claimedBy } = (await inviteFor(code)) ?? {}
      const confirmed = (await api.db.select().from(users)).filter(
        (user) => user.emailVerified && user.email.includes(String(n))
      )
      expect(confirmed.map(({ id }) => id)).toEqual(
        claimedAt === null ? [] : [claimedBy]
      )
    }
  })

  it("keeps a revoked code revoked, and its waiting account unconfirmed", async () => {
    await signUpAs(learner.email, { callbackURL: "/email-confirmed" })
    const link = await linkFor(learner.email)
    await api.db
      .update(invites)
      .set({ revokedAt: new Date() })
      .where(eq(invites.codeHash, await inviteCodeHash(CODE)))

    const opened = await open(link)

    expect(opened.status).toBe(302)
    expect(new URL(opened.headers.get("Location") ?? "").pathname).toBe(
      "/email-confirmed"
    )
    expect(errorOf(opened)).toBe("INVALID_TOKEN")
    expect(cookiesOf(opened)).not.toContain("session_token")
    const [user] = await api.db.select().from(users)
    expect(user?.emailVerified).toBe(false)
    expect(await codeOf(await signUpAs("ben@example.com"))).toBe(
      "INVITE_INVALID"
    )
    const invite = await inviteFor(CODE)
    expect(invite?.revokedAt).not.toBeNull()
    expect(invite?.claimedAt).toBeNull()

    // The address isn't stuck: a code that works makes it a new account.
    await signUpAs(learner.email, { inviteCode: testInviteCode(2) })
    await open(await linkFor(learner.email))
    const [again] = await api.db.select().from(users)
    expect(again?.emailVerified).toBe(true)
  })

  it("never deletes an account someone signed in to while emails were off", async () => {
    await signUpAs(learner.email)
    const off = await api.request(
      "/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: learner.email,
          password: learner.password,
        }),
      },
      null
    )
    expect(off.status).toBe(200)

    await signUpAs("ben@example.com")

    expect(await emailsOf()).toContain(learner.email)
  })

  it("confirms an account whose code was used up at sign-up, by a link that sets its password", async () => {
    // As every sign-up before #363 left it.
    await signUpAs(learner.email)
    const plain = await linkFor(learner.email)
    const [user] = await api.db.select().from(users)
    await api.db.update(users).set({ pendingInvite: null })
    await api.db
      .update(invites)
      .set({ claimedAt: new Date(1_000), claimedBy: user?.id, tries: 0 })
      .where(eq(invites.codeHash, await inviteCodeHash(CODE)))

    expect(await codeOf(await signUpAs("ben@example.com"))).toBe(
      "INVITE_INVALID"
    )
    expect(errorOf(await open(plain))).toBe("INVALID_TOKEN")
    await signIn(learner.password)
    const link = (await sent()).find(
      ({ subject }) => subject === CHOOSE_PASSWORD
    )
    const { res } = await choosePassword(link, "Brand-new-password")

    expect(res.status).toBe(200)
    const [confirmed] = await api.db.select().from(users)
    expect(confirmed?.emailVerified).toBe(true)
    expect((await inviteFor(CODE))?.claimedAt).toEqual(new Date(1_000))
  })

  it("never sends out which invite an account waits on", async () => {
    await signUpAs(learner.email)
    await open(await linkFor(learner.email))
    const signedIn = await signIn(learner.password)
    const session = await open("/api/auth/get-session", cookiesOf(signedIn))

    const body = await session.text()
    expect(body).toContain(learner.email)
    expect(body).not.toContain("pendingInvite")
  })
})

describe("an unconfirmed account that already existed", () => {
  const STRANGERS = "Strangers-own-pass"
  const OWNERS = "Owners-chosen-pass"

  /** A second sign-up for `learner.email`, with another invite and password. */
  function signUpAgain(body: Record<string, unknown> = {}): Promise<Response> {
    return post(
      "/sign-up/email",
      { ...learner, password: "Typed-at-sign-up", ...body },
      { address: "198.51.100.77" }
    )
  }

  const newest = async (): Promise<SentEmail | undefined> =>
    (await sent()).at(-1)

  const verified = async (): Promise<boolean | undefined> =>
    (await api.db.select().from(users))[0]?.emailVerified

  it("lets whoever opens the newest link choose the password, and refuses the first one", async () => {
    await post("/sign-up/email", { ...learner, password: STRANGERS })
    const first = linkIn((await sent())[0])
    const callbackURL = "/email-confirmed?redirect=%2Fstudy%2Ffrench-starter"

    await signUpAgain({ inviteCode: testInviteCode(2), callbackURL })

    const link = await newest()
    expect(link?.subject).toBe(CHOOSE_PASSWORD)
    expect(await api.db.select().from(users)).toHaveLength(1)
    // The first link stops working, so the first password is never confirmed.
    const stale = await open(first)
    expect(stale.headers.get("Location")).toContain("error=INVALID_TOKEN")
    expect(await verified()).toBe(false)

    const { page, res } = await choosePassword(link, OWNERS)

    expect(page.pathname).toBe("/reset-password")
    expect(page.searchParams.get("redirect")).toBe("/study/french-starter")
    expect(res.status).toBe(200)
    expect(await verified()).toBe(true)
    expect((await signIn(STRANGERS)).status).toBe(401)
    expect((await signIn("Typed-at-sign-up")).status).toBe(401)
    expect((await signIn(OWNERS)).status).toBe(200)
    const subjects = (await sent()).map(({ subject }) => subject)
    expect(subjects.filter((subject) => subject.startsWith("Welcome"))).toEqual(
      ["Welcome to LingoBlack!"]
    )
  })

  it("does the same when the stranger signs up after the owner", async () => {
    await post("/sign-up/email", { ...learner, password: OWNERS })
    const first = linkIn((await sent())[0])

    await signUpAgain({ inviteCode: testInviteCode(2), password: STRANGERS })

    expect((await open(first)).headers.get("Location")).toContain(
      "error=INVALID_TOKEN"
    )
    const { res } = await choosePassword(await newest(), "Chosen-in-the-inbox")
    expect(res.status).toBe(200)
    expect((await signIn(STRANGERS)).status).toBe(401)
    expect((await signIn("Chosen-in-the-inbox")).status).toBe(200)
  })

  it("answers a waiting address the same way as a new one", async () => {
    await post("/sign-up/email", learner)

    const waiting = await signUpAgain({ inviteCode: testInviteCode(2) })
    const fresh = await signUpAgain({
      email: "new@example.com",
      inviteCode: testInviteCode(3),
    })

    expect(waiting.status).toBe(fresh.status)
    expect(await waiting.text()).toBe(await fresh.text())
    expect(cookiesOf(waiting)).toBe(cookiesOf(fresh))
    expect([...waiting.headers.keys()]).toEqual([...fresh.headers.keys()])
  })

  it("sends a link that sets the password when asked for a new link", async () => {
    await post("/sign-up/email", learner)
    await sent()
    api.emails.length = 0

    await post("/send-verification-email", {
      email: learner.email,
      callbackURL: "/email-confirmed",
    })

    const [link, ...others] = await sent()
    expect(others).toEqual([])
    expect(link?.subject).toBe(CHOOSE_PASSWORD)
    const { res } = await choosePassword(link, OWNERS)
    expect(res.status).toBe(200)
    expect(await verified()).toBe(true)
  })

  it("confirms by a password reset too, and uses the invite up", async () => {
    await post("/sign-up/email", { ...learner, password: STRANGERS })
    await sent()
    api.emails.length = 0
    await post("/request-password-reset", { email: learner.email })

    const { res } = await choosePassword((await sent())[0], OWNERS)

    expect(res.status).toBe(200)
    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({ emailVerified: true, pendingInvite: null })
    const [invite] = await api.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
    expect(invite?.claimedBy).toBe(user?.id)
    expect((await signIn(STRANGERS)).status).toBe(401)
  })

  it("leaves it unconfirmed when its invite was revoked", async () => {
    await post("/sign-up/email", learner)
    await api.db.update(invites).set({ revokedAt: new Date() })
    await signIn(learner.password)

    const { res } = await choosePassword(await newest(), OWNERS)

    expect(res.status).toBe(200)
    expect(await verified()).toBe(false)
    expect(await codeOf(await signIn(OWNERS))).toBe("EMAIL_NOT_VERIFIED")
  })

  it("never makes a link for Klopo, the starter author", async () => {
    await api.db.insert(users).values(KLOPO)

    const res = await post("/send-verification-email", { email: KLOPO.email })

    expect(res.status).toBe(200)
    expect(await sent()).toEqual([])
    expect(await api.db.select().from(verifications)).toEqual([])
  })

  describe("made while account emails were off", () => {
    /** Signs up as production does today, and adds a passkey. */
    async function madeWhileOff(): Promise<string> {
      const signedUp = await postOff("/sign-up/email", {
        ...learner,
        password: STRANGERS,
      })
      expect(signedUp.status).toBe(200)
      const [user] = await api.db.select().from(users)
      expect(user).toMatchObject({ emailVerified: false, pendingInvite: null })
      await api.db.insert(passkeys).values({
        id: "the-first-persons-passkey",
        userId: user?.id ?? "",
        publicKey: "public-key",
        credentialID: "credential",
        counter: 0,
        deviceType: "singleDevice",
        backedUp: false,
        createdAt: new Date(),
      })
      return cookiesOf(signedUp)
    }

    it("keeps its session, and asks its next sign-in to set a password by email", async () => {
      const cookie = await madeWhileOff()

      const res = await signIn(STRANGERS)

      expect(res.status).toBe(403)
      expect(await codeOf(res)).toBe("EMAIL_NOT_VERIFIED")
      expect(await sessionEmail(cookie)).toBe(learner.email)
      const [link, ...others] = await sent()
      expect(others).toEqual([])
      expect(link?.subject).toBe(CHOOSE_PASSWORD)
    })

    it("ends the first password, session and passkey once the owner signs up and confirms", async () => {
      const cookie = await madeWhileOff()

      const res = await signUpAgain({ inviteCode: testInviteCode(2) })
      expect(await res.json()).toEqual({ status: true })
      const chosen = await choosePassword(await newest(), OWNERS)

      expect(chosen.res.status).toBe(200)
      expect(await verified()).toBe(true)
      expect(await sessionEmail(cookie)).toBeNull()
      expect(await api.db.select().from(passkeys)).toEqual([])
      expect((await signIn(STRANGERS)).status).toBe(401)
      expect((await signIn(OWNERS)).status).toBe(200)
      expect(await api.db.select().from(users)).toHaveLength(1)
    })

    it("is never confirmed by a plain confirmation link", async () => {
      await madeWhileOff()
      const [user] = await api.db.select().from(users)
      const token = await createEmailVerificationToken(
        emailsOn.BETTER_AUTH_SECRET,
        learner.email,
        undefined,
        3600,
        { userId: user?.id }
      )

      const opened = await open(
        `/api/auth/verify-email?token=${token}&callbackURL=%2Femail-confirmed`
      )

      expect(opened.headers.get("Location")).toContain("error=INVALID_TOKEN")
      expect(await verified()).toBe(false)
    })

    it("confirms by a password reset, which ends the session and the passkey", async () => {
      const cookie = await madeWhileOff()
      await post("/request-password-reset", { email: learner.email })

      const { res } = await choosePassword((await sent())[0], OWNERS)

      expect(res.status).toBe(200)
      expect(await verified()).toBe(true)
      expect(await sessionEmail(cookie)).toBeNull()
      expect(await api.db.select().from(passkeys)).toEqual([])
    })
  })
})

describe("a confirmation link opened in a signed-in browser", () => {
  it("confirms its own account and leaves the browser signed in as it was", async () => {
    await confirmedLearner()
    const ana = cookiesOf(await signIn(learner.password))
    await post("/sign-up/email", {
      ...learner,
      email: "ben@example.com",
      inviteCode: testInviteCode(2),
    })
    const link = linkIn(
      (await sent()).find(({ to }) => to === "ben@example.com")
    )

    const opened = await open(link, ana)

    expect(opened.status).toBe(302)
    expect(opened.headers.getSetCookie()).toEqual([])
    expect(await sessionEmail(ana)).toBe(learner.email)
    const [ben] = await api.db
      .select()
      .from(users)
      .where(eq(users.email, "ben@example.com"))
    expect(ben?.emailVerified).toBe(true)
    const benSessions = await api.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, ben?.id ?? ""))
    expect(benSessions).toEqual([])
  })
})

describe("a malformed landing address", () => {
  const BROKEN = "/x\ud800"

  /** A confirmed, a waiting and an unknown address: all three must look alike. */
  async function threeAddresses(): Promise<string[]> {
    await confirmedLearner()
    await post("/sign-up/email", {
      ...learner,
      email: "waiting@example.com",
      inviteCode: testInviteCode(2),
    })
    await sent()
    api.emails.length = 0
    return [learner.email, "waiting@example.com", "nobody@example.com"]
  }

  async function answer(res: Response): Promise<unknown> {
    return { status: res.status, body: await res.text() }
  }

  it.each([
    ["a reset request", "/request-password-reset", "redirectTo"],
    ["a request for a new link", "/send-verification-email", "callbackURL"],
  ])(
    "gets one answer from %s, whoever the address is",
    async (_label, path, field) => {
      const addresses = await threeAddresses()
      const rows = await api.db.select().from(verifications)

      const answers = []
      for (const [n, email] of addresses.entries()) {
        const res = await post(
          path,
          { email, [field]: BROKEN },
          { address: `203.0.113.${String(n + 1)}` }
        )
        answers.push(await answer(res))
      }

      expect(answers[0]).toMatchObject({ status: 403 })
      expect(answers[1]).toEqual(answers[0])
      expect(answers[2]).toEqual(answers[0])
      expect(await sent()).toEqual([])
      expect(await api.db.select().from(verifications)).toEqual(rows)
    }
  )

  it("gets one answer from sign-up, and makes no account", async () => {
    await confirmedLearner()
    const body = { ...learner, callbackURL: BROKEN }

    const known = await post("/sign-up/email", {
      ...body,
      inviteCode: testInviteCode(2),
    })
    const fresh = await post("/sign-up/email", {
      ...body,
      email: "new@example.com",
      inviteCode: testInviteCode(3),
    })

    expect(known.status).toBe(403)
    expect(await answer(known)).toEqual(await answer(fresh))
    expect(await api.db.select().from(users)).toHaveLength(1)
    expect(await sent()).toEqual([])
  })
})

describe("password reset", () => {
  /** Asks for a reset as the forgot-password page does. */
  function requestReset(email: string, address?: string): Promise<Response> {
    return post(
      "/request-password-reset",
      { email, redirectTo: "/reset-password" },
      { address }
    )
  }

  it("answers the same whether or not the email has an account", async () => {
    await confirmedLearner()

    const known = await requestReset(learner.email)
    const unknown = await requestReset("nobody@example.com")

    expect(known.status).toBe(200)
    expect(unknown.status).toBe(200)
    expect(await known.text()).toBe(await unknown.text())
    expect((await sent()).map((email) => email.to)).toEqual([learner.email])
  })

  it("lets the learner choose a new password through the emailed link", async () => {
    await confirmedLearner()
    const signedIn = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })
    expect(signedIn.status).toBe(200)
    const [ana] = await api.db.select().from(users)
    await api.db.insert(passkeys).values({
      id: "someone-elses-passkey",
      userId: ana?.id ?? "",
      publicKey: "public-key",
      credentialID: "credential",
      counter: 0,
      deviceType: "singleDevice",
      backedUp: false,
      createdAt: new Date(),
    })

    await requestReset(learner.email)
    const [reset] = await sent()
    expect(reset?.subject).toBe("Reset your LingoBlack password")

    // The emailed link checks the token, then opens the web app's page with it.
    const opened = await open(linkIn(reset))
    expect(opened.status).toBe(302)
    const page = new URL(opened.headers.get("Location") ?? "", TEST_ORIGIN)
    expect(page.pathname).toBe("/reset-password")
    const token = page.searchParams.get("token")

    const res = await post("/reset-password", {
      token,
      newPassword: "Brand-new-password",
    })
    expect(res.status).toBe(200)

    // Every device is signed out, no passkey is left, and only the new password works.
    expect(await api.db.select().from(passkeys)).toHaveLength(0)
    const stillIn = await api.request(
      "/api/auth/get-session",
      { headers: { Cookie: cookiesOf(signedIn) } },
      null,
      emailsOn
    )
    expect(await stillIn.json()).toBeNull()
    const old = await post("/sign-in/email", {
      email: learner.email,
      password: learner.password,
    })
    expect(old.status).toBe(401)
    const fresh = await post("/sign-in/email", {
      email: learner.email,
      password: "Brand-new-password",
    })
    expect(fresh.status).toBe(200)
  })

  it.each([
    [
      "one that misses sign-up's rules",
      "alllowercase-123",
      "PASSWORD_TOO_WEAK",
    ],
    ["one found in a breach", "Breached-Password-1", "PASSWORD_COMPROMISED"],
  ])("refuses %s as the new password", async (_label, newPassword, code) => {
    stubBreachedPasswords(["Breached-Password-1"])
    await confirmedLearner()
    await requestReset(learner.email)
    const page = new URL(
      (await open(linkIn((await sent())[0]))).headers.get("Location") ?? "",
      TEST_ORIGIN
    )

    const res = await post("/reset-password", {
      token: page.searchParams.get("token"),
      newPassword,
    })

    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe(code)
  })

  it("never makes a reset token for Klopo, the starter author", async () => {
    await api.db.insert(users).values(KLOPO)

    const res = await requestReset(KLOPO.email)
    const other = await requestReset("nobody@example.com")

    expect(await res.text()).toBe(await other.text())
    expect(await sent()).toEqual([])
    expect(await api.db.select().from(verifications)).toEqual([])
  })

  it("limits reset requests from one address to 3 a minute", async () => {
    for (const _try of [1, 2, 3]) {
      expect(
        (await requestReset("nobody@example.com", "203.0.113.7")).status
      ).toBe(200)
    }
    const res = await requestReset("nobody@example.com", "203.0.113.7")

    expect(res.status).toBe(429)
  })

  it("opens the reset page from every emailed link, whatever the request asked for", async () => {
    await confirmedLearner()

    await post("/request-password-reset", { email: learner.email })
    await post("/request-password-reset", {
      email: learner.email,
      redirectTo: "/dashboard",
    })

    const links = (await sent()).map(linkIn)
    expect(links).toHaveLength(2)
    for (const link of links) {
      const opened = await open(link)
      const page = new URL(opened.headers.get("Location") ?? "", TEST_ORIGIN)
      expect(opened.status).toBe(302)
      expect(page.pathname).toBe("/reset-password")
      expect(page.searchParams.get("token")).toMatch(/\w{24,}/)
      expect(page.searchParams.has("error")).toBe(false)
    }
  })

  /** The token a reset email's link carries to the reset page. */
  async function tokenIn(email: SentEmail | undefined): Promise<string | null> {
    const opened = await open(linkIn(email))
    return new URL(
      opened.headers.get("Location") ?? "",
      TEST_ORIGIN
    ).searchParams.get("token")
  }

  it("ends every other reset link once one is used", async () => {
    await confirmedLearner()
    await requestReset(learner.email, "203.0.113.1")
    await requestReset(learner.email, "203.0.113.2")
    const [first, second] = await sent()
    const later = await tokenIn(second)

    const used = await post("/reset-password", {
      token: await tokenIn(first),
      newPassword: "Brand-new-password",
    })
    const stale = await post("/reset-password", {
      token: later,
      newPassword: "Someone-elses-pass",
    })

    expect(used.status).toBe(200)
    expect(stale.status).toBe(400)
    expect(await codeOf(stale)).toBe("INVALID_TOKEN")
    expect((await signIn("Brand-new-password")).status).toBe(200)
    expect(await api.db.select().from(verifications)).toEqual([])
  })

  it("ends every reset link when the password is changed while signed in", async () => {
    await confirmedLearner()
    const cookie = cookiesOf(await signIn(learner.password))
    await requestReset(learner.email)
    const token = await tokenIn((await sent())[0])

    const changed = await post(
      "/change-password",
      { currentPassword: learner.password, newPassword: "Brand-new-password" },
      { cookie }
    )
    const stale = await post("/reset-password", {
      token,
      newPassword: "Someone-elses-pass",
    })

    expect(changed.status).toBe(200)
    expect(stale.status).toBe(400)
    expect(await codeOf(stale)).toBe("INVALID_TOKEN")
    expect((await signIn("Brand-new-password")).status).toBe(200)
  })

  it("mails one inbox at most 5 resets an hour, whoever asks", async () => {
    await confirmedLearner()

    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const res = await requestReset(learner.email, `203.0.113.${String(n)}`)
      expect(res.status).toBe(200)
    }

    expect(await sent()).toHaveLength(5)
  })

  it("counts each kind of email apart, so resets never use up a confirmation", async () => {
    await post("/sign-up/email", learner)
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await requestReset(learner.email, `203.0.113.${String(n)}`)
    }
    await sent()
    api.emails.length = 0

    await post("/send-verification-email", { email: learner.email })

    expect((await sent()).map(({ subject }) => subject)).toEqual([
      CHOOSE_PASSWORD,
    ])
  })

  // Each request for a new link takes half a second, by Better Auth's design.
  it(
    "still sends the welcome email once the inbox's counts are used",
    {
      timeout: 20_000,
    },
    async () => {
      await post("/sign-up/email", learner)
      const [verify] = await sent()
      for (const n of [1, 2, 3, 4, 5]) {
        await requestReset(learner.email, `203.0.113.${String(n)}`)
        await post(
          "/send-verification-email",
          { email: learner.email },
          { address: `203.0.113.${String(n + 100)}` }
        )
      }
      expect(await sent()).toHaveLength(10)

      await open(linkIn(verify))

      const subjects = (await sent()).map((email) => email.subject)
      expect(subjects).toContain("Welcome to LingoBlack!")
    }
  )
})

describe("the count for the whole site", () => {
  const SITE = "lingoblack|account-email|site"
  const SITE_OTHER = "lingoblack|account-email|site-other"

  it(
    "stops resets for many inboxes at 60 a day, and still sends a confirmation",
    { timeout: 30_000 },
    async () => {
      const errors = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined)
      const inboxes = Array.from({ length: 13 }, (_, n) => ({
        id: `usr_${String(n)}`,
        name: "Known",
        email: `known${String(n)}@example.com`,
        emailVerified: true,
      }))
      await api.db.insert(users).values(inboxes)

      let call = 0
      for (const { email } of inboxes) {
        for (let n = 0; n < 5; n += 1) {
          call += 1
          const res = await post(
            "/request-password-reset",
            { email },
            { address: `203.0.${String(call)}.1` }
          )
          expect(res.status).toBe(200)
        }
      }

      expect(await sent()).toHaveLength(60)
      expect(errors).toHaveBeenCalledWith("account email dropped", {
        kind: "reset",
        code: "SITE_LIMIT",
      })
      expect(JSON.stringify(errors.mock.calls)).not.toContain("@example.com")
      api.emails.length = 0

      await post("/sign-up/email", learner)

      expect((await sent()).map(({ to }) => to)).toEqual([learner.email])
      errors.mockRestore()
    }
  )

  it("stops every account email at 100 a day, and answers as it would", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined)
    await api.db
      .insert(requestCounts)
      .values({ key: SITE, count: 100, windowStart: Date.now() })

    const signUp = await post("/sign-up/email", learner)

    expect(signUp.status).toBe(200)
    expect(await signUp.json()).toEqual({ status: true })
    expect(await sent()).toEqual([])
    expect(errors).toHaveBeenCalledWith("account email dropped", {
      kind: "verify",
      code: "SITE_LIMIT",
    })
    errors.mockRestore()
  })

  it("starts again a day later", async () => {
    const yesterday = Date.now() - 24 * 60 * 60 * 1000 - 1
    await api.db.insert(requestCounts).values([
      { key: SITE, count: 100, windowStart: yesterday },
      { key: SITE_OTHER, count: 60, windowStart: yesterday },
    ])
    await confirmedLearner()

    await post("/request-password-reset", { email: learner.email })

    expect(await sent()).toHaveLength(1)
  })
})

describe("a send that fails", () => {
  it("leaves sign-up and reset answering as they would, and logs only the code", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined)
    api.failSends("E_RECIPIENT_PLAN_RESTRICTED")

    const signUp = await post("/sign-up/email", learner)
    const reset = await post("/request-password-reset", {
      email: learner.email,
      redirectTo: "/reset-password",
    })
    await api.settle()

    expect(signUp.status).toBe(200)
    expect(await signUp.json()).toEqual({ status: true })
    expect(reset.status).toBe(200)
    expect(errors).toHaveBeenCalledWith("account email not sent", {
      kind: "verify",
      code: "E_RECIPIENT_PLAN_RESTRICTED",
    })
    const logged = JSON.stringify(errors.mock.calls)
    expect(logged).not.toContain(learner.email)
    errors.mockRestore()
  })

  it("uses up none of an inbox's or the site's counts", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined)
    await confirmedLearner()
    await api.db.delete(requestCounts)
    api.failSends("E_DAILY_LIMIT_EXCEEDED")
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await post(
        "/request-password-reset",
        { email: learner.email },
        { address: `203.0.113.${String(n)}` }
      )
    }
    await api.settle()

    expect(errors).toHaveBeenCalledTimes(6)
    // The shared count of auth requests per address stays (#395).
    const counts = await api.db.select().from(requestCounts)
    expect(counts.filter((row) => !row.key.includes("|auth|address:"))).toEqual(
      []
    )
    errors.mockRestore()
  })
})

describe("the email routes", () => {
  const EMAIL_PATHS = [
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/verify-email",
  ]

  it("answer only where account emails are on", async () => {
    for (const path of [...EMAIL_PATHS, "/reset-password/some-token"]) {
      const off = await api.request(`/api/auth${path}`, {
        method:
          path === "/verify-email" || path.includes("some-token")
            ? "GET"
            : "POST",
        headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
        body:
          path === "/verify-email" || path.includes("some-token")
            ? undefined
            : "{}",
      })
      expect(off.status, path).toBe(404)
    }
    const paths = Object.values(auth(emailsOn).api).map(
      (endpoint) => (endpoint as { path?: unknown }).path
    )
    expect(paths).toEqual(expect.arrayContaining(EMAIL_PATHS))
  })
})
