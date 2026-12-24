import {
  sampleMnemonicSchema,
  type SampleMnemonic,
  type SampleWord,
} from "@workspace/schemas/api/catalog"
import {
  cardSchema,
  type Card,
  type PartOfSpeech,
} from "@workspace/schemas/content/card"
import type { Course } from "@workspace/schemas/content/course"
import {
  mnemonicSchema,
  type Mnemonic,
} from "@workspace/schemas/content/mnemonic"
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  or,
  type SQL,
} from "drizzle-orm"

import { idGroups, type Database } from "./client"
import { cards, courses, enrollments, mnemonics, users } from "./schema"

/**
 * Reads courses, cards and mnemonics as `@workspace/schemas` shapes, each card
 * with its mnemonics nested and sorted, ready to show.
 */

type CourseRow = typeof courses.$inferSelect
type CardRow = typeof cards.$inferSelect
type MnemonicRow = typeof mnemonics.$inferSelect

type Schema<T> = {
  safeParse: (
    value: unknown
  ) =>
    | { success: true; data: T }
    | { success: false; error: { issues: readonly Issue[] } }
}
type Issue = { path: readonly PropertyKey[]; code: string }

/**
 * A row as its schema allows, or `null`. A bad row is left out and logged by
 * id, with only the broken fields' names, so learner text never reaches a log.
 */
function checked<T>(
  schema: Schema<T>,
  value: unknown,
  label: string
): T | null {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  const broken = result.error.issues.map(
    (issue) => `${issue.path.map(String).join(".")} (${issue.code})`
  )
  console.error(`Left out ${label}: ${broken.join(", ")}`)
  return null
}

function courseFromRow(row: CourseRow): Course {
  return {
    courseId: row.id,
    title: row.title,
    learningLanguage: row.learningLanguage,
    answerLanguage: row.answerLanguage,
  }
}

function cardFromRow(row: CardRow, cardMnemonics: Mnemonic[]): Card | null {
  return checked(
    cardSchema,
    {
      cardId: row.id,
      term: row.term,
      partOfSpeech: row.partOfSpeech,
      // Left out, not null, for words and languages with no gender.
      ...(row.gender !== null && { gender: row.gender }),
      answers: row.answers,
      phonetic: row.phonetic,
      example: { text: row.exampleText, translation: row.exampleTranslation },
      mnemonics: cardMnemonics,
      ...(row.meaningImageSrc !== null &&
        row.meaningImageAlt !== null && {
          meaningImage: { src: row.meaningImageSrc, alt: row.meaningImageAlt },
        }),
      // Left out for the usual card, whose capitals matter (#147).
      ...(row.ignoreCase && { ignoreCase: true }),
    },
    `card ${row.id}`
  )
}

function mnemonicFromRow(
  row: MnemonicRow,
  authorName: string | null
): Mnemonic | null {
  return checked(
    mnemonicSchema,
    {
      mnemonicId: row.id,
      contentLocale: row.contentLocale,
      story: row.story,
      author: authorName === null ? null : { displayName: authorName },
      upvotes: row.upvotes,
      ...(row.imageSrc !== null &&
        row.imageAlt !== null && {
          image: { src: row.imageSrc, alt: row.imageAlt },
        }),
    },
    `mnemonic ${row.id}`
  )
}

/** The courses on a learner's dashboard: the ones they added (#174). */
export async function listAddedCourses(
  db: Database,
  userId: string
): Promise<Course[]> {
  const rows = await db
    .select({ course: courses })
    .from(courses)
    .innerJoin(enrollments, eq(enrollments.courseId, courses.id))
    .where(eq(enrollments.userId, userId))
    .orderBy(asc(courses.id))
  return rows.map((row) => courseFromRow(row.course))
}

/** A course the catalog lists, with the details a published course must have. */
export type PublishedCourse = Course & {
  description: string
  publishedAt: Date
  source: string
  license: string
  attribution: string | null
  /** The course this one comes after, in the same language (#179). */
  follows: string | null
}

/**
 * `null` for a draft. The triggers in 0008_published_courses.sql keep a
 * published row complete; the checks here only narrow the types.
 */
