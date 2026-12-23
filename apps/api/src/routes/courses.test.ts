import { applyOutcome, type ReviewOutcome } from "@workspace/core/srs/outcome"
import { createProgress, type CardProgress } from "@workspace/core/srs/progress"
import { coursesResponseSchema } from "@workspace/schemas/api/courses"
import { apiErrorSchema } from "@workspace/schemas/api/error"
import {
  MAX_SESSION_CARDS,
  studySessionSchema,
} from "@workspace/schemas/api/study"
import { eq } from "drizzle-orm"
import { runTogether } from "../db/client"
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

import { progressUpserts } from "../db/progress"
import {
  cards as cardsTable,
  courseSettings,
  learnerSettings,
  spellingProgress,
  users,
} from "../db/schema"
import {
  AUTHOR_ID,
  addCourse,
  addEnrollment,
  addReviewLog,
  addMnemonic,
  addProgress,
  addPublishedCourse,
  addUsers,
  startTestApi,
  VIEWER_ID,
  type TestApi,
} from "../db/test-d1"

const now = new Date("2026-11-14T20:00:00.000Z")
const day = 24 * 60 * 60 * 1000

function daysAgo(days: number): Date {
  return new Date(now.getTime() - days * day)
}

/** A card reviewed once, `days` ago. */
function reviewed(
  cardId: string,
  days: number,
  outcome: ReviewOutcome = "got_it"
): CardProgress {
  const at = daysAgo(days)
  return applyOutcome(createProgress(cardId, at), outcome, at).progress
}

let api: TestApi

/** A published course on the viewer's dashboard: what `GET /api/courses` lists. */
async function addAddedCourse(
  courseId: string,
  cardCount: number
): Promise<string[]> {
  const cardIds = await addPublishedCourse(api.db, courseId, cardCount)
  await addEnrollment(api.db, courseId)
  return cardIds
}

beforeAll(async () => {
  api = await startTestApi()
})

afterAll(async () => {
  await api.stop()
})

beforeEach(async () => {
  // Only `Date` is faked: the server's clock is what these routes read.
  vi.useFakeTimers({ toFake: ["Date"], now })
  await api.reset()
  await addUsers(api.db)
})

afterEach(() => {
  vi.useRealTimers()
})

async function getCourses(): Promise<
  ReturnType<typeof coursesResponseSchema.parse>["courses"]
> {
  const res = await api.request("/api/courses")
  expect(res.status).toBe(200)
  return coursesResponseSchema.parse(await res.json()).courses
}

async function getStudy(
  path: string
): Promise<ReturnType<typeof studySessionSchema.parse>> {
  const res = await api.request(`/api/courses/${path}`)
  expect(res.status).toBe(200)
  return studySessionSchema.parse(await res.json())
}

