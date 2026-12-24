import { apiErrorSchema } from "@workspace/schemas/api/error"
import {
  MAX_REVIEWS_PER_REQUEST,
  type ReviewSubmission,
} from "@workspace/schemas/srs/review"
import { Hono } from "hono"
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

import { app as apiApp } from "../app"
import {
  rateLimits,
  requestCounts,
  reviews as reviewLog,
  userProgress,
} from "../db/schema"
import {
  AUTHOR_ID,
  VIEWER_ID,
  addEnrollment,
  addPublishedCourse,
  addUsers,
  startTestApi,
  type TestApi,
} from "../db/test-d1"
import type { AppEnv } from "../env"
import { REVIEW_BUDGET, REVIEW_LIMITS } from "../routes/reviews"
import {
  READ_LIMIT,
  consume,
  learnerKey,
  addressNetwork,
  limitAddress,
  limitRequests,
} from "./rate-limit"

const now = new Date("2026-11-17T12:00:00.000Z")
const threePerTen = { windowSeconds: 10, max: 3 }

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  // Only `Date` is faked: the limiter reads the clock to end a window.
  vi.useFakeTimers({ toFake: ["Date"], now })
  await api.reset()
})

afterEach(() => {
  vi.useRealTimers()
})

async function tries(count: number, key = "k"): Promise<boolean[]> {
  const allowed: boolean[] = []
  for (let attempt = 0; attempt < count; attempt += 1) {
    const decision = await consume(api.db, key, threePerTen, Date.now())
    allowed.push(decision.allowed)
  }
  return allowed
}

describe("consume", () => {
  it("allows up to the limit in a window, then refuses", async () => {
    expect(await tries(5)).toEqual([true, true, true, false, false])
  })

  it("says how long to wait, counted from the window's start", async () => {
    await tries(3)
    vi.setSystemTime(now.getTime() + 4_000)

    expect(await consume(api.db, "k", threePerTen, Date.now())).toEqual({
      allowed: false,
      retryAfter: 6,
    })
  })

  it("starts a new window once the old one is over", async () => {
    await tries(4)
    vi.setSystemTime(now.getTime() + 10_000)

    expect(await tries(4)).toEqual([true, true, true, false])
  })

  it("counts a cost, and refuses once the window's total passes the limit", async () => {
    const spend = async (cost: number): Promise<boolean> =>
      (await consume(api.db, "k", threePerTen, Date.now(), cost)).allowed

    expect(await spend(2)).toBe(true)
    expect(await spend(1)).toBe(true)
    expect(await spend(1)).toBe(false)

    vi.setSystemTime(now.getTime() + 10_000)
    expect(await spend(3)).toBe(true)
    expect(await spend(1)).toBe(false)
  })

  it("refuses a cost bigger than the whole limit", async () => {
    expect(await consume(api.db, "k", threePerTen, Date.now(), 4)).toEqual({
      allowed: false,
      retryAfter: 10,
    })
  })

  it("counts each key on its own", async () => {
    await tries(4, "a")

    expect(await tries(1, "b")).toEqual([true])
  })

  it("lets no more than the limit through when requests arrive at once", async () => {
    const decisions = await Promise.all(
      Array.from({ length: 10 }, () =>
        consume(api.db, "k", threePerTen, Date.now())
      )
    )

    expect(decisions.filter((decision) => decision.allowed)).toHaveLength(3)
    const [row] = await api.db.select().from(requestCounts)
    expect(row?.count).toBe(3)
  })

  it("writes nothing for a refused request (#185)", async () => {
    await tries(3)
    const before = await api.db.select().from(requestCounts)
    vi.setSystemTime(now.getTime() + 4_000)

    expect(await tries(5)).toEqual([false, false, false, false, false])
    expect(await api.db.select().from(requestCounts)).toEqual(before)
  })

  it("writes nothing for a cost bigger than the whole limit", async () => {
    await consume(api.db, "k", threePerTen, Date.now(), 4)

    expect(await api.db.select().from(requestCounts)).toEqual([])
  })

  it("keeps its counts out of Better Auth's table, which prunes by its own windows (#185)", async () => {
    const day = { windowSeconds: 24 * 60 * 60, max: 1 }
    expect(await consume(api.db, "daily", day, Date.now())).toEqual({
      allowed: true,
    })

    // Two sign-in tries a window apart, ten minutes on: the second starts
    // a new window, and Better Auth deletes rate_limits rows past its own.
    const signIn = (): Promise<Response> =>
      api.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.7",
        },
        body: JSON.stringify({
          email: "no@example.com",
          password: "x".repeat(12),
        }),
      })
    vi.setSystemTime(now.getTime() + 10 * 60_000)
    await signIn()
    vi.setSystemTime(now.getTime() + 11 * 60_000)
    await signIn()

    expect(await api.db.select().from(rateLimits)).toHaveLength(1)
    expect((await consume(api.db, "daily", day, Date.now())).allowed).toBe(
      false
    )
  })
})

