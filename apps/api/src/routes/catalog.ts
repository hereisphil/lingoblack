import { sameMeaningTerms } from "@workspace/core/answer/same-meaning"
import {
  catalogParamsSchema,
  SAMPLE_WORD_COUNT,
  type CatalogCourseDetail,
  type CatalogResponse,
} from "@workspace/schemas/api/catalog"
import { CARD_TEXT_LIMITS } from "@workspace/schemas/content/card"
import { Hono } from "hono"

import { database } from "../db/client"
import {
  cardMeaningsInOrder,
  findPublishedCourse,
  firstWords,
  listPublishedCourses,
  publishedCardCounts,
  type PublishedCourse,
} from "../db/content"
import { addedCourseIds, hasAdded } from "../db/enrollments"
import type { AppEnv } from "../env"
import { errorResponse } from "../lib/errors"
import { limitAddress } from "../lib/rate-limit"
import { validate } from "../lib/validate"
import { optionalViewer, optionalViewerId } from "../lib/viewer"

/**
 * Mounted at `/api/catalog`: the published courses anyone can browse (#174).
 * Public: a visitor gets the same answer as a learner, with nothing added.
 */
export const catalogRoutes = new Hono<AppEnv>()

/**
 * A page load is one request, so this leaves room for a classroom behind one
 * network. Anyone can call these routes, so the limit is per address alone.
 */
export const CATALOG_LIMIT = { windowSeconds: 60, max: 300 }

catalogRoutes.use(limitAddress("catalog", CATALOG_LIMIT))
catalogRoutes.use(optionalViewer)

/**
 * What the catalog shows of a course, whichever route sends it. `follows` is
 * sent only while the course it names is published, so a draft's id stays unsaid.
 */
function listed(
  course: PublishedCourse,
  wordCount: number,
  added: boolean,
  followsPublished: boolean
): CatalogResponse["courses"][number] {
  const { courseId, title, learningLanguage, answerLanguage, description } =
    course
  return {
    courseId,
    title,
    learningLanguage,
    answerLanguage,
    description,
    wordCount,
    added,
    follows: followsPublished ? course.follows : null,
  }
}

// Every published course, by title, and whether the viewer has added it.
catalogRoutes.get("/", async (c) => {
  const db = database(c.env.DB)
  const learner = optionalViewerId(c)
  const [courses, wordCounts, added] = await Promise.all([
    listPublishedCourses(db),
    publishedCardCounts(db),
    // A visitor has no dashboard, so nothing is added.
    learner === null ? new Set<string>() : addedCourseIds(db, learner),
  ])

  const published = new Set(courses.map((course) => course.courseId))
  const body: CatalogResponse = {
    courses: courses.map((course) =>
      listed(
        course,
        wordCounts.get(course.courseId) ?? 0,
        added.has(course.courseId),
        course.follows !== null && published.has(course.follows)
      )
    ),
  }
  return c.json(body)
})

// One published course's overview. A draft answers NOT_FOUND, like no course.
catalogRoutes.get(
  "/:courseId",
  validate("param", catalogParamsSchema),
  async (c) => {
    const db = database(c.env.DB)
    const { courseId } = c.req.valid("param")

    const course = await findPublishedCourse(db, courseId)
    if (course === null) return errorResponse(c, "NOT_FOUND")

    const learner = optionalViewerId(c)
    const [meanings, words, added, followed] = await Promise.all([
      // Every word's meanings: they count the words, and say which share a meaning.
      cardMeaningsInOrder(db, courseId),
      firstWords(db, courseId, SAMPLE_WORD_COUNT),
      learner === null ? false : hasAdded(db, learner, courseId),
      course.follows === null ? null : findPublishedCourse(db, course.follows),
    ])
    // What a study card carries, so a visitor's first round checks answers the same way (#385).
    const sameMeaning = sameMeaningTerms(meanings)
    const sampleWords = words.map((word) => {
      const others = sameMeaning.get(word.cardId) ?? []
      return others.length === 0
        ? word
        : { ...word, sameMeaning: others.slice(0, CARD_TEXT_LIMITS.answers) }
    })
    // Sign-up shows the first word's story beside the form, as text (#293).
    const firstWord = sampleWords[0]
    const firstStory =
      firstWord === undefined || firstWord.mnemonic === null
        ? null
        : {
            cardId: firstWord.cardId,
            contentLocale: firstWord.mnemonic.contentLocale,
            story: firstWord.mnemonic.story,
          }

    const body: CatalogCourseDetail = {
      ...listed(course, meanings.length, added, followed !== null),
      publishedAt: course.publishedAt.toISOString(),
      source: course.source,
      license: course.license,
      attribution: course.attribution,
      sampleWords,
      firstStory,
    }
    return c.json(body)
  }
)