describe("GET /api/courses", () => {
  it("answers an empty list when there are no courses", async () => {
    expect(await getCourses()).toEqual([])
  })

  it("shows a course nobody has studied as all new", async () => {
    await addAddedCourse("spanish", 3)

    expect(await getCourses()).toEqual([
      {
        courseId: "spanish",
        title: "Course spanish",
        learningLanguage: "es",
        answerLanguage: "en",
        dueCount: 0,
        newAvailable: 3,
        masteredCount: 0,
        learningCount: 0,
        unseenCount: 3,
        trickyCount: 0,
        lastReviewedAt: null,
        nextReviewAt: null,
      },
    ])
  })

  it("counts a course with no cards as zeros", async () => {
    await addAddedCourse("empty", 0)

    expect(await getCourses()).toMatchObject([
      { courseId: "empty", newAvailable: 0, unseenCount: 0 },
    ])
  })

  it("counts the viewer's progress, course by course", async () => {
    const [first, second] = await addAddedCourse("spanish", 4)
    await addAddedCourse("french", 2)
    // One reviewed long ago and due again, one reviewed just now and not due.
    const due = reviewed(String(first), 30)
    const fresh = reviewed(String(second), 0)
    await addProgress(api.db, [due, fresh])

    const [french, spanish] = await getCourses()

    expect(spanish).toMatchObject({
      courseId: "spanish",
      dueCount: 1,
      newAvailable: 2,
      learningCount: 2,
      unseenCount: 2,
      lastReviewedAt: fresh.lastReview,
      // The word reviewed just now is the next to come due.
      nextReviewAt: new Date(fresh.due).toISOString(),
    })
    expect(french).toMatchObject({
      courseId: "french",
      dueCount: 0,
      unseenCount: 2,
      lastReviewedAt: null,
    })
  })

  it("makes a card due once its time comes", async () => {
    const [cardId] = await addAddedCourse("spanish", 1)
    const progress = reviewed(String(cardId), 0)
    await addProgress(api.db, [progress])

    expect((await getCourses())[0]?.dueCount).toBe(0)

    vi.setSystemTime(new Date(progress.due))

    expect((await getCourses())[0]?.dueCount).toBe(1)
  })

  it("ignores everyone else's progress", async () => {
    const [cardId] = await addAddedCourse("spanish", 2)
    await addProgress(api.db, [reviewed(String(cardId), 30)], AUTHOR_ID)

    expect(await getCourses()).toMatchObject([{ dueCount: 0, unseenCount: 2 }])
  })

  it("lists only the courses the viewer added", async () => {
    await addAddedCourse("spanish", 1)
    await addCourse(api.db, "french", 1)
    // Another learner's dashboard says nothing about the viewer's.
    await addCourse(api.db, "japanese", 1)
    await addEnrollment(api.db, "japanese", AUTHOR_ID)

    expect((await getCourses()).map((course) => course.courseId)).toEqual([
      "spanish",
    ])
  })

  it("leaves a removed course off, though its progress stays", async () => {
    const [cardId] = await addCourse(api.db, "spanish", 2)
    await addProgress(api.db, [reviewed(String(cardId), 1)])

    expect(await getCourses()).toEqual([])
  })

  it("lists a course the viewer added that became a draft later", async () => {
    // `addCourse` alone is a draft: the catalog hides it, the dashboard does not.
    await addCourse(api.db, "retired", 1)
    await addEnrollment(api.db, "retired")

    expect((await getCourses()).map((course) => course.courseId)).toEqual([
      "retired",
    ])
  })

  it("tells caches to keep nothing", async () => {
    const res = await api.request("/api/courses")

    expect(res.headers.get("cache-control")).toBe("no-store")
  })
})

