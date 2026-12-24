import type { HealthResponse } from "@workspace/schemas/api/health"
import { Hono } from "hono"

import type { AppEnv } from "./env"
import { auth } from "./lib/auth"
import { AUTH_LIMIT, requireAuthRoute } from "./lib/auth-routes"
import { withBackground } from "./lib/background"
import { handleError, handleNotFound } from "./lib/errors"
import { limitAddress } from "./lib/rate-limit"
import { requireSameOrigin } from "./lib/same-origin"
import { limitBody } from "./lib/validate"
import { catalogRoutes } from "./routes/catalog"
import { courseRoutes } from "./routes/courses"
import { feedbackRoutes } from "./routes/feedback"
import { historyRoutes } from "./routes/history"
import { pulseRoutes } from "./routes/pulse"
import { reviewRoutes } from "./routes/reviews"
import { settingsRoutes } from "./routes/settings"

/**
 * The LingoBlack API. Every route lives under `/api`, so the same paths work behind
 * the Vite dev proxy and on a same-origin deploy, with no path rewriting.
 */
export const app = new Hono<AppEnv>().basePath("/api")

app.notFound(handleNotFound)
app.onError(handleError)

// Answers are one learner's data and change with every review, so nothing
// between the Worker and the app may keep a copy.
app.use(async (c, next) => {
  await next()
  c.header("Cache-Control", "no-store")
})

app.use(requireSameOrigin)

// Liveness only: the Worker is up and routing. It does not touch the database.
app.get("/health", (c) => {
  const body: HealthResponse = { status: "ok" }
  return c.json(body)
})

// Better Auth owns everything under /api/auth: sign-up, sign-in, sign out.
// Emails go out after the answer, on the request's `waitUntil` (#175).
app.on(
  ["GET", "POST"],
  "/auth/*",
  // First, in this order (#395): an unused path answers 404, the request
  // counts against its address, and a body over the limit is refused.
  requireAuthRoute,
  limitAddress("auth", AUTH_LIMIT),
  limitBody,
  (c) =>
    withBackground(
      (task) => {
        c.executionCtx.waitUntil(task)
      },
      () => auth(c.env).handler(c.req.raw)
    )
)

app.route("/catalog", catalogRoutes)
app.route("/courses", courseRoutes)
app.route("/reviews", reviewRoutes)
app.route("/history", historyRoutes)
app.route("/feedback", feedbackRoutes)
app.route("/settings", settingsRoutes)
// Cookieless PostHog (#211): first-party proxy, no database.
app.route("/pulse", pulseRoutes)