describe("limitRequests", () => {
  // A stand-in for a route behind `requireViewer`: the learner comes from a header.
  const app = new Hono<AppEnv>()
    .use(async (c, next) => {
      c.set("viewerId", c.req.header("x-test-learner") ?? VIEWER_ID)
      return next()
    })
    .use(
      limitRequests("test", {
        perLearner: threePerTen,
        perAddress: { windowSeconds: 10, max: 5 },
      })
    )
    .get("/", (c) => c.text("ok"))

  async function statuses(
    count: number,
    headers: (attempt: number) => Record<string, string>
  ): Promise<number[]> {
    const result: number[] = []
    for (let attempt = 0; attempt < count; attempt += 1) {
      const res = await app.request("/", { headers: headers(attempt) }, api.env)
      result.push(res.status)
    }
    return result
  }

  it("limits one learner, wherever they are", async () => {
    const result = await statuses(4, (attempt) => ({
      "cf-connecting-ip": `203.0.113.${String(attempt)}`,
    }))

    expect(result).toEqual([200, 200, 200, 429])
  })

  it("limits one address, whoever is behind it", async () => {
    const result = await statuses(6, (attempt) => ({
      "cf-connecting-ip": "203.0.113.7",
      "x-test-learner": `learner-${String(attempt)}`,
    }))

    expect(result).toEqual([200, 200, 200, 200, 200, 429])
  })

  it("never spends the address's count on a refused learner", async () => {
    const result = await statuses(10, () => ({
      "cf-connecting-ip": "203.0.113.7",
      "x-test-learner": "learner-a",
    }))
    expect(result.filter((status) => status === 429)).toHaveLength(7)

    const neighbor = await statuses(1, () => ({
      "cf-connecting-ip": "203.0.113.7",
      "x-test-learner": "learner-b",
    }))
    expect(neighbor).toEqual([200])
  })

  it("answers RATE_LIMITED with Retry-After in seconds", async () => {
    await statuses(3, () => ({}))

    const res = await app.request("/", {}, api.env)

    expect(res.status).toBe(429)
    expect(res.headers.get("Retry-After")).toBe("10")
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "RATE_LIMITED" },
    })
  })
})

describe("addressNetwork", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:aa:bb:1:2:3:4", "2001:0db8:00aa:00bb::/64"],
    ["2001:DB8:AA:BB::9", "2001:0db8:00aa:00bb::/64"],
    ["2001:db8::1", "2001:0db8:0000:0000::/64"],
    ["2001:db8:1:2::", "2001:0db8:0001:0002::/64"],
    ["::1", "0000:0000:0000:0000::/64"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
  ])("counts %s as %s", (address, network) => {
    expect(addressNetwork(address)).toBe(network)
  })
})

describe("limitAddress", () => {
  // A stand-in for a public route: no session, so no learner to count.
  const app = new Hono<AppEnv>()
    .use(limitAddress("public-test", threePerTen))
    .get("/", (c) => c.text("ok"))

  function ask(address: string): Promise<Response> {
    return Promise.resolve(
      app.request("/", { headers: { "cf-connecting-ip": address } }, api.env)
    )
  }

  it("limits one address with no session, and leaves the next one alone", async () => {
    const result: number[] = []
    for (let attempt = 0; attempt < 4; attempt += 1) {
      result.push((await ask("203.0.113.7")).status)
    }

    expect(result).toEqual([200, 200, 200, 429])
    expect((await ask("203.0.113.8")).status).toBe(200)
  })

  it("counts a whole IPv6 /64 as one address, so rotating within it doesn't help", async () => {
    const result: number[] = []
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      result.push((await ask(`2001:db8:aa:bb::${String(attempt)}`)).status)
    }

    expect(result).toEqual([200, 200, 200, 429])
    expect((await ask("2001:db8:aa:bc::1")).status).toBe(200)
  })

  it("answers RATE_LIMITED with Retry-After, and lets the address back in later", async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await ask("203.0.113.7")
    }

    const res = await ask("203.0.113.7")
    expect(res.headers.get("Retry-After")).toBe("10")
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "RATE_LIMITED" },
    })

    vi.setSystemTime(now.getTime() + 10_000)
    expect((await ask("203.0.113.7")).status).toBe(200)
  })
})

