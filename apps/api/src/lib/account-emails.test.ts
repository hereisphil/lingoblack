import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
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

/** Signs `learner` up and confirms their email through the link it got. */
async function confirmedLearner(): Promise<void> {
  await post("/sign-up/email", learner)
  const [verify] = await sent()
  await open(linkIn(verify))
  await api.settle()
  api.emails.length = 0
}

describe("sign-up with account emails on", () => {
  it("opens no session, and mails a link that confirms and signs in", async () => {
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
    expect(cookiesOf(confirmed)).toContain("better-auth.session_token=")
    const [user] = await api.db.select().from(users)
    expect(user?.emailVerified).toBe(true)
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

  it("mails a new link to someone signing up again before they confirmed", async () => {
    await post("/sign-up/email", learner)
    await sent()
    api.emails.length = 0

    // From a course page this time, so the new link must lead back to it.
    const callbackURL = "/email-confirmed?redirect=%2Fstudy%2Ffrench-starter"
    await post("/sign-up/email", {
      ...learner,
      inviteCode: testInviteCode(2),
      callbackURL,
    })

    const [verify] = await sent()
    expect(verify?.subject).toBe("Confirm your email for LingoBlack")
    const confirmed = await open(linkIn(verify))
    expect(confirmed.headers.get("Location")).toBe(callbackURL)
    const [user] = await api.db.select().from(users)
    expect(user?.emailVerified).toBe(true)
  })

  it("keeps a sign-in out until the email is confirmed, and sends a new link", async () => {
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
    const [verify] = await sent()
    expect(verify?.subject).toBe("Confirm your email for LingoBlack")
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
    expect(cookiesOf(confirmed)).toContain("session_token=")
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
    expect(await api.db.select().from(sessions)).not.toHaveLength(0)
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

  it("still confirms an account whose code was used up at sign-up", async () => {
    // As every sign-up before #363 left it.
    await signUpAs(learner.email)
    const [user] = await api.db.select().from(users)
    await api.db.update(users).set({ pendingInvite: null })
    await api.db
      .update(invites)
      .set({ claimedAt: new Date(1_000), claimedBy: user?.id, tries: 0 })
      .where(eq(invites.codeHash, await inviteCodeHash(CODE)))

    expect(await codeOf(await signUpAs("ben@example.com"))).toBe(
      "INVITE_INVALID"
    )
    await open(await linkFor(learner.email))

    const [confirmed] = await api.db.select().from(users)
    expect(confirmed?.emailVerified).toBe(true)
    expect((await inviteFor(CODE))?.claimedAt).toEqual(new Date(1_000))
  })

  it("never sends out which invite an account waits on", async () => {
    await signUpAs(learner.email)
    const confirmed = await open(await linkFor(learner.email))
    const session = await open("/api/auth/get-session", cookiesOf(confirmed))

    const body = await session.text()
    expect(body).toContain(learner.email)
    expect(body).not.toContain("pendingInvite")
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

  it("mails one inbox at most 5 times an hour, whoever asks", async () => {
    // Its confirmation counts, 1 of the 5. The welcome email doesn't.
    await confirmedLearner()

    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const res = await requestReset(learner.email, `203.0.113.${String(n)}`)
      expect(res.status).toBe(200)
    }

    expect(await sent()).toHaveLength(4)
  })

  it("still sends the welcome email once the inbox's 5 are used", async () => {
    await post("/sign-up/email", learner)
    const [verify] = await sent()
    for (const n of [1, 2, 3, 4]) {
      await requestReset(learner.email, `203.0.113.${String(n)}`)
    }
    expect(await sent()).toHaveLength(5)

    await open(linkIn(verify))

    const subjects = (await sent()).map((email) => email.subject)
    expect(subjects).toContain("Welcome to LingoBlack!")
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
