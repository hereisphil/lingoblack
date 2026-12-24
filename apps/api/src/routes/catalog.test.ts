/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { defaultOutcome } from "@workspace/core/study/timing"
import { createProgress } from "@workspace/core/srs/progress"
import { pickExercise } from "@workspace/core/study/exercise"
import {
  sessionAttempt,
  sessionReducer,
  startLearnSession,
  type SessionState,
} from "@workspace/core/study/session-reducer"
import {
  SAMPLE_WORD_COUNT,
  catalogCourseDetailSchema,
  catalogResponseSchema,
  type CatalogCourseDetail,
  type CatalogResponse,
} from "@workspace/schemas/api/catalog"
import { apiErrorSchema } from "@workspace/schemas/api/error"
import { studyCardSchema } from "@workspace/schemas/api/study"
import { courseFileSchema } from "@workspace/schemas/content/course-file"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { cards, requestCounts } from "../db/schema"
import {
  AUTHOR_ID,
  addCourse,
  addEnrollment,
  addMnemonic,
  addProgress,
  addUsers,
  publishCourse,
  startTestApi,
  type TestApi,
} from "../db/test-d1"
import { apiRoot } from "../db/test-database"
import { importStatements } from "../import/course-import"
import { CATALOG_LIMIT } from "./catalog"

let api: TestApi

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  await api.reset()
  await addUsers(api.db)
})

/** A sample word as it is sent, before any schema reads it. */
type SampleWordBody = { mnemonic: object | null }

/** A request with no session: someone who has not signed in. */
const VISITOR = null

/** As the viewer by default. Pass `VISITOR` to ask without a session. */
async function getCatalog(
  as?: typeof VISITOR
): Promise<CatalogResponse["courses"]> {
  const res = await api.request("/api/catalog", {}, as)
  expect(res.status).toBe(200)
  return catalogResponseSchema.parse(await res.json()).courses
}

async function getOverview(
  courseId: string,
  as?: typeof VISITOR
): Promise<CatalogCourseDetail> {
  const res = await api.request(`/api/catalog/${courseId}`, {}, as)
  expect(res.status).toBe(200)
  return catalogCourseDetailSchema.parse(await res.json())
}

async function expectError(
  res: Response,
  status: number,
  code: string
): Promise<void> {
  expect(res.status).toBe(status)
  expect(apiErrorSchema.parse(await res.json())).toEqual({ error: { code } })
}

describe("GET /api/catalog", () => {
  it("answers an empty list when nothing is published", async () => {
    await addCourse(api.db, "draft", 3)

    expect(await getCatalog()).toEqual([])
  })

  it("lists published courses by title, with their word counts", async () => {
    await addCourse(api.db, "spanish", 3)
    await addCourse(api.db, "french", 2)
    await addCourse(api.db, "draft", 1)
    await publishCourse(api.db, "spanish", { title: "Spanish Basics" })
    await publishCourse(api.db, "french", {
      title: "French Basics",
      follows: "spanish",
    })

    expect(await getCatalog()).toEqual([
      {
        courseId: "french",
        title: "French Basics",
        learningLanguage: "es",
        answerLanguage: "en",
        description: "Words for french.",
        wordCount: 2,
        added: false,
        follows: "spanish",
      },
      {
        courseId: "spanish",
        title: "Spanish Basics",
        learningLanguage: "es",
        answerLanguage: "en",
        description: "Words for spanish.",
        wordCount: 3,
        added: false,
        follows: null,
      },
    ])
  })

  it("says which course one follows only while that course is published", async () => {
    for (const courseId of ["spanish", "french", "draft"]) {
      await addCourse(api.db, courseId, 1)
    }
    await publishCourse(api.db, "spanish", { follows: "draft" })
    await publishCourse(api.db, "french", { follows: "never-imported" })

    expect((await getCatalog()).map((course) => course.follows)).toEqual([
      null,
      null,
    ])
    expect((await getOverview("spanish")).follows).toBeNull()

    await publishCourse(api.db, "draft")

    expect((await getOverview("spanish")).follows).toBe("draft")
  })

  it("marks only the courses the viewer added", async () => {
    for (const courseId of ["spanish", "french"]) {
      await addCourse(api.db, courseId, 1)
      await publishCourse(api.db, courseId)
    }
    await addEnrollment(api.db, "spanish")
    // Another learner's dashboard says nothing about the viewer's.
    await addEnrollment(api.db, "french", AUTHOR_ID)

    const added = (await getCatalog()).map(({ courseId, added }) => ({
      courseId,
      added,
    }))
    expect(added).toEqual([
      { courseId: "french", added: false },
      { courseId: "spanish", added: true },
    ])
  })

  it("shows a visitor the same courses, with none added", async () => {
    await addCourse(api.db, "spanish", 2)
    await addCourse(api.db, "draft", 1)
    await publishCourse(api.db, "spanish")
    await addEnrollment(api.db, "spanish")

    expect(await getCatalog(VISITOR)).toEqual([
      { ...(await getCatalog())[0], added: false },
    ])
  })

  it("refuses an address past the minute's limit", async () => {
    // Stands in for 300 requests: the count the limiter would have reached.
    const key = "lingoblack|catalog|address:local"
    await api.db.insert(requestCounts).values({
      key,
      count: CATALOG_LIMIT.max,
      windowStart: Date.now(),
    })

    const res = await api.request("/api/catalog", {}, VISITOR)

    expect(res.headers.get("Retry-After")).not.toBeNull()
    await expectError(res, 429, "RATE_LIMITED")
  })

  it("counts a published course with no words as zero", async () => {
    await addCourse(api.db, "empty", 0)
    await publishCourse(api.db, "empty")

    expect((await getCatalog())[0]?.wordCount).toBe(0)
  })
})