function publishedFromRow(row: CourseRow): PublishedCourse | null {
  const { description, publishedAt, source, license } = row
  if (
    publishedAt === null ||
    description === null ||
    source === null ||
    license === null
  ) {
    return null
  }
  return {
    ...courseFromRow(row),
    description,
    publishedAt,
    source,
    license,
    attribution: row.attribution,
    follows: row.follows,
  }
}

/** Every published course, by title. Drafts are left out. */
export async function listPublishedCourses(
  db: Database
): Promise<PublishedCourse[]> {
  const rows = await db
    .select()
    .from(courses)
    .where(isNotNull(courses.publishedAt))
    .orderBy(asc(courses.title), asc(courses.id))
  return rows.flatMap((row) => publishedFromRow(row) ?? [])
}

/** A published course, or `null` for a draft or a course that does not exist. */
export async function findPublishedCourse(
  db: Database,
  courseId: string
): Promise<PublishedCourse | null> {
  const [row] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, courseId), isNotNull(courses.publishedAt)))
    .limit(1)
  return row === undefined ? null : publishedFromRow(row)
}

/** Joins this learner's own enrollment, if any, onto each course row. */
function ownEnrollment(userId: string): SQL | undefined {
  return and(
    eq(enrollments.courseId, courses.id),
    eq(enrollments.userId, userId)
  )
}

/**
 * Who may study a course: anyone once it is published, and a learner who
 * added it before it became a draft. Needs `ownEnrollment` joined.
 */
function studyable(): SQL | undefined {
  return or(isNotNull(courses.publishedAt), isNotNull(enrollments.userId))
}

/**
 * A course this learner may study, or `null`. A draft they never added answers
 * `null`, the same as a course that does not exist, as on the catalog.
 */
export async function findStudyableCourse(
  db: Database,
  userId: string,
  courseId: string
): Promise<Course | null> {
  const [row] = await db
    .select({ course: courses })
    .from(courses)
    .leftJoin(enrollments, ownEnrollment(userId))
    .where(and(eq(courses.id, courseId), studyable()))
    .limit(1)
  return row === undefined ? null : courseFromRow(row.course)
}

/** Cards per published course, for the catalog. Never counts a draft (#178). */
export async function publishedCardCounts(
  db: Database
): Promise<Map<string, number>> {
  const rows = await db
    .select({ courseId: cards.courseId, total: count() })
    .from(cards)
    // A subquery, not a join: with a join SQLite read every card's index entry,
    // drafts' included. This reads the published courses' only.
    .where(
      inArray(
        cards.courseId,
        db
          .select({ id: courses.id })
          .from(courses)
          .where(isNotNull(courses.publishedAt))
      )
    )
    .groupBy(cards.courseId)
  return new Map(rows.map((row) => [row.courseId, row.total]))
}

/** Cards per course this learner added, for the dashboard, drafts they kept included. */
export async function addedCardCounts(
  db: Database,
  userId: string
): Promise<Map<string, number>> {
  const rows = await db
    .select({ courseId: cards.courseId, total: count() })
    .from(cards)
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.courseId, cards.courseId),
        eq(enrollments.userId, userId)
      )
    )
    .groupBy(cards.courseId)
  return new Map(rows.map((row) => [row.courseId, row.total]))
}

/**
 * A course's first `limit` words, in course order, each with its most upvoted story, or `null`
 * while it has none. Content only: a story comes without its author and votes (#385).
 */