describe("GET /api/courses/:courseId/study", () => {
  it("answers NOT_FOUND for a course that does not exist", async () => {
    const res = await api.request("/api/courses/nope/study")

    expect(res.status).toBe(404)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "NOT_FOUND" },
    })
  })

  it("answers NOT_FOUND for a draft the viewer never added, as for no course", async () => {
    await addCourse(api.db, "draft", 3)
    // Someone else's dashboard does not make it the viewer's.
    await addEnrollment(api.db, "draft", AUTHOR_ID)

    for (const mode of ["review", "learn", "practice"]) {
      const res = await api.request(`/api/courses/draft/study?mode=${mode}`)

      expect(res.status).toBe(404)
      expect(apiErrorSchema.parse(await res.json())).toEqual({
        error: { code: "NOT_FOUND" },
      })
    }
  })

  it("still sends a course the viewer added before it became a draft", async () => {
    const [first] = await addAddedCourse("retired", 2)

    const { cards } = await getStudy("retired/study?mode=learn")

    expect(cards.map((card) => card.cardId)).toEqual([first, "retired-2"])
  })

  it("sends a published course the viewer has not added yet", async () => {
    await addPublishedCourse(api.db, "spanish", 1)

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(cards.map((card) => card.cardId)).toEqual(["spanish-1"])
  })

  it("answers INVALID_REQUEST for a course id longer than any real one", async () => {
    const res = await api.request(`/api/courses/${"c".repeat(65)}/study`)

    expect(res.status).toBe(400)
    expect(apiErrorSchema.parse(await res.json())).toEqual({
      error: { code: "INVALID_REQUEST" },
    })
  })

  it.each(["mode=cram", "mode=learn&extra=0", "mode=learn&extra=lots"])(
    "answers INVALID_REQUEST for ?%s",
    async (query: string) => {
      await addCourse(api.db, "spanish", 1)

      const res = await api.request(`/api/courses/spanish/study?${query}`)

      expect(res.status).toBe(400)
      expect(apiErrorSchema.parse(await res.json())).toEqual({
        error: { code: "INVALID_REQUEST" },
      })
    }
  )

  it("reviews by default, and has nothing for a learner who has not started", async () => {
    await addPublishedCourse(api.db, "spanish", 3)

    expect(await getStudy("spanish/study")).toEqual({
      course: {
        courseId: "spanish",
        title: "Course spanish",
        learningLanguage: "es",
        answerLanguage: "en",
      },
      mode: "review",
      cards: [],
      newLeft: 0,
    })
  })

  it("learn sends unseen cards in course order, each as new progress", async () => {
    const [first, second, third] = await addPublishedCourse(
      api.db,
      "spanish",
      3
    )
    await addProgress(api.db, [reviewed(String(second), 1)])

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(cards.map((card) => card.cardId)).toEqual([first, third])
    expect(cards[0]).toEqual({
      cardId: "spanish-1",
      term: "palabra 1",
      partOfSpeech: "noun",
      gender: "feminine",
      answers: ["word 1"],
      phonetic: "/paˈlaβɾa/",
      example: { text: "Una palabra.", translation: "A word." },
      mnemonics: [],
      progress: createProgress("spanish-1", now),
    })
    // No gender is no key at all, never `null`.
    expect(cards[1]).not.toHaveProperty("gender")
  })

  it("review sends what is due, most overdue first, with the saved progress", async () => {
    const [a, b, c] = await addPublishedCourse(api.db, "spanish", 4)
    const overdue = reviewed(String(a), 20)
    const mostOverdue = reviewed(String(b), 40)
    await addProgress(api.db, [overdue, mostOverdue, reviewed(String(c), 0)])

    const { cards } = await getStudy("spanish/study?mode=review")

    expect(cards.map((card) => card.progress)).toEqual([mostOverdue, overdue])
  })

  it("practice sends tricky cards, most forgotten first", async () => {
    const [a, b, c] = await addPublishedCourse(api.db, "spanish", 3)
    await addProgress(api.db, [
      { ...reviewed(String(a), 1), lapses: 3 },
      { ...reviewed(String(b), 1), lapses: 7 },
      { ...reviewed(String(c), 1), lapses: 1 },
    ])

    const { cards } = await getStudy("spanish/study?mode=practice")

    expect(cards.map((card) => card.cardId)).toEqual([b, a])
  })

  it("nests a card's mnemonics, most upvoted first", async () => {
    const [cardId] = await addPublishedCourse(api.db, "spanish", 1)
    const card = String(cardId)
    await addMnemonic(api.db, { id: "mn-low", cardId: card, upvotes: 2 })
    await addMnemonic(api.db, {
      id: "mn-top",
      cardId: card,
      upvotes: 90,
      picture: true,
    })
    await addMnemonic(api.db, {
      id: "mn-orphan",
      cardId: card,
      upvotes: 40,
      authorId: null,
    })

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(cards[0]?.mnemonics).toEqual([
      {
        mnemonicId: "mn-top",
        contentLocale: "en",
        story: [
          { kind: "plain", text: "A " },
          { kind: "keyword", text: "pal" },
          { kind: "plain", text: " says a " },
          { kind: "term", text: "palabra" },
        ],
        author: { displayName: "lucia_m" },
        upvotes: 90,
        image: { src: "/mnemonics/gato.svg", alt: "A cat at a gala." },
      },
      expect.objectContaining({ mnemonicId: "mn-orphan", author: null }),
      expect.objectContaining({ mnemonicId: "mn-low" }),
    ])
  })

  it("keeps a mnemonic whose author deleted their account", async () => {
    const [cardId] = await addPublishedCourse(api.db, "spanish", 1)
    await addMnemonic(api.db, {
      id: "mn-1",
      cardId: String(cardId),
      upvotes: 1,
    })
    await api.db.delete(users).where(eq(users.id, AUTHOR_ID))

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(cards[0]?.mnemonics).toMatchObject([
      { mnemonicId: "mn-1", author: null },
    ])
  })

  it("learn stops at the daily limit unless the learner asks for more", async () => {
    await addPublishedCourse(api.db, "spanish", 25)

    const usual = await getStudy("spanish/study?mode=learn")
    const more = await getStudy("spanish/study?mode=learn&extra=5")

    expect([usual.cards.length, more.cards.length]).toEqual([10, 15])
    // What each leaves for "Learn 5 more" (#258).
    expect([usual.newLeft, more.newLeft]).toEqual([15, 10])
  })

  it("leaves no new words once the session takes the last of them (#258)", async () => {
    await addPublishedCourse(api.db, "spanish", 12)

    const session = await getStudy("spanish/study?mode=learn&extra=5")
    const review = await getStudy("spanish/study?mode=review")

    expect([session.cards.length, session.newLeft]).toEqual([12, 0])
    expect(review.newLeft).toBe(0)
  })

  it("review sends at most a session's worth, most overdue first (#182)", async () => {
    const count = MAX_SESSION_CARDS + 30
    const cardIds = await addPublishedCourse(api.db, "spanish", count)
    // spanish-1 is the most overdue, spanish-130 the least. Set by hand, so
    // FSRS's fuzz can't reorder them.
    await addProgress(
      api.db,
      cardIds.map((cardId, index) => ({
        ...reviewed(cardId, 300),
        due: daysAgo(200 - index).toISOString(),
      }))
    )

    const { cards } = await getStudy("spanish/study?mode=review")

    expect(cards.map((card) => card.cardId)).toEqual(
      cardIds.slice(0, MAX_SESSION_CARDS)
    )
  })

  it("practice sends at most a session's worth, most forgotten first (#182)", async () => {
    const count = MAX_SESSION_CARDS + 30
    const cardIds = await addPublishedCourse(api.db, "spanish", count)
    // spanish-1 is forgotten most often.
    await addProgress(
      api.db,
      cardIds.map((cardId, index) => ({
        ...reviewed(cardId, 1),
        lapses: 3 + count - index,
      }))
    )

    const { cards } = await getStudy("spanish/study?mode=practice")

    expect(cards.map((card) => card.cardId)).toEqual(
      cardIds.slice(0, MAX_SESSION_CARDS)
    )
  })

  it("handles a session larger than D1 lets one query list", async () => {
    // D1 allows 100 bound values per statement; this session has 110 ids.
    const cardIds = await addPublishedCourse(api.db, "spanish", 120)

    const { cards } = await getStudy("spanish/study?mode=learn&extra=100")

    expect(cards.map((card) => card.cardId)).toEqual(cardIds.slice(0, 110))
  })

  it("sends each card the other words its meaning also translates to (#247)", async () => {
    const ids = await addPublishedCourse(api.db, "spanish", 4)
    const words = [
      { term: "ser", answers: ["to be"] },
      { term: "estar", answers: ["to be"] },
      { term: "hora", answers: ["hour", "time"] },
      { term: "tiempo", answers: ["time", "weather"] },
    ] as const
    for (const [index, word] of words.entries()) {
      await api.db
        .update(cardsTable)
        .set({ term: word.term, answers: [...word.answers] })
        .where(eq(cardsTable.id, String(ids[index])))
    }

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(
      cards.map(({ term, sameMeaning }) => ({ term, sameMeaning }))
    ).toEqual([
      { term: "ser", sameMeaning: ["estar"] },
      { term: "estar", sameMeaning: ["ser"] },
      // tiempo accepts "time", not "hour", the meaning hora shows.
      { term: "hora", sameMeaning: undefined },
      { term: "tiempo", sameMeaning: ["hora"] },
    ])
  })
})

