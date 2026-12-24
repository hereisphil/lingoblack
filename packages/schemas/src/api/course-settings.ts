import { z } from "zod"

import { idSchema } from "../content/id"
import {
  desiredRetentionSchema,
  newWordsPerDaySchema,
  savingLearnerIdSchema,
  type LearnerSettings,
} from "./settings"

/**
 * One learner's settings for one course (#315). Each is `null` until changed
 * there, and `null` follows their Learning Settings.
 */
export const courseSettingsSchema = z.object({
  newWordsPerDay: newWordsPerDaySchema.nullable(),
  autoPlay: z.boolean().nullable(),
  desiredRetention: desiredRetentionSchema.nullable(),
})

export type CourseSettings = z.infer<typeof courseSettingsSchema>

/** `/api/courses/:courseId/settings`. */
export const courseSettingsParamsSchema = z.object({
  courseId: idSchema,
})

/** The Learning Settings a course may change for itself. */
export type CourseSetting = keyof CourseSettings

export const COURSE_SETTINGS = courseSettingsSchema.keyof().options

/** A course nobody changed anything for: every setting follows Learning Settings. */
export const NO_COURSE_SETTINGS = {
  newWordsPerDay: null,
  autoPlay: null,
  desiredRetention: null,
} as const satisfies CourseSettings

/**
 * `PUT /api/courses/:courseId/settings`: every setting, every time, `null` to
 * follow Learning Settings again. A key the API does not know is refused.
 */
export const updateCourseSettingsRequestSchema = courseSettingsSchema
  .extend({ learnerId: savingLearnerIdSchema })
  .strict()

export type UpdateCourseSettingsRequest = z.infer<
  typeof updateCourseSettingsRequestSchema
>

/** What a course's settings change, laid over the learner's own. */
export function withCourseSettings(
  learner: LearnerSettings,
  course: CourseSettings
): LearnerSettings {
  return {
    ...learner,
    newWordsPerDay: course.newWordsPerDay ?? learner.newWordsPerDay,
    autoPlay: course.autoPlay ?? learner.autoPlay,
    desiredRetention: course.desiredRetention ?? learner.desiredRetention,
  }
}

/** How many settings this course changes for itself. */
export function changedCourseSettings(course: CourseSettings): number {
  return COURSE_SETTINGS.filter((key) => course[key] !== null).length
}
