import {
  courseSettingsSchema,
  NO_COURSE_SETTINGS,
  type CourseSettings,
} from "@workspace/schemas/api/course-settings"
import { apiErrorSchema } from "@workspace/schemas/api/error"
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

import { courseSettings, requestCounts } from "../db/schema"
import { learnerKey } from "../lib/rate-limit"
import { COURSE_SETTINGS_LIMITS } from "./course-settings"
import {
  AUTHOR_ID,
  addCourse,
  addEnrollment,
  addPublishedCourse,
  addUsers,
  startTestApi,
  VIEWER_ID,
  type TestApi,
} from "../db/test-d1"

const now = new Date("2026-12-14T15:00:00.000Z")
const COURSE = "spanish-starter"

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
  await addPublishedCourse(api.db, COURSE, 3)
})

afterEach(() => {
  vi.useRealTimers()
})

const path = (courseId: string = COURSE): string =>
  `/api/courses/${courseId}/settings`

async function get(
  courseId?: string,
  as?: string | null
): Promise<CourseSettings> {
  const res = await api.request(path(courseId), {}, as)
  expect(res.status).toBe(200)
  return courseSettingsSchema.parse(await res.json())
}

function put(
  body: unknown,
  courseId?: string,
  as?: string | null
): Promise<Response> {
  return api.request(
    path(courseId),
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    as
  )
}

const changed = {
  newWordsPerDay: 20,
  autoPlay: false,
  desiredRetention: 0.95,
} as const satisfies CourseSettings

describe("GET /api/courses/:courseId/settings", () => {
  it("answers nothing changed for a course the learner never changed", async () => {
    expect(await get()).toEqual(NO_COURSE_SETTINGS)
  })

  it("answers what the learner changed for that course", async () => {
    await api.db.insert(courseSettings).values({
      userId: VIEWER_ID,
      courseId: COURSE,
      autoPlay: false,
    })

    expect(await get()).toEqual({ ...NO_COURSE_SETTINGS, autoPlay: false })
  })

  it("answers NOT_FOUND for a course that does not exist", async () => {
    const res = await api.request(path("no-such-course"))

    expect(res.status).toBe(404)
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("NOT_FOUND")
  })

  it("answers NOT_FOUND for a draft the learner never added", async () => {
    await addCourse(api.db, "draft-course", 2)

    expect((await api.request(path("draft-course"))).status).toBe(404)
  })

  it("answers for a draft the learner added", async () => {
    await addCourse(api.db, "draft-course", 2)
    await addEnrollment(api.db, "draft-course")

    expect(await get("draft-course")).toEqual(NO_COURSE_SETTINGS)
  })

  it("answers UNAUTHORIZED without a session", async () => {
    expect((await api.request(path(), {}, null)).status).toBe(401)
  })
})

describe("PUT /api/courses/:courseId/settings", () => {
  it("saves every setting for the course and answers them", async () => {
    const res = await put(changed)

    expect(res.status).toBe(200)
    expect(courseSettingsSchema.parse(await res.json())).toEqual(changed)
    expect(await api.db.select().from(courseSettings)).toEqual([
      { ...changed, userId: VIEWER_ID, courseId: COURSE, updatedAt: now },
    ])
  })

  it("replaces what was saved before, in one row", async () => {
    await put(changed)
    vi.setSystemTime(now.getTime() + 60_000)
    await put({ ...NO_COURSE_SETTINGS, newWordsPerDay: 5 })

    expect(await get()).toEqual({ ...NO_COURSE_SETTINGS, newWordsPerDay: 5 })
    const rows = await api.db.select().from(courseSettings)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.updatedAt).toEqual(new Date(now.getTime() + 60_000))
  })

  it("deletes the row once every setting follows Learning Settings again", async () => {
    await put(changed)

    const res = await put(NO_COURSE_SETTINGS)

    expect(res.status).toBe(200)
    expect(await get()).toEqual(NO_COURSE_SETTINGS)
    expect(await api.db.select().from(courseSettings)).toEqual([])
  })

  it("saves for that course only", async () => {
    await addPublishedCourse(api.db, "korean-starter", 3)
    await put(changed)

    expect(await get("korean-starter")).toEqual(NO_COURSE_SETTINGS)
  })

  it("saves settings that name the session's learner, and answers them without the name", async () => {
    const res = await put({ ...changed, learnerId: VIEWER_ID })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(changed)
    expect(await get()).toEqual(changed)
  })

  it("answers UNAUTHORIZED for settings that name another learner, and saves nothing", async () => {
    // A tab left open as the author, after the viewer signed in on another.
    const res = await put({ ...changed, learnerId: AUTHOR_ID })

    expect(res.status).toBe(401)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "UNAUTHORIZED" },
    })
    expect(await get()).toEqual(NO_COURSE_SETTINGS)
    expect(await get(COURSE, AUTHOR_ID)).toEqual(NO_COURSE_SETTINGS)
  })

  it("saves for the viewer only", async () => {
    await put(changed)

    expect(await get(COURSE, AUTHOR_ID)).toEqual(NO_COURSE_SETTINGS)
  })

  it.each([
    ["a number the page does not offer", { ...changed, newWordsPerDay: 12 }],
    [
      "a retention the page does not offer",
      { ...changed, desiredRetention: 0.8 },
    ],
    ["autoPlay that is not true, false or null", { ...changed, autoPlay: 1 }],
    ["one setting alone", { newWordsPerDay: 10 }],
    ["a setting a course can't change", { ...changed, gradingMode: "simple" }],
    ["another learner's id", { ...changed, userId: AUTHOR_ID }],
    ["no body", undefined],
  ])("refuses %s and saves nothing", async (_, body) => {
    const res = await put(body)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe(
      "INVALID_REQUEST"
    )
    expect(await api.db.select().from(courseSettings)).toEqual([])
  })

  it("answers NOT_FOUND for a draft the learner never added, and saves nothing", async () => {
    await addCourse(api.db, "draft-course", 2)

    const res = await put(changed, "draft-course")

    expect(res.status).toBe(404)
    expect(await api.db.select().from(courseSettings)).toEqual([])
  })

  it("answers UNAUTHORIZED without a session", async () => {
    expect((await put(changed, COURSE, null)).status).toBe(401)
    expect(await api.db.select().from(courseSettings)).toEqual([])
  })

  it("answers RATE_LIMITED once a minute's saves are spent, and saves nothing", async () => {
    const { max, windowSeconds } = COURSE_SETTINGS_LIMITS.perLearner
    await api.db.insert(requestCounts).values({
      key: learnerKey("course-settings", VIEWER_ID),
      count: max,
      windowStart: Date.now(),
    })

    const refused = await put(changed)

    expect(refused.status).toBe(429)
    expect(apiErrorSchema.parse(await refused.json()).error.code).toBe(
      "RATE_LIMITED"
    )
    expect(await api.db.select().from(courseSettings)).toEqual([])

    vi.setSystemTime(now.getTime() + windowSeconds * 1000)
    expect((await put(changed)).status).toBe(200)
  })
})