describe("choice exercises (#137)", () => {
  it("sends a word in review wrong options, its part of speech first, then the nearest", async () => {
    const ids = await addPublishedCourse(api.db, "spanish", 6)
    const words = [
      { term: "ser", partOfSpeech: "verb", answers: ["to be"] },
      { term: "estar", partOfSpeech: "verb", answers: ["to be"] },
      { term: "casa", partOfSpeech: "noun", answers: ["house"] },
      { term: "agua", partOfSpeech: "noun", answers: ["water"] },
      { term: "libro", partOfSpeech: "noun", answers: ["book"] },
      { term: "comer", partOfSpeech: "verb", answers: ["to eat"] },
    ] as const
    for (const [index, word] of words.entries()) {
      await api.db
        .update(cardsTable)
        .set({ ...word, answers: [...word.answers] })
        .where(eq(cardsTable.id, String(ids[index])))
    }
    const [ser = "", , , , libro = ""] = ids
    await addProgress(api.db, [reviewed(ser, 300), reviewed(libro, 300)])

    const { cards } = await getStudy("spanish/study?mode=review")

    expect(
      cards.map(({ term, distractors }) => ({ term, distractors }))
    ).toEqual([
      // estar also means "to be": never a wrong option for ser, either way.
      {
        term: "ser",
        distractors: {
          meanings: ["to eat", "house", "water", "book"],
          terms: ["comer", "casa", "agua", "libro"],
        },
      },
      {
        term: "libro",
        distractors: {
          meanings: ["water", "house", "to eat", "to be"],
          terms: ["agua", "casa", "comer", "estar", "ser"],
        },
      },
    ])
  })

  it("sends none for a new word, which is always typed", async () => {
    await addPublishedCourse(api.db, "spanish", 5)

    const { cards } = await getStudy("spanish/study?mode=learn")

    expect(cards.every((card) => card.distractors === undefined)).toBe(true)
  })
})

