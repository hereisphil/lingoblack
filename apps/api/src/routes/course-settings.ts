import {
  courseSettingsParamsSchema,
  updateCourseSettingsRequestSchema,
  type CourseSettings,
} from "@workspace/schemas/api/course-settings"
import { Hono } from "hono"

import { database } from "../db/client"
import { findStudyableCourse } from "../db/content"
import { readCourseSettings, saveCourseSettings } from "../db/course-settings"
import type { AppEnv } from "../env"
import { errorResponse } from "../lib/errors"
import { limitReads, limitRequests } from "../lib/rate-limit"
import { validate } from "../lib/validate"
import { viewerId } from "../lib/viewer"

/**
 * Mounted at `/api/courses/:courseId/settings`, behind `courseRoutes`' `requireViewer`.
 * What the viewer changed for one course (#315).
 */
export const courseSettingsRoutes = new Hono<AppEnv>()

/** Saved on every change, as Learning Settings are (`SETTINGS_LIMITS`). */
export const COURSE_SETTINGS_LIMITS = {
  perLearner: { windowSeconds: 60, max: 30 },
  perAddress: { windowSeconds: 60, max: 600 },
}

courseSettingsRoutes.get(
  "/",
  limitReads,
  validate("param", courseSettingsParamsSchema),
  async (c) => {
    const db = database(c.env.DB)
    const userId = viewerId(c)
    const { courseId } = c.req.valid("param")
    // A draft the viewer never added answers NOT_FOUND, like no course at all.
    if ((await findStudyableCourse(db, userId, courseId)) === null) {
      return errorResponse(c, "NOT_FOUND")
    }
    const body: CourseSettings = await readCourseSettings(db, userId, courseId)
    return c.json(body)
  }
)

courseSettingsRoutes.put(
  "/",
  limitRequests("course-settings", COURSE_SETTINGS_LIMITS),
  validate("param", courseSettingsParamsSchema),
  validate("json", updateCourseSettingsRequestSchema),
  async (c) => {
    const db = database(c.env.DB)
    const userId = viewerId(c)
    const { courseId } = c.req.valid("param")
    const { learnerId, ...settings } = c.req.valid("json")
    // Chosen on a page that showed someone else's settings, as in `PUT /api/settings`.
    if (learnerId !== undefined && learnerId !== userId) {
      return errorResponse(c, "UNAUTHORIZED")
    }
    if ((await findStudyableCourse(db, userId, courseId)) === null) {
      return errorResponse(c, "NOT_FOUND")
    }
    await saveCourseSettings(db, userId, courseId, settings, new Date())
    const body: CourseSettings = settings
    return c.json(body)
  }
)