describe("GET /api/catalog/:courseId", () => {
  it("sends the overview: details, where the words came from, and a sample", async () => {
    await addCourse(api.db, "spanish", 7)
    await publishCourse(api.db, "spanish", {
      attribution: "Example sentences from Tatoeba, CC BY 2.0 FR",
    })

    const overview = await getOverview("spanish")

    expect(overview).toMatchObject({
      courseId: "spanish",
      description: "Words for spanish.",
      wordCount: 7,
      added: false,
      publishedAt: "2026-11-01T00:00:00.000Z",
      source: "Written for LingoBlack",
      license: "CC BY-SA 4.0",
      attribution: "Example sentences from Tatoeba, CC BY 2.0 FR",
    })
    expect(overview.sampleWords.map((word) => word.cardId)).toEqual([
      "spanish-1",
      "spanish-2",
      "spanish-3",
      "spanish-4",
      "spanish-5",
    ])
  })

  it("sends each sample word with its example and its most upvoted story", async () => {
    await addCourse(api.db, "spanish", 2)
    await publishCourse(api.db, "spanish")
    await addMnemonic(api.db, { id: "mn-low", cardId: "spanish-1", upvotes: 1 })
    await addMnemonic(api.db, {
      id: "mn-top",
      cardId: "spanish-1",
      upvotes: 9,
      picture: true,
    })

    const res = await api.request("/api/catalog/spanish")
    const body = (await res.json()) as { sampleWords: unknown[] }

    expect(body.sampleWords).toEqual([
      {
        cardId: "spanish-1",
        term: "palabra 1",
        partOfSpeech: "noun",
        gender: "feminine",
        answers: ["word 1"],
        phonetic: "/paˈlaβɾa/",
        example: { text: "Una palabra.", translation: "A word." },
        // No id, author or votes: only the story's text and its picture.
        mnemonic: {
          contentLocale: "en",
          story: [
            { kind: "plain", text: "A " },
            { kind: "keyword", text: "pal" },
            { kind: "plain", text: " says a " },
            { kind: "term", text: "palabra" },
          ],
          image: { src: "/mnemonics/gato.svg", alt: "A cat at a gala." },
        },
      },
      {
        cardId: "spanish-2",
        term: "palabra 2",
        partOfSpeech: "noun",
        answers: ["word 2"],
        phonetic: "/paˈlaβɾa/",
        example: { text: "Una palabra.", translation: "A word." },
        mnemonic: null,
      },
    ])
  })

  it("sends a sample word's meaning picture, and whether its capitals matter (#385)", async () => {
    await addCourse(api.db, "spanish", 2)
    await publishCourse(api.db, "spanish")
    await api.db
      .update(cards)
      .set({
        meaningImageSrc: "/meaning-pictures/house.svg",
        meaningImageAlt: "A house",
        ignoreCase: true,
      })
      .where(eq(cards.id, "spanish-1"))

    const [first, second] = (await getOverview("spanish")).sampleWords

    expect(first).toMatchObject({
      meaningImage: { src: "/meaning-pictures/house.svg", alt: "A house" },
      ignoreCase: true,
    })
    expect(second).not.toHaveProperty("meaningImage")
    expect(second).not.toHaveProperty("ignoreCase")
  })

  it("sends the other words with a sample word's meaning, from the whole course (#385)", async () => {
    await addCourse(api.db, "spanish", 7)
    await publishCourse(api.db, "spanish")
    // The seventh word is past the sample, and means what the first does.
    await api.db
      .update(cards)
      .set({ answers: ["word 1"] })
      .where(eq(cards.id, "spanish-7"))

    const [first, second] = (await getOverview("spanish")).sampleWords

    expect(first?.sameMeaning).toEqual(["palabra 7"])
    expect(second).not.toHaveProperty("sameMeaning")
  })

  it("sends course content only: nothing about a learner, an author or votes (#385)", async () => {
    const [cardId] = await addCourse(api.db, "spanish", 1)
    await publishCourse(api.db, "spanish")
    await addEnrollment(api.db, "spanish")
    await addMnemonic(api.db, {
      id: "mn-top",
      cardId: "spanish-1",
      upvotes: 9,
      picture: true,
    })
    // The viewer has studied the word: none of that is the catalog's to send.
    await addProgress(api.db, [
      createProgress(cardId ?? "", new Date("2026-11-02T00:00:00.000Z")),
    ])

    const res = await api.request("/api/catalog/spanish")
    const text = await res.text()
    const [word] = (JSON.parse(text) as { sampleWords: SampleWordBody[] })
      .sampleWords

    expect(Object.keys(word ?? {}).sort()).toEqual([
      "answers",
      "cardId",
      "example",
      "gender",
      "mnemonic",
      "partOfSpeech",
      "phonetic",
      "term",
    ])
    expect(Object.keys(word?.mnemonic ?? {}).sort()).toEqual([
      "contentLocale",
      "image",
      "story",
    ])
    // The story's author, by name or by id.
    expect(text).not.toContain("lucia_m")
    expect(text).not.toContain(AUTHOR_ID)
  })

  it("sends the first word's most upvoted story, as text", async () => {
    await addCourse(api.db, "spanish", 2)
    await publishCourse(api.db, "spanish")
    await addMnemonic(api.db, { id: "mn-low", cardId: "spanish-1", upvotes: 1 })
    await addMnemonic(api.db, {
      id: "mn-top",
      cardId: "spanish-1",
      upvotes: 9,
      picture: true,
    })
    // The second word's story stays with the second word.
    await addMnemonic(api.db, { id: "mn-2", cardId: "spanish-2", upvotes: 50 })

    const res = await api.request("/api/catalog/spanish", {}, VISITOR)
    const body = (await res.json()) as { firstStory: unknown }

    // No author, votes or picture: only what sign-up shows.
    expect(body.firstStory).not.toHaveProperty("image")
    expect(body.firstStory).toEqual({
      cardId: "spanish-1",
      contentLocale: "en",
      story: [
        { kind: "plain", text: "A " },
        { kind: "keyword", text: "pal" },
        { kind: "plain", text: " says a " },
        { kind: "term", text: "palabra" },
      ],
    })
  })

  it("sends no story while the first word has none", async () => {
    await addCourse(api.db, "spanish", 2)
    await publishCourse(api.db, "spanish")
    await addMnemonic(api.db, { id: "mn-2", cardId: "spanish-2", upvotes: 5 })

    expect((await getOverview("spanish")).firstStory).toBeNull()
  })

  it("sends no story for a course with no words", async () => {
    await addCourse(api.db, "empty", 0)
    await publishCourse(api.db, "empty")

    expect((await getOverview("empty")).firstStory).toBeNull()
  })

  it("says when the viewer has added the course, and when the license asks no credit", async () => {
    await addCourse(api.db, "spanish", 1)
    await publishCourse(api.db, "spanish")
    await addEnrollment(api.db, "spanish")

    expect(await getOverview("spanish")).toMatchObject({
      added: true,
      attribution: null,
    })
  })

  it("shows a visitor the same overview, not added", async () => {
    await addCourse(api.db, "spanish", 3)
    await publishCourse(api.db, "spanish")
    await addEnrollment(api.db, "spanish")

    expect(await getOverview("spanish", VISITOR)).toEqual({
      ...(await getOverview("spanish")),
      added: false,
    })
  })

  it("hides a draft from a visitor too", async () => {
    await addCourse(api.db, "draft", 1)

    await expectError(
      await api.request("/api/catalog/draft", {}, VISITOR),
      404,
      "NOT_FOUND"
    )
  })

  it("answers NOT_FOUND for a draft, as for a course that does not exist", async () => {
    await addCourse(api.db, "draft", 1)

    await expectError(await api.request("/api/catalog/draft"), 404, "NOT_FOUND")
    await expectError(await api.request("/api/catalog/nope"), 404, "NOT_FOUND")
  })

  it("answers INVALID_REQUEST for a course id longer than any real one", async () => {
    await expectError(
      await api.request(`/api/catalog/${"c".repeat(65)}`),
      400,
      "INVALID_REQUEST"
    )
  })
})