describe("strict spelling (#147)", () => {
  it("sends a word in review its spelling track, and a card's ignoreCase", async () => {
    const cardIds = await addPublishedCourse(api.db, "spanish", 3)
    const [first = "", second = "", third = ""] = cardIds
    await addProgress(api.db, [
      reviewed(first, 300, "easy"),
      reviewed(second, 300, "easy"),
    ])
    const track = reviewed(first, 300, "missed")
    await runTogether(
      api.db,
      progressUpserts(api.db, VIEWER_ID, [track], now, spellingProgress)
    )
    await api.db
      .update(cardsTable)
      .set({ ignoreCase: true })
      .where(eq(cardsTable.id, second))

    const { cards } = await getStudy("spanish/study?mode=review")

    expect(
      cards.map(({ cardId, spelling, ignoreCase }) => ({
        cardId,
        spelling,
        ignoreCase,
      }))
    ).toEqual([
      { cardId: first, spelling: track, ignoreCase: undefined },
      { cardId: second, spelling: undefined, ignoreCase: true },
    ])
    // A new word is never asked for by its meaning, so it has no spelling to send.
    const learn = await getStudy("spanish/study?mode=learn")
    expect(learn.cards.map((card) => [card.cardId, card.spelling])).toEqual([
      [third, undefined],
    ])
  })
})

describe("with the seeded database", () => {
  beforeEach(async () => {
    await api.reset()
    await api.seed()
  })

  it("lists the four starter courses, all new", async () => {
    const courses = await getCourses()

    expect(courses.map((course) => course.courseId)).toEqual([
      "french-travel-phrases",
      "japanese-kana",
      "portuguese-essentials",
      "spanish-core-1000",
    ])
    expect(courses.map((course) => course.newAvailable)).toEqual([4, 4, 3, 5])
  })

  it("sends every course's cards in a shape the contract accepts", async () => {
    for (const course of await getCourses()) {
      const { cards } = await getStudy(`${course.courseId}/study?mode=learn`)

      expect(cards).toHaveLength(course.newAvailable)
    }
  })

  it("sends gato's three mnemonics with their authors", async () => {
    const { cards } = await getStudy("spanish-core-1000/study?mode=learn")

    expect(
      cards[0]?.mnemonics?.map((mnemonic) => mnemonic.author?.displayName)
    ).toEqual(["lucia_m", "kenji.k", "sam_studies"])
  })
})

