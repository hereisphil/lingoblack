import { signInMethodsSchema } from "@workspace/schemas/auth/sign-in"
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

import { accounts, invites, sessions, users, verifications } from "../db/schema"
import {
  TEST_ORIGIN,
  addInvites,
  startTestApi,
  testInviteCode,
  type TestApi,
} from "../db/test-d1"
import { inviteCodeHash } from "./invites"

/** Google sign-in (#107), with Google itself stood in for at its token endpoint. */

const TOKEN_URL = "https://oauth2.googleapis.com/token"
const CLIENT_ID = "lingoblack-test.apps.googleusercontent.com"

let api: TestApi
/** The test API's environment with Google's keys set. */
let withGoogle: Env

beforeAll(async () => {
  api = await startTestApi()
  withGoogle = {
    ...api.env,
    GOOGLE_CLIENT_ID: CLIENT_ID,
    GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  } as Env
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
  await addInvites(api.db, [1, 2].map(testInviteCode))
})

type GoogleProfile = {
  sub: string
  email: string
  email_verified: boolean
  name: string
  picture?: string
}

const ana: GoogleProfile = {
  sub: "google-ana-1",
  email: "ana@example.com",
  email_verified: true,
  name: "Ana",
  picture: "https://lh3.googleusercontent.com/a/ana",
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url")
}

/** Google's token endpoint answers this code with an ID token for `profile`. */
function stubGoogle(profile: GoogleProfile): void {
  const previous = globalThis.fetch
  const idToken = [
    base64url({ alg: "RS256", typ: "JWT" }),
    base64url({
      iss: "https://accounts.google.com",
      aud: CLIENT_ID,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      ...profile,
    }),
    "signature",
  ].join(".")
  const fake: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.startsWith(TOKEN_URL)) return previous(input, init)
    return Response.json({
      access_token: "google-access-token",
      refresh_token: "google-refresh-token",
      expires_in: 3599,
      scope: "openid email profile",
      token_type: "Bearer",
      id_token: idToken,
    })
  }
  vi.stubGlobal("fetch", fake)
}

/** The `name=value` pairs of a response's cookies, ready to send back. */
function cookiesOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

function startGoogle(body: object, env: Env = withGoogle): Promise<Response> {
  return api.request(
    "/api/auth/sign-in/social",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
      body: JSON.stringify({ provider: "google", ...body }),
    },
    null,
    env
  )
}

const signIn = {
  callbackURL: "/dashboard",
  errorCallbackURL: "/signin",
}

const signUp = {
  ...signIn,
  newUserCallbackURL: "/email-confirmed",
  errorCallbackURL: "/signup",
  requestSignUp: true,
  inviteCode: testInviteCode(1),
  acceptedTermsVersion: TERMS_VERSION,
}

/** Starts at `/sign-in/social`, then comes back from Google as a browser would. */
async function roundTrip(
  body: object,
  profile: GoogleProfile = ana,
  env: Env = withGoogle
): Promise<{ start: Response; back: Response }> {
  const start = await startGoogle(body, env)
  const { url } = (await start.clone().json()) as { url: string }
  const state = new URL(url).searchParams.get("state") ?? ""
  stubGoogle(profile)
  const back = await api.request(
    `/api/auth/callback/google?code=google-code&state=${encodeURIComponent(state)}`,
    { headers: { Cookie: cookiesOf(start) }, redirect: "manual" },
    null,
    env
  )
  return { start, back }
}

/** Where a redirect goes, relative to the app's origin. */
function landing(res: Response): URL {
  return new URL(res.headers.get("Location") ?? "", TEST_ORIGIN)
}

describe("without Google's keys", () => {
  it("says Google is off, and its routes answer 404", async () => {
    const methods = await api.request("/api/auth/sign-in-methods", {}, null)
    expect(signInMethodsSchema.parse(await methods.json())).toEqual({
      google: false,
    })

    expect((await startGoogle(signIn, api.env)).status).toBe(404)
    const back = await api.request(
      "/api/auth/callback/google?code=x&state=y",
      {},
      null
    )
    expect(back.status).toBe(404)
  })

  it("answers every page load, not just sign-in's 3 tries", async () => {
    for (let load = 0; load < 5; load++) {
      const res = await api.request("/api/auth/sign-in-methods", {}, null)
      expect(res.status).toBe(200)
    }
  })
})

