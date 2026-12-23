import { sameMeaningTerms } from "@workspace/core/answer/same-meaning"
import { choiceDistractors } from "@workspace/core/study/choice"
import { createProgress } from "@workspace/core/srs/progress"
import {
  isSeen,
  sessionCards,
  summarizeCourseProgress,
  type DailyNewWords,
} from "@workspace/core/study/course-progress"
import {
  localDate,
  newWordsStartedOn,
  todayWindowStart,
} from "@workspace/core/study/history"
import {
  coursesQuerySchema,
  type CoursesResponse,
} from "@workspace/schemas/api/courses"
import {
  enrollmentParamsSchema,
  type Enrollment,
} from "@workspace/schemas/api/enrollment"
import {
  CHOICE_DISTRACTOR_POOL,
  MAX_SESSION_CARDS,
  studyParamsSchema,
  studyQuerySchema,
  type StudySession,
} from "@workspace/schemas/api/study"
import { withCourseSettings } from "@workspace/schemas/api/course-settings"
import { CARD_TEXT_LIMITS } from "@workspace/schemas/content/card"
import { Hono } from "hono"

import { database, type Database } from "../db/client"
import {
  addedCardCounts,
  cardMeaningsInOrder,
  cardsById,
  findPublishedCourse,
  findStudyableCourse,
  listAddedCourses,
} from "../db/content"
import { addToDashboard, removeFromDashboard } from "../db/enrollments"
import {
  courseProgress,
  progressByCourse,
  progressForCards,
} from "../db/progress"
import { spellingProgress } from "../db/schema"
import { firstSightingsSince } from "../db/reviews"
import { courseSettingsByCourse } from "../db/course-settings"
import { readSettings } from "../db/settings"
import type { AppEnv } from "../env"
import { errorResponse } from "../lib/errors"
import { limitReads, limitRequests } from "../lib/rate-limit"
import { validate } from "../lib/validate"
import { requireViewer, viewerId } from "../lib/viewer"
import { courseSettingsRoutes } from "./course-settings"

/** Mounted at `/api/courses`. */
export const courseRoutes = new Hono<AppEnv>()

// Every route here is one learner's data, so each needs a session.
courseRoutes.use(requireViewer)

courseRoutes.route("/:courseId/settings", courseSettingsRoutes)

/**
 * The viewer's new words a day, a course's own if they changed it (#315), and the words they met for the first
 * time today, where they are. The dashboard's counts and a learn session read the same answer, so they agree.
 */
async function dailyNewWords(
  db: Database,
  userId: string,
  now: Date,
  timeZone: string
): Promise<(courseId: string) => DailyNewWords> {
  const [firstSightings, settings, settingsFor] = await Promise.all([
    firstSightingsSince(db, userId, todayWindowStart(now)),
    readSettings(db, userId),
    courseSettingsByCourse(db, userId),
  ])
  const startedToday = newWordsStartedOn(
    firstSightings,
    localDate(now, timeZone),
    timeZone
  )
  return (courseId) => ({
    newStartedToday: startedToday.get(courseId) ?? 0,
    dailyLimit: withCourseSettings(settings, settingsFor(courseId))
      .newWordsPerDay,
  })
}

// The courses the viewer added, with where they stand in each: the dashboard.
courseRoutes.get(
  "/",
  limitReads,
  validate("query", coursesQuerySchema),
  async (c) => {
    const db = database(c.env.DB)
    const now = new Date()
    const userId = viewerId(c)
    const { timeZone } = c.req.valid("query")

    const [courses, cardCounts, progress, dailyFor] = await Promise.all([
      listAddedCourses(db, userId),
      addedCardCounts(db, userId),
      progressByCourse(db, userId),
      dailyNewWords(db, userId, now, timeZone),
    ])

    const body: CoursesResponse = {
      courses: courses.map((course) => ({
        ...course,
        ...summarizeCourseProgress(
          cardCounts.get(course.courseId) ?? 0,
          progress.get(course.courseId) ?? [],
          now,
          dailyFor(course.courseId)
        ),
      })),
    }
    return c.json(body)
  }
)

