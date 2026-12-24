import { apiErrorSchema } from "@workspace/schemas/api/error"
import {
  DEFAULT_LEARNER_SETTINGS as defaults,
  learnerSettingsSchema,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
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

import { learnerSettings, requestCounts } from "../db/schema"
import { learnerKey } from "../lib/rate-limit"
import { SETTINGS_LIMITS } from "./settings"
import {
  AUTHOR_ID,
  addUsers,
  startTestApi,
  VIEWER_ID,
  type TestApi,
} from "../db/test-d1"

const now = new Date("2026-12-03T15:00:00.000Z")

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now })
  await api.reset()
  await addUsers(api.db)
})

afterEach(() => {
  vi.useRealTimers()
})

async function get(as?: string | null): Promise<LearnerSettings> {
  const res = await api.request("/api/settings", {}, as)
  expect(res.status).toBe(200)
  return learnerSettingsSchema.parse(await res.json())
}

function put(body: unknown, as?: string | null): Promise<Response> {
  return api.request(
    "/api/settings",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    as
  )
}

describe("GET /api/settings", () => {
  it("answers the defaults for a learner who never saved any", async () => {
    expect(await get()).toEqual({
      ...defaults,
      newWordsPerDay: 10,
      autoPlay: true,
    })
    expect(await api.db.select().from(learnerSettings)).toEqual([])
  })

  it("answers what the learner saved", async () => {
    await api.db.insert(learnerSettings).values({
      userId: VIEWER_ID,
      newWordsPerDay: 15,
      autoPlay: false,
    })

    expect(await get()).toEqual({
      ...defaults,
      newWordsPerDay: 15,
      autoPlay: false,
    })
  })
})