describe("starting a Google sign-in", () => {
  it("says Google is on", async () => {
    const res = await api.request(
      "/api/auth/sign-in-methods",
      {},
      null,
      withGoogle
    )
    expect(await res.json()).toEqual({ google: true })
  })

  it("sends the learner to Google with state and PKCE", async () => {
    const res = await startGoogle(signIn)
    expect(res.status).toBe(200)

    const { url } = (await res.json()) as { url: string }
    const google = new URL(url)
    expect(google.origin).toBe("https://accounts.google.com")
    expect(google.searchParams.get("client_id")).toBe(CLIENT_ID)
    expect(google.searchParams.get("redirect_uri")).toBe(
      `${TEST_ORIGIN}/api/auth/callback/google`
    )
    expect(google.searchParams.get("state")).toMatch(/.{32,}/)
    expect(google.searchParams.get("code_challenge")).toMatch(/.{43,}/)
    expect(google.searchParams.get("code_challenge_method")).toBe("S256")
    expect(google.searchParams.get("scope")?.split(" ").sort()).toEqual([
      "email",
      "openid",
      "profile",
    ])
  })

  it.each([
    ["callbackURL", "https://evil.example/dashboard"],
    ["errorCallbackURL", "https://evil.example/signin"],
    ["newUserCallbackURL", "//evil.example/welcome"],
    ["callbackURL", "/.//evil.example/dashboard"],
    ["errorCallbackURL", "/x/..//evil.example/signin"],
    ["newUserCallbackURL", "/%2e//evil.example/welcome"],
  ])("refuses a %s on another site", async (field, url) => {
    const res = await startGoogle({ ...signIn, [field]: url })

    expect(res.status).toBe(403)
  })

  it("refuses an ID token sent straight from the browser", async () => {
    const res = await startGoogle({
      ...signIn,
      idToken: { token: "header.payload.signature" },
    })

    expect(res.status).toBe(404)
  })

  it("refuses any other provider", async () => {
    const res = await startGoogle({ ...signIn, provider: "github" })

    expect(res.status).toBe(404)
  })
})

describe("signing up with Google", () => {
  it("makes the account, claims the invite, and keeps none of Google's tokens", async () => {
    const { back } = await roundTrip(signUp)

    expect(back.status).toBe(302)
    expect(landing(back).pathname).toBe("/email-confirmed")
    expect(cookiesOf(back)).toContain("better-auth.session_token=")

    const [user] = await api.db.select().from(users)
    expect(user).toMatchObject({
      name: "Ana",
      email: "ana@example.com",
      emailVerified: true,
      image: null,
      termsVersion: TERMS_VERSION,
    })
    const [invite] = await api.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
    expect(invite?.claimedBy).toBe(user?.id)

    const [account] = await api.db.select().from(accounts)
    expect(account).toMatchObject({
      providerId: "google",
      accountId: "google-ana-1",
      accessToken: null,
      refreshToken: null,
      idToken: null,
      password: null,
    })
  })

  it("uses the invite up at once with account emails on, and removes the unconfirmed account", async () => {
    const emailsOn: Env = { ...withGoogle, ACCOUNT_EMAILS: "on" }
    await api.request(
      "/api/auth/sign-up/email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
        body: JSON.stringify({
          name: "Ana",
          email: "typo@example.com",
          password: "Correct-horse-battery",
          acceptedTermsVersion: TERMS_VERSION,
          inviteCode: testInviteCode(1),
        }),
      },
      null,
      emailsOn
    )
    expect(await api.db.select().from(users)).toHaveLength(1)

    await roundTrip(signUp, ana, emailsOn)

    const rows = await api.db.select().from(users)
    expect(rows.map(({ email }) => email)).toEqual([ana.email])
    const [invite] = await api.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
    expect(invite?.claimedBy).toBe(rows[0]?.id)
  })

  it("never writes the invite code itself anywhere", async () => {
    await startGoogle(signUp)

    const rows = await api.db.select().from(verifications)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.value).not.toContain(testInviteCode(1))
    }
  })

  it("signs the same Google account in again, without a second invite", async () => {
    await roundTrip(signUp)
    const { back } = await roundTrip(signIn)

    expect(landing(back).pathname).toBe("/dashboard")
    expect(await api.db.select().from(users)).toHaveLength(1)
    expect(await api.db.select().from(sessions)).toHaveLength(2)
  })

  it("lets a learner with no password sign out everywhere else", async () => {
    const elsewhere = cookiesOf((await roundTrip(signUp)).back)
    const here = cookiesOf((await roundTrip(signIn)).back)

    const res = await api.request(
      "/api/auth/revoke-other-sessions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: TEST_ORIGIN,
          Cookie: here,
        },
        body: "{}",
      },
      null,
      withGoogle
    )
    expect(res.status).toBe(200)

    const left = await Promise.all(
      [elsewhere, here].map(async (cookie) => {
        const session = await api.request(
          "/api/auth/get-session",
          { headers: { Cookie: cookie } },
          null,
          withGoogle
        )
        return (await session.json()) !== null
      })
    )
    expect(left).toEqual([false, true])
  })

  it.each([
    ["no Terms", { acceptedTermsVersion: undefined }, "TERMS_NOT_ACCEPTED"],
    ["old Terms", { acceptedTermsVersion: "2020-01-01" }, "TERMS_NOT_ACCEPTED"],
    ["no invite", { inviteCode: undefined }, "INVITE_INVALID"],
    ["a made-up invite", { inviteCode: "LB-NOPE" }, "INVITE_INVALID"],
  ])("refuses %s before going to Google", async (_label, change, code) => {
    const res = await startGoogle({ ...signUp, ...change })

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ code })
  })

  it("refuses an invite used up while the learner was at Google", async () => {
    const start = await startGoogle(signUp)
    await api.db
      .update(invites)
      .set({ claimedAt: new Date() })
      .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
    const { url } = (await start.json()) as { url: string }
    stubGoogle(ana)

    const back = await api.request(
      `/api/auth/callback/google?code=c&state=${new URL(url).searchParams.get("state") ?? ""}`,
      { headers: { Cookie: cookiesOf(start) }, redirect: "manual" },
      null,
      withGoogle
    )

    expect(landing(back).pathname).toBe("/signup")
    expect(landing(back).searchParams.get("error")).toBe("INVITE_INVALID")
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it("explains a Google account with no name", async () => {
    const { back } = await roundTrip(signUp, { ...ana, name: "  " })

    expect(landing(back).searchParams.get("error")).toBe("NAME_REQUIRED")
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it.each([
    ["off", "off"],
    ["on", "on"],
  ] as const)(
    "refuses an address Google hasn't verified, with account emails %s",
    async (_label, accountEmails) => {
      const env: Env = { ...withGoogle, ACCOUNT_EMAILS: accountEmails }

      const { back } = await roundTrip(
        signUp,
        { ...ana, email_verified: false },
        env
      )
      await api.settle()

      expect(landing(back).pathname).toBe("/signup")
      expect(landing(back).searchParams.get("error")).toBe(
        "GOOGLE_EMAIL_UNVERIFIED"
      )
      expect(cookiesOf(back)).not.toContain("session_token")
      expect(await api.db.select().from(users)).toEqual([])
      expect(await api.db.select().from(sessions)).toEqual([])
      expect(api.emails).toEqual([])
      const [invite] = await api.db
        .select()
        .from(invites)
        .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
      expect(invite).toMatchObject({ claimedAt: null, claimedBy: null })
    }
  )

  it("gives the invite back when the account can't be made", async () => {
    await roundTrip(signUp, { ...ana, name: "LingoBlack" })

    const [invite] = await api.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, await inviteCodeHash(testInviteCode(1))))
    expect(invite?.claimedAt).toBeNull()
  })
})