// One session's cards for a course: ?mode=review (default), learn or practice.
courseRoutes.get(
  "/:courseId/study",
  limitReads,
  validate("param", studyParamsSchema),
  validate("query", studyQuerySchema),
  async (c) => {
    const db = database(c.env.DB)
    const now = new Date()
    const { courseId } = c.req.valid("param")
    const { mode, extra, timeZone } = c.req.valid("query")
    const userId = viewerId(c)

    // A draft the viewer never added answers NOT_FOUND, like no course at all.
    const course = await findStudyableCourse(db, userId, courseId)
    if (course === null) return errorResponse(c, "NOT_FOUND")

    // Choose from ids and progress alone, then load only the chosen cards'
    // content, so a 1,000-word course costs what a 10-word session needs.
    const learning = mode === "learn"
    const [meanings, saved, daily] = await Promise.all([
      cardMeaningsInOrder(db, courseId),
      courseProgress(db, userId, courseId),
      // Only a learn session counts new words.
      learning
        ? dailyNewWords(db, userId, now, timeZone).then((dailyFor) =>
            dailyFor(courseId)
          )
        : {},
    ])
    const savedByCard = new Map(saved.map((card) => [card.cardId, card]))
    const inOrder = meanings.map(({ cardId }) => ({
      // No saved progress means the viewer has never seen the card.
      progress: savedByCard.get(cardId) ?? createProgress(cardId, now),
    }))
    const chosen = sessionCards(
      inOrder,
      mode,
      { now, extra, ...daily }
      // Learn is already bounded by the daily limit and `extra`.
    ).slice(0, learning ? undefined : MAX_SESSION_CARDS)

    // Only a word in review can be asked for by its meaning, so only its spelling matters (#147).
    const inReview = chosen
      .filter(({ progress }) => progress.state === "review")
      .map(({ progress }) => progress.cardId)
    const [content, spelled] = await Promise.all([
      cardsById(
        db,
        chosen.map(({ progress }) => progress.cardId)
      ),
      inReview.length === 0
        ? []
        : progressForCards(db, userId, inReview, spellingProgress),
    ])
    const spellingByCard = new Map(spelled.map((card) => [card.cardId, card]))
    // Words a card asking for the word also accepts: estar on ser's "to be".
    const sameMeaning = sameMeaningTerms(meanings)
    // Only a word in review can be tested by choice (#137).
    const distractors = choiceDistractors(
      meanings,
      inReview,
      CHOICE_DISTRACTOR_POOL
    )
    const unseen = learning
      ? inOrder.filter(({ progress }) => !isSeen(progress)).length
      : 0
    const body: StudySession = {
      course,
      mode,
      newLeft: Math.max(0, unseen - chosen.length),
      cards: chosen.flatMap(({ progress }) => {
        const card = content.get(progress.cardId)
        if (card === undefined) return []
        const others = sameMeaning.get(progress.cardId) ?? []
        const spelling = spellingByCard.get(progress.cardId)
        const choice = distractors.get(progress.cardId)
        return [
          {
            ...card,
            progress,
            ...(others.length > 0 && {
              sameMeaning: others.slice(0, CARD_TEXT_LIMITS.answers),
            }),
            ...(spelling !== undefined && { spelling }),
            ...(choice !== undefined && {
              distractors: {
                meanings: [...choice.meanings],
                terms: [...choice.terms],
              },
            }),
          },
        ]
      }),
    }
    return c.json(body)
  }
)

/**
 * Adding and removing are one tap each, so a learner never needs many. An
 * address allows a classroom of them behind one network.
 */
export const ENROLLMENT_LIMITS = {
  perLearner: { windowSeconds: 60, max: 60 },
  perAddress: { windowSeconds: 60, max: 1_200 },
}

courseRoutes.use(
  "/:courseId/enrollment",
  limitRequests("enrollment", ENROLLMENT_LIMITS)
)

// Adds a published course to the viewer's dashboard. Safe to repeat.
courseRoutes.put(
  "/:courseId/enrollment",
  validate("param", enrollmentParamsSchema),
  async (c) => {
    const db = database(c.env.DB)
    const { courseId } = c.req.valid("param")

    // A draft can't be added, the same as a course that does not exist.
    const course = await findPublishedCourse(db, courseId)
    if (course === null) return errorResponse(c, "NOT_FOUND")

    const addedAt = await addToDashboard(db, viewerId(c), courseId, new Date())
    const body: Enrollment = {
      courseId,
      added: true,
      addedAt: addedAt.toISOString(),
    }
    return c.json(body)
  }
)

// Takes a course off the viewer's dashboard and keeps their progress.
courseRoutes.delete(
  "/:courseId/enrollment",
  validate("param", enrollmentParamsSchema),
  async (c) => {
    const db = database(c.env.DB)
    const { courseId } = c.req.valid("param")

    const userId = viewerId(c)
    // A course unpublished later can still go. A draft the viewer never
    // added answers like one that does not exist, so a guess learns nothing.
    const course = await findStudyableCourse(db, userId, courseId)
    if (course === null) return errorResponse(c, "NOT_FOUND")

    await removeFromDashboard(db, userId, courseId)
    const body: Enrollment = { courseId, added: false, addedAt: null }
    return c.json(body)
  }
)
