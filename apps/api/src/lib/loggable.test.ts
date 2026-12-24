import { DrizzleQueryError } from "drizzle-orm"
import { inspect } from "node:util"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { users } from "../db/schema"
import { startTestApi, type TestApi } from "../db/test-d1"
import { later } from "./background"
import { loggable } from "./loggable"

const EMAIL = "ana@example.com"
const learner = { id: "learner-1", name: "Ana", email: EMAIL }

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
  await api.db.insert(users).values(learner)
})

afterAll(async () => {
  await api.stop()
})

async function thrownBy(work: () => PromiseLike<unknown>): Promise<unknown> {
  try {
    await work()
  } catch (error) {
    return error
  }
  throw new Error("The statement did not fail")
}

/** The same email twice: a real failure, with the email in its values. */
const repeatEmail = (): Promise<unknown> =>
  thrownBy(() => api.db.insert(users).values({ ...learner, id: "learner-2" }))

describe("loggable", () => {
  it("keeps a failed query's SQL, reason and stack, and drops its values", async () => {
    const error = await repeatEmail()
    expect(error).toBeInstanceOf(DrizzleQueryError)
    expect(inspect(error)).toContain(EMAIL)

    const text = inspect(loggable(error), { depth: null })

    expect(text).toContain('insert into "users"')
    expect(text).toContain("UNIQUE constraint failed: users.email")
    expect(text).toMatch(/\n\s+at /)
    expect(text).not.toContain(EMAIL)
    expect(text).not.toContain("learner-2")
  })

  it("cleans a failed query held as another error's cause, or as text", async () => {
    const error = await repeatEmail()
    const { message } = error as Error

    const wrapped = loggable(new Error("No session", { cause: error }))

    expect(inspect(wrapped, { depth: null })).not.toContain(EMAIL)
    expect(inspect(wrapped)).toContain("No session")
    expect(loggable(message)).toBe(message.split("\nparams: ")[0])
  })

  it("leaves D1's own error as it is: it names columns, not values", async () => {
    const insert = api.env.DB.prepare(
      "INSERT INTO users (id, name, email) VALUES (?, ?, ?)"
    ).bind("learner-3", "Ana", EMAIL)
    const error = await thrownBy(() => api.env.DB.batch([insert]))

    expect(loggable(error)).toBe(error)
    expect(inspect(error, { depth: null })).not.toContain(EMAIL)
  })

  it("drops the value D1 says it can't bind", async () => {
    const error = await thrownBy(() =>
      api.env.DB.prepare("SELECT ?").bind([EMAIL]).all()
    )
    expect(inspect(error)).toContain(EMAIL)

    const text = inspect(loggable(error), { depth: null })

    expect(text).toContain("D1_TYPE_ERROR: Type 'object' not supported")
    expect(text).not.toContain(EMAIL)
  })

  it("keeps the fields of a where list a library logs, and drops their values", async () => {
    const error = await repeatEmail()
    const logged = {
      model: "account",
      where: [
        { field: "userId", value: "learner-1", operator: "eq" },
        { field: "email", value: EMAIL },
      ],
      limit: 100,
      error,
    }

    const text = inspect(loggable(logged), { depth: null })

    expect(text).toContain("account")
    expect(text).toContain("userId")
    expect(text).toContain("limit: 100")
    expect(text).toContain("UNIQUE constraint failed: users.email")
    expect(text).not.toContain("learner-1")
    expect(text).not.toContain(EMAIL)
  })

  it("cleans a list, and an object that holds itself", () => {
    const loop: Record<string, unknown> = { name: "loop" }
    loop.self = loop

    expect(loggable([{ where: [{ field: "id", value: "x" }] }])).toEqual([
      { where: [{ field: "id" }] },
    ])
    expect(loggable(loop)).toEqual({ name: "loop", self: "[circular]" })
  })
})

describe("later", () => {
  it("logs a failed task without a query's values", async () => {
    const error = await repeatEmail()
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})

    later(Promise.reject(error as Error), "reset email")
    await vi.waitFor(() => {
      expect(logged).toHaveBeenCalled()
    })

    const text = inspect(logged.mock.calls, { depth: null })
    vi.restoreAllMocks()
    expect(text).toContain("reset email failed")
    expect(text).not.toContain(EMAIL)
  })
})
