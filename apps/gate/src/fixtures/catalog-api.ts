// A stand-in for apps/api in src/pages.test.ts: the public catalog's answers, and a count of how often a course was asked for.

const french = {
  courseId: "french-starter",
  title: "French Starter",
  learningLanguage: "fr",
  answerLanguage: "en",
  description:
    "Your first French words: people, food, home, getting around, and the verbs to use them.",
  wordCount: 128,
  added: false,
  follows: null,
}

const spanish = {
  ...french,
  courseId: "spanish-starter",
  title: "Spanish Starter",
  learningLanguage: "es",
  description:
    "Your first Spanish words: people, food, home, getting around, and the verbs to use them.",
  wordCount: 130,
}

const sampleWords = [
  { cardId: "fr-1", term: "bonjour", answers: ["hello", "good morning"] },
  // A word that would end a script tag early if it were written as it is.
  { cardId: "fr-2", term: "</script><b>merci", answers: ["thank you"] },
]

const lookups = new Map<string, number>()
/** The headers of the last catalog request, for the test that checks what the gate sends. */
let lastLookup: Record<string, string> = {}

function notFound(): Response {
  return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 })
}

export default {
  fetch(request: Request): Response {
    const { pathname } = new URL(request.url)
    const headers = { "Cache-Control": "no-store" }

    if (pathname === "/api/test/lookups") {
      return Response.json(Object.fromEntries(lookups), { headers })
    }
    if (pathname === "/api/test/last-lookup") {
      return Response.json(lastLookup, { headers })
    }
    if (pathname === "/api/catalog") {
      lastLookup = Object.fromEntries(request.headers)
      return Response.json({ courses: [french, spanish] }, { headers })
    }
    const courseId = /^\/api\/catalog\/([^/]+)$/.exec(pathname)?.[1]
    if (courseId === undefined) return notFound()

    lookups.set(courseId, (lookups.get(courseId) ?? 0) + 1)
    lastLookup = Object.fromEntries(request.headers)
    if (courseId === "broken") {
      return Response.json(
        { error: { code: "INTERNAL_ERROR" } },
        { status: 500 }
      )
    }
    const course = [french, spanish].find((one) => one.courseId === courseId)
    if (course === undefined) return notFound()
    return Response.json({ ...course, sampleWords }, { headers })
  },
}