describe("POST /api/reviews", () => {
  beforeEach(async () => {
    await addUsers(api.db)
    await addPublishedCourse(api.db, "spanish", 1)
  })

  function reviewOf(reviewId: string = crypto.randomUUID()): ReviewSubmission {
    return {
      reviewId,
      cardId: "spanish-1",
      outcome: "got_it",
      exercise: "meaning-typed",
      reviewedAt: new Date().toISOString(),
      durationMs: 3_000,
      spelling: null,
    }
  }

  function postReviews(
    reviews: readonly ReviewSubmission[],
    as: string = VIEWER_ID
  ): Promise<Response> {
    return api.request(
      "/api/reviews",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviews }),
      },
      as
    )
  }

  function postReview(as: string): Promise<Response> {
    return postReviews([reviewOf()], as)
  }

  /** Spends `count` of a learner's daily budget, as saved reviews would. */
  async function spendBudget(
    count: number,
    as: string = VIEWER_ID
  ): Promise<void> {
    await consume(
      api.db,
      learnerKey("reviews-daily", as),
      REVIEW_BUDGET,
      Date.now(),
      count
    )
  }

  async function savedReviews(
    as: string = VIEWER_ID
  ): Promise<(typeof reviewLog.$inferSelect)[]> {
    const rows = await api.db.select().from(reviewLog)
    return rows.filter((row) => row.userId === as)
  }

  describe("the daily review budget", () => {
    it("saves reviews up to the budget, in full batches", async () => {
      const { max } = REVIEW_BUDGET
      for (let sent = 0; sent < max; sent += MAX_REVIEWS_PER_REQUEST) {
        const batch = Array.from({ length: MAX_REVIEWS_PER_REQUEST }, () =>
          reviewOf()
        )
        expect((await postReviews(batch)).status).toBe(200)
      }

      expect(await savedReviews()).toHaveLength(max)
    }, 30_000)

    it("answers RATE_LIMITED past the budget and saves nothing of that request", async () => {
      await spendBudget(REVIEW_BUDGET.max - 1)

      const refused = await postReviews([reviewOf(), reviewOf()])

      expect(refused.status).toBe(429)
      expect(refused.headers.get("Retry-After")).toBe(
        String(REVIEW_BUDGET.windowSeconds)
      )
      expect(apiErrorSchema.parse(await refused.json())).toEqual({
        error: { code: "RATE_LIMITED", limit: "daily_reviews" },
      })
      expect(await savedReviews()).toEqual([])
      const progress = await api.db.select().from(userProgress)
      expect(progress).toEqual([])
    })

    it("saves the review that uses the budget's last place", async () => {
      await spendBudget(REVIEW_BUDGET.max - 1)

      expect((await postReview(VIEWER_ID)).status).toBe(200)
      expect((await postReview(VIEWER_ID)).status).toBe(429)
      expect(await savedReviews()).toHaveLength(1)
    })

    it("doesn't charge a retried request for reviews already saved", async () => {
      const review = reviewOf()
      expect((await postReviews([review])).status).toBe(200)
      await spendBudget(REVIEW_BUDGET.max - 1)

      expect((await postReviews([review])).status).toBe(200)
      expect(await savedReviews()).toHaveLength(1)
    })

    it("limits only the learner who spent it, until the day is over", async () => {
      await spendBudget(REVIEW_BUDGET.max)

      expect((await postReview(VIEWER_ID)).status).toBe(429)
      expect((await postReview(AUTHOR_ID)).status).toBe(200)

      vi.setSystemTime(now.getTime() + REVIEW_BUDGET.windowSeconds * 1000)
      expect((await postReview(VIEWER_ID)).status).toBe(200)
    })
  })

  it("refuses a learner's request past the minute's limit, and only theirs", async () => {
    const { max } = REVIEW_LIMITS.perLearner
    for (let attempt = 0; attempt < max; attempt += 1) {
      expect((await postReview(VIEWER_ID)).status).toBe(200)
    }

    const refused = await postReview(VIEWER_ID)
    expect(refused.status).toBe(429)
    expect(apiErrorSchema.parse(await refused.json())).toEqual({
      error: { code: "RATE_LIMITED" },
    })
    expect((await postReview(AUTHOR_ID)).status).toBe(200)

    vi.setSystemTime(now.getTime() + 60_000)
    expect((await postReview(VIEWER_ID)).status).toBe(200)
    // Over 60 real requests: slow when every package's tests run at once.
  }, 30_000)
})

