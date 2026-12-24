import {
  updateLearnerSettingsRequestSchema,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
import { Hono } from "hono"

import { database } from "../db/client"
import { readSettings, saveSettings } from "../db/settings"
import type { AppEnv } from "../env"
import { errorResponse } from "../lib/errors"
import { limitReads, limitRequests } from "../lib/rate-limit"
import { validate } from "../lib/validate"
import { requireViewer, viewerId } from "../lib/viewer"

/** Mounted at `/api/settings`. The viewer's Learning Settings (#249). */
export const settingsRoutes = new Hono<AppEnv>()

settingsRoutes.use(requireViewer)

/**
 * The page saves on every change, so a learner trying each choice sends a few
 * at once. An address allows a classroom of them behind one network.
 */
export const SETTINGS_LIMITS = {
  perLearner: { windowSeconds: 60, max: 30 },
  perAddress: { windowSeconds: 60, max: 600 },
}

settingsRoutes.get("/", limitReads, async (c) => {
  const body: LearnerSettings = await readSettings(
    database(c.env.DB),
    viewerId(c)
  )
  return c.json(body)
})

settingsRoutes.put(
  "/",
  limitRequests("settings", SETTINGS_LIMITS),
  validate("json", updateLearnerSettingsRequestSchema),
  async (c) => {
    const userId = viewerId(c)
    const { learnerId, ...settings } = c.req.valid("json")
    // Chosen on a page that showed someone else's settings: never saved over
    // this learner's, as with reviews (routes/reviews.ts).
    if (learnerId !== undefined && learnerId !== userId) {
      return errorResponse(c, "UNAUTHORIZED")
    }
    await saveSettings(database(c.env.DB), userId, settings, new Date())
    const body: LearnerSettings = settings
    return c.json(body)
  }
)