describe("the daily new-word limit", () => {
  it("subtracts words already started today, where the learner is", async () => {
    const cardIds = await addAddedCourse("spanish", 30)
    // Four first sightings today in Mexico City, one late last night there.
    await addReviewLog(api.db, [
      ...cardIds.slice(0, 4).map((cardId) => ({
        cardId,
        at: "2026-11-14T19:00:00.000Z",
        priorState: "new" as const,
      })),
      // 02:00 UTC on the 14th is 20:00 on the 13th in Mexico City.
      {
        cardId: String(cardIds[4]),
        at: "2026-11-14T02:00:00.000Z",
        priorState: "new",
      },
    ])
    const tz = "timeZone=America/Mexico_City"

    const res = await api.request(`/api/courses?${tz}`)
    const [course] = coursesResponseSchema.parse(await res.json()).courses
    const session = await getStudy(`spanish/study?mode=learn&${tz}`)

    expect(course?.newAvailable).toBe(6)
    expect(session.cards).toHaveLength(6)
  })

  it.each([5, 15, 20])(
    "follows the learner's %i new words a day, on the dashboard and in learn (#249)",
    async (newWordsPerDay) => {
      await addAddedCourse("spanish", 30)
      await api.db
        .insert(learnerSettings)
        .values({ userId: VIEWER_ID, newWordsPerDay })

      const [course] = await getCourses()
      const session = await getStudy("spanish/study?mode=learn")

      expect(course?.newAvailable).toBe(newWordsPerDay)
      expect(session.cards).toHaveLength(newWordsPerDay)
    }
  )

  it("takes the words started today off the learner's own number", async () => {
    const cardIds = await addAddedCourse("spanish", 30)
    await api.db
      .insert(learnerSettings)
      .values({ userId: VIEWER_ID, newWordsPerDay: 5 })
    await addReviewLog(
      api.db,
      cardIds.slice(0, 3).map((cardId) => ({
        cardId,
        at: "2026-11-14T19:00:00.000Z",
        priorState: "new" as const,
      }))
    )

    const [course] = await getCourses()
    const session = await getStudy("spanish/study?mode=learn")

    expect(course?.newAvailable).toBe(2)
    expect(session.cards).toHaveLength(2)
  })

  it("is the learner's own, not another's", async () => {
    await addAddedCourse("spanish", 30)
    await api.db
      .insert(learnerSettings)
      .values({ userId: AUTHOR_ID, newWordsPerDay: 20 })

    const [course] = await getCourses()

    expect(course?.newAvailable).toBe(10)
  })

  it("follows a course's own new words a day, and the learner's in the others (#315)", async () => {
    await addAddedCourse("spanish", 30)
    await addAddedCourse("korean", 30)
    await api.db
      .insert(learnerSettings)
      .values({ userId: VIEWER_ID, newWordsPerDay: 5 })
    await api.db
      .insert(courseSettings)
      .values({ userId: VIEWER_ID, courseId: "spanish", newWordsPerDay: 20 })

    const courses = await getCourses()
    const spanish = await getStudy("spanish/study?mode=learn")
    const korean = await getStudy("korean/study?mode=learn")

    expect(
      Object.fromEntries(courses.map((c) => [c.courseId, c.newAvailable]))
    ).toEqual({ spanish: 20, korean: 5 })
    expect(spanish.cards).toHaveLength(20)
    expect(korean.cards).toHaveLength(5)
  })

  it("follows the learner's number in a course that changed only another setting (#315)", async () => {
    await addAddedCourse("spanish", 30)
    await api.db
      .insert(learnerSettings)
      .values({ userId: VIEWER_ID, newWordsPerDay: 15 })
    await api.db
      .insert(courseSettings)
      .values({ userId: VIEWER_ID, courseId: "spanish", autoPlay: false })

    const [course] = await getCourses()

    expect(course?.newAvailable).toBe(15)
  })

  it("never follows another learner's course settings (#315)", async () => {
    await addAddedCourse("spanish", 30)
    await api.db
      .insert(courseSettings)
      .values({ userId: AUTHOR_ID, courseId: "spanish", newWordsPerDay: 20 })

    const [course] = await getCourses()

    expect(course?.newAvailable).toBe(10)
  })

  it("answers INVALID_REQUEST for a time zone that does not exist", async () => {
    const res = await api.request("/api/courses?timeZone=Mars/Olympus_Mons")

    expect(res.status).toBe(400)
  })
})