describe("reading a learner's data", () => {
  beforeEach(async () => {
    await addUsers(api.db)
    await addPublishedCourse(api.db, "spanish", 1)
    await addEnrollment(api.db, "spanish")
  })

  const reads = [
    "/api/courses",
    "/api/history",
    "/api/courses/spanish/study",
  ] as const

  /** Spends all but `left` of a learner's reads this minute. */
  async function spendReads(left: number): Promise<void> {
    await consume(
      api.db,
      learnerKey("reads", VIEWER_ID),
      READ_LIMIT,
      Date.now(),
      READ_LIMIT.max - left
    )
  }

  it("counts the dashboard, history and study routes together", async () => {
    await spendReads(reads.length)

    for (const path of reads) {
      expect((await api.request(path)).status).toBe(200)
    }
    for (const path of reads) {
      const refused = await api.request(path)
      expect(refused.status).toBe(429)
      expect(refused.headers.get("Retry-After")).toBe("60")
      expect(apiErrorSchema.parse(await refused.json())).toEqual({
        error: { code: "RATE_LIMITED" },
      })
    }
  })

  it("limits only the learner who read, until the minute is over", async () => {
    await spendReads(0)

    expect((await api.request("/api/courses")).status).toBe(429)
    expect((await api.request("/api/courses", {}, AUTHOR_ID)).status).toBe(200)

    vi.setSystemTime(now.getTime() + 60_000)
    expect((await api.request("/api/courses")).status).toBe(200)
  })

  it("leaves room for a fast learner: each saved review refetches two reads", () => {
    expect(READ_LIMIT.max).toBeGreaterThanOrEqual(
      2 * REVIEW_LIMITS.perLearner.max
    )
  })
})

describe("every route with a learner's data", () => {
  // Public routes count per address (the catalog) or hold no learner data.
  const PUBLIC = /^\/api\/(?:health|auth\/|catalog(?:\/|$))/
  // Every per-learner count the API keeps. A new one belongs here.
  const LEARNER_COUNTS = [
    "reads",
    "reviews",
    "reviews-daily",
    "enrollment",
    "feedback",
    "settings",
    "course-settings",
  ]

  const learnerRoutes = [
    ...new Set(
      apiApp.routes
        .filter(({ method, path }) => method !== "ALL" && !PUBLIC.test(path))
        .map(
          ({ method, path }) => `${method} ${path.replace(/:\w+/g, "spanish")}`
        )
    ),
  ]

  beforeEach(async () => {
    await addUsers(api.db)
    await addPublishedCourse(api.db, "spanish", 1)
    // Every count is spent, for this minute and this day.
    await api.db.insert(requestCounts).values(
      LEARNER_COUNTS.map((route) => ({
        key: learnerKey(route, VIEWER_ID),
        count: 1_000_000,
        windowStart: Date.now(),
      }))
    )
  })

  it("finds the routes to check", () => {
    // If a refactor hid the routes, the test below would pass with none.
    expect(learnerRoutes).toEqual(
      expect.arrayContaining([
        "GET /api/courses",
        "GET /api/courses/spanish/study",
        "GET /api/history",
        "POST /api/reviews",
        "POST /api/feedback",
        "GET /api/settings",
        "PUT /api/settings",
        "GET /api/courses/spanish/settings",
        "PUT /api/courses/spanish/settings",
      ])
    )
  })

  it.each(learnerRoutes)(
    "%s answers RATE_LIMITED once the learner's limits are spent",
    async (route) => {
      const [method = "GET", path = ""] = route.split(" ")
      const review: ReviewSubmission = {
        reviewId: crypto.randomUUID(),
        cardId: "spanish-1",
        outcome: "got_it",
        exercise: "meaning-typed",
        reviewedAt: new Date().toISOString(),
        durationMs: 3_000,
        spelling: null,
      }
      const res = await api.request(
        path,
        method === "GET"
          ? {}
          : {
              method,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reviews: [review] }),
            }
      )

      expect(res.status).toBe(429)
    }
  )
})