describe("PUT /api/settings", () => {
  it("saves the grading settings (#133)", async () => {
    const grading = {
      ...defaults,
      gradingMode: "full",
      desiredRetention: 0.95,
      showFsrsNames: true,
    } as const
    expect((await put(grading)).status).toBe(200)

    expect(await get()).toEqual(grading)
    expect(await api.db.select().from(learnerSettings)).toEqual([
      { ...grading, userId: VIEWER_ID, updatedAt: now },
    ])
  })

  it("saves the languages a learner spells strictly in (#147)", async () => {
    const strict = { ...defaults, strictSpelling: ["es", "de"] }
    expect((await put(strict)).status).toBe(200)

    expect(await get()).toEqual(strict)
    expect(await api.db.select().from(learnerSettings)).toMatchObject([
      { strictSpelling: ["es", "de"] },
    ])
  })

  it.each([[["es-419"]], [["es", "es"]], [["Spanish"]], ["es"]])(
    "refuses strict spelling in %j, and saves nothing",
    async (strictSpelling) => {
      const res = await put({ ...defaults, strictSpelling })

      expect(res.status).toBe(400)
      expect(await api.db.select().from(learnerSettings)).toEqual([])
    }
  )

  it("refuses the settings from before #147, which lack strict spelling", async () => {
    const { strictSpelling: _strictSpelling, ...older } = defaults
    expect((await put(older)).status).toBe(400)
  })

  it("saves Classroom mode (#134)", async () => {
    await put({ ...defaults, classroomMode: true })

    expect(await get()).toEqual({ ...defaults, classroomMode: true })
  })

  it("saves every setting and answers them", async () => {
    const res = await put({ ...defaults, newWordsPerDay: 5, autoPlay: false })

    expect(res.status).toBe(200)
    expect(learnerSettingsSchema.parse(await res.json())).toEqual({
      ...defaults,
      newWordsPerDay: 5,
      autoPlay: false,
    })
    expect(await api.db.select().from(learnerSettings)).toEqual([
      {
        ...defaults,
        userId: VIEWER_ID,
        newWordsPerDay: 5,
        autoPlay: false,
        updatedAt: now,
      },
    ])
  })

  it("replaces what was saved before, in one row", async () => {
    await put({ ...defaults, newWordsPerDay: 5, autoPlay: false })
    vi.setSystemTime(now.getTime() + 60_000)
    await put({ ...defaults, newWordsPerDay: 20, autoPlay: true })

    expect(await get()).toEqual({
      ...defaults,
      newWordsPerDay: 20,
      autoPlay: true,
    })
    const rows = await api.db.select().from(learnerSettings)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.updatedAt).toEqual(new Date(now.getTime() + 60_000))
  })

  it("saves settings that name the session's learner, and answers them without the name", async () => {
    const res = await put({
      ...defaults,
      autoPlay: false,
      learnerId: VIEWER_ID,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ...defaults, autoPlay: false })
    expect(await get()).toEqual({ ...defaults, autoPlay: false })
  })

  it("answers UNAUTHORIZED for settings that name another learner, and saves nothing", async () => {
    // A tab left open as the author, after the viewer signed in on another.
    const res = await put({
      ...defaults,
      autoPlay: false,
      learnerId: AUTHOR_ID,
    })

    expect(res.status).toBe(401)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "UNAUTHORIZED" },
    })
    expect(await get()).toEqual(defaults)
    expect(await get(AUTHOR_ID)).toEqual(defaults)
  })

  it("saves for the viewer only", async () => {
    await put({ ...defaults, newWordsPerDay: 20, autoPlay: false })

    expect(await get(AUTHOR_ID)).toEqual({
      ...defaults,
      newWordsPerDay: 10,
      autoPlay: true,
    })
  })

  it.each([
    [
      "a number the page does not offer",
      { ...defaults, newWordsPerDay: 12, autoPlay: true },
    ],
    [
      "more than the page offers",
      { ...defaults, newWordsPerDay: 50, autoPlay: true },
    ],
    ["zero", { ...defaults, newWordsPerDay: 0, autoPlay: true }],
    ["a number as text", { ...defaults, newWordsPerDay: "10" }],
    ["autoPlay that is not true or false", { ...defaults, autoPlay: 1 }],
    [
      "a grading mode the page does not offer",
      { ...defaults, gradingMode: "anki" },
    ],
    [
      "a desired retention the page does not offer",
      { ...defaults, desiredRetention: 0.8 },
    ],
    ["a desired retention as a percent", { ...defaults, desiredRetention: 90 }],
    [
      "Classroom mode that is not true or false",
      { ...defaults, classroomMode: "on" },
    ],
    [
      "showFsrsNames that is not true or false",
      { ...defaults, showFsrsNames: "yes" },
    ],
    ["one setting alone", { newWordsPerDay: 10 }],
    // A tab still open from an older version gets a clear failure, never a silent reset.
    [
      "the settings from before Classroom mode (#134)",
      { newWordsPerDay: 10, autoPlay: true },
    ],
    [
      "the settings from before #133",
      { newWordsPerDay: 10, autoPlay: true, classroomMode: false },
    ],
    ["a setting the API does not know", { ...defaults, userId: AUTHOR_ID }],
    ["no body", undefined],
  ])("refuses %s and saves nothing", async (_, body) => {
    const res = await put(body)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe(
      "INVALID_REQUEST"
    )
    expect(await api.db.select().from(learnerSettings)).toEqual([])
  })

  it("answers UNAUTHORIZED without a session", async () => {
    const res = await put(
      { ...defaults, newWordsPerDay: 5, autoPlay: true },
      null
    )

    expect(res.status).toBe(401)
    expect(await api.db.select().from(learnerSettings)).toEqual([])
  })
})

describe("the per-learner limit", () => {
  it("answers RATE_LIMITED once a minute's saves are spent, and saves nothing", async () => {
    const { max, windowSeconds } = SETTINGS_LIMITS.perLearner
    // A minute's saves already sent, as if the learner tapped every choice.
    await api.db.insert(requestCounts).values({
      key: learnerKey("settings", VIEWER_ID),
      count: max,
      windowStart: Date.now(),
    })

    const refused = await put({
      ...defaults,
      newWordsPerDay: 20,
      autoPlay: true,
    })

    expect(refused.status).toBe(429)
    expect(apiErrorSchema.parse(await refused.json()).error.code).toBe(
      "RATE_LIMITED"
    )
    expect(Number(refused.headers.get("Retry-After"))).toBeLessThanOrEqual(
      windowSeconds
    )
    expect(await api.db.select().from(learnerSettings)).toEqual([])

    vi.setSystemTime(now.getTime() + windowSeconds * 1000)
    expect(
      (await put({ ...defaults, newWordsPerDay: 20, autoPlay: true })).status
    ).toBe(200)
  })
})
