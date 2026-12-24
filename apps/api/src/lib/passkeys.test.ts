import { BRAND } from "@workspace/schemas/brand"
import { TERMS_VERSION } from "@workspace/schemas/auth/sign-up"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { passkeys, users } from "../db/schema"
import {
  TEST_ORIGIN,
  addInvites,
  startTestApi,
  testInviteCode,
  type TestApi,
} from "../db/test-d1"
import { makeTestPasskey, type TestPasskey } from "./test-passkey"

/** Passkeys (#107): adding one while signed in, then signing in with it. */

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
  await addInvites(api.db, [1, 2].map(testInviteCode))
})

/** The `name=value` pairs of a response's cookies, ready to send back. */
function cookiesOf(...responses: Response[]): string {
  return responses
    .flatMap((res) => res.headers.getSetCookie())
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

function get(path: string, cookie = ""): Promise<Response> {
  return api.request(
    `/api/auth${path}`,
    { headers: cookie === "" ? {} : { Cookie: cookie } },
    null
  )
}

function post(path: string, body: unknown, cookie = ""): Promise<Response> {
  return api.request(
    `/api/auth${path}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: TEST_ORIGIN,
        ...(cookie === "" ? {} : { Cookie: cookie }),
      },
      body: JSON.stringify(body),
    },
    null
  )
}

/** Signs a learner up with email, and returns their session cookie. */
async function signUp(n = 1): Promise<string> {
  const res = await post("/sign-up/email", {
    name: n === 1 ? "Ana" : "Bea",
    email: n === 1 ? "ana@example.com" : "bea@example.com",
    password: "Correct-horse-battery",
    acceptedTermsVersion: TERMS_VERSION,
    inviteCode: testInviteCode(n),
  })
  expect(res.status).toBe(200)
  return cookiesOf(res)
}

type RegisterOptions = {
  challenge: string
  rp: { id: string; name: string }
  user: { id: string; name: string }
  authenticatorSelection: { residentKey: string }
}

/** Adds a passkey to the signed-in learner. Returns its user handle. */
async function addPasskey(
  session: string,
  key: TestPasskey,
  origin = TEST_ORIGIN
): Promise<{ res: Response; userHandle: string }> {
  const start = await get("/passkey/generate-register-options", session)
  const options = (await start.json()) as RegisterOptions
  const res = await post(
    "/passkey/verify-registration",
    { response: await key.register(options, origin) },
    `${session}; ${cookiesOf(start)}`
  )
  return { res, userHandle: options.user.id }
}

/** Signs in with a passkey, as `/signin` does with no email typed. */
async function signInWith(
  key: TestPasskey,
  userHandle: string,
  origin = TEST_ORIGIN
): Promise<Response> {
  const start = await get("/passkey/generate-authenticate-options")
  const options = (await start.json()) as { challenge: string; rpId: string }
  return post(
    "/passkey/verify-authentication",
    { response: await key.signIn(options, origin, userHandle) },
    cookiesOf(start)
  )
}

describe("adding a passkey", () => {
  it("needs a session", async () => {
    const res = await get("/passkey/generate-register-options")

    expect(res.status).toBe(401)
  })

  it("names this site, and the learner by email, and asks for a discoverable key", async () => {
    const session = await signUp()

    const res = await get("/passkey/generate-register-options", session)
    const options = (await res.json()) as RegisterOptions

    expect(options.rp).toEqual({ id: "localhost", name: BRAND.name })
    expect(options.user.name).toBe("ana@example.com")
    expect(options.authenticatorSelection.residentKey).toBe("required")
  })

  it("keeps only the public key, for the signed-in learner", async () => {
    const session = await signUp()

    const { res } = await addPasskey(session, await makeTestPasskey())

    expect(res.status).toBe(200)
    const [ana] = await api.db.select().from(users)
    const rows = await api.db.select().from(passkeys)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.userId).toBe(ana?.id)
    expect(rows[0]?.publicKey).not.toBe("")
  })

  it("refuses a passkey made for another site", async () => {
    const session = await signUp()

    const { res } = await addPasskey(
      session,
      await makeTestPasskey(),
      "https://evil.example"
    )

    expect(res.status).toBe(400)
    expect(await api.db.select().from(passkeys)).toHaveLength(0)
  })

  it("refuses a passkey that is already on an account, by name", async () => {
    const key = await makeTestPasskey()
    await addPasskey(await signUp(1), key)

    const { res } = await addPasskey(await signUp(2), key)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ code: "PASSKEY_TAKEN" })
    expect(await api.db.select().from(passkeys)).toHaveLength(1)
  })

  it("lists and removes only the learner's own", async () => {
    const ana = await signUp(1)
    await addPasskey(ana, await makeTestPasskey())
    const bea = await signUp(2)

    const beas = await get("/passkey/list-user-passkeys", bea)
    expect(await beas.json()).toEqual([])
    const listed = (await (
      await get("/passkey/list-user-passkeys", ana)
    ).json()) as { id: string }[]
    expect(listed).toHaveLength(1)

    const stolen = await post(
      "/passkey/delete-passkey",
      { id: listed[0]?.id },
      bea
    )
    expect(stolen.ok).toBe(false)
    expect(await api.db.select().from(passkeys)).toHaveLength(1)

    const removed = await post(
      "/passkey/delete-passkey",
      { id: listed[0]?.id },
      ana
    )
    expect(removed.status).toBe(200)
    expect(await api.db.select().from(passkeys)).toHaveLength(0)
  })
})

describe("signing in with a passkey", () => {
  it("opens a session for the learner who added it", async () => {
    const session = await signUp()
    const key = await makeTestPasskey()
    const { userHandle } = await addPasskey(session, key)

    const res = await signInWith(key, userHandle)

    expect(res.status).toBe(200)
    const cookie = cookiesOf(res)
    expect(cookie).toContain("better-auth.session_token=")
    const me = (await (await get("/get-session", cookie)).json()) as {
      user: { email: string }
    }
    expect(me.user.email).toBe("ana@example.com")
  })

  it("refuses an answer signed for another site", async () => {
    const session = await signUp()
    const key = await makeTestPasskey()
    const { userHandle } = await addPasskey(session, key)

    const res = await signInWith(key, userHandle, "https://evil.example")

    expect(res.status).toBe(400)
    expect(cookiesOf(res)).not.toContain("session_token=")
  })

  it("refuses a passkey nobody added", async () => {
    const res = await signInWith(await makeTestPasskey(), "nobody")

    expect(res.ok).toBe(false)
  })

  it("allows 3 tries in 10 seconds, like email sign-in", async () => {
    const key = await makeTestPasskey()
    const statuses: number[] = []
    for (let i = 0; i < 4; i += 1) {
      statuses.push((await signInWith(key, "nobody")).status)
    }

    expect(statuses.slice(0, 3)).not.toContain(429)
    expect(statuses[3]).toBe(429)
  })

  it("stops working when the learner changes their password", async () => {
    const session = await signUp()
    const key = await makeTestPasskey()
    const { userHandle } = await addPasskey(session, key)
    const other = cookiesOf(await signInWith(key, userHandle))

    const changed = await post(
      "/change-password",
      {
        currentPassword: "Correct-horse-battery",
        newPassword: "Another-horse",
      },
      session
    )
    expect(changed.status).toBe(200)

    expect(await api.db.select().from(passkeys)).toHaveLength(0)
    expect((await signInWith(key, userHandle)).ok).toBe(false)
    expect(await (await get("/get-session", other)).json()).toBeNull()
    // The device that changed it stays signed in.
    const mine = await get("/get-session", cookiesOf(changed))
    expect(await mine.json()).not.toBeNull()
  })

  it("keeps working when a password change is refused", async () => {
    const session = await signUp()
    const key = await makeTestPasskey()
    const { userHandle } = await addPasskey(session, key)

    const refused = await post(
      "/change-password",
      { currentPassword: "Not-my-password", newPassword: "Another-horse" },
      session
    )
    expect(refused.status).toBe(400)

    expect((await signInWith(key, userHandle)).status).toBe(200)
  })

  it("leaves another learner's passkeys alone when a password changes", async () => {
    const ana = await signUp(1)
    const bea = await signUp(2)
    await addPasskey(bea, await makeTestPasskey())

    await post(
      "/change-password",
      {
        currentPassword: "Correct-horse-battery",
        newPassword: "Another-horse",
      },
      ana
    )

    expect(await api.db.select().from(passkeys)).toHaveLength(1)
    expect(await (await get("/get-session", bea)).json()).not.toBeNull()
  })

  it("goes when the learner's account is deleted", async () => {
    const session = await signUp()
    await addPasskey(session, await makeTestPasskey())

    await api.db.delete(users).where(eq(users.email, "ana@example.com"))

    expect(await api.db.select().from(passkeys)).toHaveLength(0)
  })
})