describe("with the seeded database", () => {
  beforeEach(async () => {
    await api.reset()
    await api.seed()
  })

  it("lists the four starter courses by title, all added by the prototype learner", async () => {
    const courses = await getCatalog()

    expect(
      courses.map(({ title, wordCount, added }) => [title, wordCount, added])
    ).toEqual([
      ["French Travel Phrases", 4, true],
      ["Japanese Hiragana & Katakana", 4, true],
      ["Portuguese Essentials", 3, true],
      ["Spanish Core 1000", 5, true],
    ])
  })

  it("sends every starter course's overview in a shape the contract accepts", async () => {
    for (const { courseId, wordCount } of await getCatalog()) {
      const overview = await getOverview(courseId)

      expect(overview.sampleWords).toHaveLength(Math.min(wordCount, 5))
    }
  })
})

/**
 * A visitor studies a course's first words before signing up (#385): the overview alone, read
 * with no session, has to carry a whole learn round.
 */
describe("a first round from the public answer alone (#385)", () => {
  const coursesDir = join(apiRoot, "courses")
  const starterCourses = readdirSync(coursesDir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) =>
      courseFileSchema.parse(
        JSON.parse(readFileSync(join(coursesDir, name), "utf8"))
      )
    )
  const now = new Date("2026-12-23T12:00:00.000Z")

  // Two whole courses are imported: slow when the machine is busy.
  const IMPORT_TIMEOUT_MS = 30_000

  beforeEach(async () => {
    for (const file of starterCourses) {
      await api.env.DB.batch(
        importStatements(file, { now, removeMissing: false }).map((statement) =>
          api.env.DB.prepare(statement)
        )
      )
    }
  }, IMPORT_TIMEOUT_MS)

  it("covers both starter courses", () => {
    expect(starterCourses.map((file) => file.course.courseId)).toEqual(
      expect.arrayContaining(["french-starter", "spanish-starter"])
    )
  })

  it.each(starterCourses.map((file) => [file.course.courseId, file] as const))(
    "builds %s's learn round, and every word can be met, answered and finished",
    async (courseId, file) => {
      const overview = await getOverview(courseId, VISITOR)
      const languages = {
        learning: overview.learningLanguage,
        answer: overview.answerLanguage,
      }

      // The words a learner meets first, in the file's order.
      const firstWords = file.cards.slice(0, SAMPLE_WORD_COUNT)
      expect(overview.sampleWords.map((word) => word.term)).toEqual(
        firstWords.map((card) => card.term)
      )

      // A study card as the session page holds it: the word, and progress made in the browser.
      const studyCards = overview.sampleWords.map(({ mnemonic, ...word }) => {
        const progress = createProgress(word.cardId, now)
        const card = studyCardSchema
          .omit({ mnemonics: true })
          .parse({ ...word, progress })
        // Every one of the first words has a story to meet it with.
        expect(mnemonic?.story.length, word.term).toBeGreaterThan(0)
        return {
          ...card,
          mnemonic,
          exercise: pickExercise(
            progress,
            { audio: true, meaningPicture: card.meaningImage !== undefined },
            () => 0
          ),
        }
      })

      let state: SessionState<(typeof studyCards)[number]> = startLearnSession(
        studyCards,
        { random: () => 0 }
      )
      // Meet the batch, then answer each word with its first meaning.
      let steps = 0
      while (state.status !== "complete") {
        steps += 1
        expect(steps, "the round never finished").toBeLessThan(50)
        if (state.status === "meet") {
          state = sessionReducer(state, { type: "NEXT" })
        } else if (state.status === "prompt") {
          state = sessionReducer(state, {
            type: "SUBMIT",
            answer: state.queue[0].answers[0],
            elapsedMs: 3_000,
            languages,
          })
        } else if (state.status === "answered") {
          expect(state.evaluation?.verdict, state.queue[0].term).toBe("exact")
          state = sessionReducer(state, {
            type: "RESOLVE",
            outcome:
              defaultOutcome(
                sessionAttempt(state),
                state.elapsedMs,
                state.queue[0].progress
              ) ?? "got_it",
            now,
          })
        } else {
          throw new Error("A round with no pause was paused")
        }
      }

      expect(state.finished.map((card) => card.cardId).sort()).toEqual(
        firstWords.map((card) => card.cardId).sort()
      )
      expect(state.reviews).toHaveLength(firstWords.length)
      for (const card of state.finished) {
        expect(card.progress.state, card.term).not.toBe("new")
      }
    }
  )
})