describe("signing in with Google", () => {
  it("makes no account without the sign-up's invite", async () => {
    const { back } = await roundTrip(signIn)

    expect(landing(back).pathname).toBe("/signin")
    expect(landing(back).searchParams.get("error")).toBe("signup_disabled")
    expect(await api.db.select().from(users)).toHaveLength(0)
  })

  it("joins an email account whose address both sides verified", async () => {
    await addEmailLearner(true)

    const { back } = await roundTrip(signIn)

    expect(landing(back).pathname).toBe("/dashboard")
    const rows = await api.db.select().from(accounts)
    expect(rows.map((row) => row.providerId).sort()).toEqual([
      "credential",
      "google",
    ])
  })

  it("never joins an email account LingoBlack hasn't verified", async () => {
    await addEmailLearner(false)

    const { back } = await roundTrip(signIn)

    expect(landing(back).searchParams.get("error")).toBe("account_not_linked")
    const rows = await api.db.select().from(accounts)
    expect(rows.map((row) => row.providerId)).toEqual(["credential"])
  })

  it("never joins on an address Google hasn't verified", async () => {
    await addEmailLearner(true)

    const { back } = await roundTrip(signIn, { ...ana, email_verified: false })

    expect(landing(back).searchParams.get("error")).toBe("account_not_linked")
  })
})

/** Ana signs up with email and a password; `verified` as if she confirmed it. */
async function addEmailLearner(verified: boolean): Promise<void> {
  const res = await api.request(
    "/api/auth/sign-up/email",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
      body: JSON.stringify({
        name: "Ana",
        email: ana.email,
        password: "Correct-horse-battery",
        acceptedTermsVersion: TERMS_VERSION,
        inviteCode: testInviteCode(2),
      }),
    },
    null
  )
  expect(res.status).toBe(200)
  await api.db.update(users).set({ emailVerified: verified })
}