export async function firstWords(
  db: Database,
  courseId: string,
  limit: number
): Promise<SampleWord[]> {
  const rows = await db
    .select()
    .from(cards)
    .where(eq(cards.courseId, courseId))
    .orderBy(asc(cards.position))
    .limit(limit)
  const stories =
    rows.length === 0
      ? []
      : await db
          .select({
            cardId: mnemonics.cardId,
            contentLocale: mnemonics.contentLocale,
            story: mnemonics.story,
            imageSrc: mnemonics.imageSrc,
            imageAlt: mnemonics.imageAlt,
          })
          .from(mnemonics)
          .where(
            inArray(
              mnemonics.cardId,
              rows.map((row) => row.id)
            )
          )
          // The order a card lists its mnemonics in (`cardsById`).
          .orderBy(desc(mnemonics.upvotes), asc(mnemonics.id))
  const topByCard = new Map<string, SampleMnemonic | null>()
  for (const { cardId, imageSrc, imageAlt, ...story } of stories) {
    if (topByCard.has(cardId)) continue
    topByCard.set(
      cardId,
      checked(
        sampleMnemonicSchema,
        {
          ...story,
          ...(imageSrc !== null &&
            imageAlt !== null && { image: { src: imageSrc, alt: imageAlt } }),
        },
        `story for ${cardId}`
      )
    )
  }
  return rows.flatMap((row) => {
    const card = cardFromRow(row, [])
    if (card === null) return []
    // Its stories go as the one below, never as a card's list with authors and votes.
    const { mnemonics: _stories, ...content } = card
    return { ...content, mnemonic: topByCard.get(card.cardId) ?? null }
  })
}

/**
 * A course's cards in the order new words are introduced, with only what choosing a session and
 * finding words of the same meaning (#247) and wrong options (#137) need, so a 1,000-word course stays cheap.
 */
export async function cardMeaningsInOrder(
  db: Database,
  courseId: string
): Promise<
  {
    cardId: string
    term: string
    answers: string[]
    partOfSpeech: PartOfSpeech
  }[]
> {
  const rows = await db
    .select({
      id: cards.id,
      term: cards.term,
      answers: cards.answers,
      partOfSpeech: cards.partOfSpeech,
    })
    .from(cards)
    .where(eq(cards.courseId, courseId))
    .orderBy(asc(cards.position))
  return rows.map((row) => ({
    cardId: row.id,
    term: row.term,
    answers: row.answers,
    partOfSpeech: row.partOfSpeech,
  }))
}

/**
 * Each card's course, by card id, for cards this learner may study. A card that
 * does not exist and a card in a draft they never added are both absent.
 */
export async function studyableCourseIdsByCard(
  db: Database,
  userId: string,
  cardIds: readonly string[]
): Promise<Map<string, string>> {
  const groups = await Promise.all(
    idGroups(cardIds).map((ids) =>
      db
        .select({ id: cards.id, courseId: cards.courseId })
        .from(cards)
        .innerJoin(courses, eq(courses.id, cards.courseId))
        .leftJoin(enrollments, ownEnrollment(userId))
        .where(and(inArray(cards.id, ids), studyable()))
    )
  )
  return new Map(groups.flat().map((row) => [row.id, row.courseId]))
}

/**
 * Full cards by id, each with its mnemonics, most upvoted first. Ids that do
 * not exist, and cards their schema refuses, are absent from the map.
 */
export async function cardsById(
  db: Database,
  cardIds: readonly string[]
): Promise<Map<string, Card>> {
  const groups = idGroups(cardIds)
  const [cardRows, mnemonicRows] = await Promise.all([
    Promise.all(
      groups.map((ids) => db.select().from(cards).where(inArray(cards.id, ids)))
    ),
    Promise.all(
      groups.map((ids) =>
        db
          .select({ mnemonic: mnemonics, authorName: users.name })
          .from(mnemonics)
          // A left join keeps a mnemonic whose author has left.
          .leftJoin(users, eq(users.id, mnemonics.authorId))
          .where(inArray(mnemonics.cardId, ids))
          // The id breaks ties, so the order never changes between requests.
          .orderBy(desc(mnemonics.upvotes), asc(mnemonics.id))
      )
    ),
  ])

  const mnemonicsByCard = new Map<string, Mnemonic[]>()
  for (const { mnemonic, authorName } of mnemonicRows.flat()) {
    const checkedMnemonic = mnemonicFromRow(mnemonic, authorName)
    if (checkedMnemonic === null) continue
    const list = mnemonicsByCard.get(mnemonic.cardId) ?? []
    list.push(checkedMnemonic)
    mnemonicsByCard.set(mnemonic.cardId, list)
  }

  return new Map(
    cardRows.flat().flatMap((row) => {
      const card = cardFromRow(row, mnemonicsByCard.get(row.id) ?? [])
      return card === null ? [] : [[row.id, card] as const]
    })
  )
}
