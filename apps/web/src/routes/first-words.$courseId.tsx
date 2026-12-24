import type { JSX } from "react"
import {
  Link,
  createFileRoute,
  notFound,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { DEFAULT_LEARNER_SETTINGS } from "@workspace/schemas/api/settings"
import { buttonVariants } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { cn } from "@workspace/ui/lib/utils"
import { LoadErrorCard } from "@/components/load-error-card"
import { NotFound } from "@/components/not-found"
import { ApiError } from "@/lib/api"
import { firstWordsCards, firstWordsOpen } from "@/lib/first-words"
import { catalogCourseQuery, sessionQuery } from "@/lib/queries"
import { firstWordsSeo, seoHead } from "@/lib/seo"
import { gradingOf } from "./_session/-components/session-inputs"
import { SessionShell } from "./_session/-components/SessionShell"
import { SessionWorkspace } from "./_session/-components/SessionWorkspace"
import { voicesReady } from "./_session/-components/voices"

const messages = {
  notFound: {
    heading: "We couldn't find that course",
    body: "It may have been removed, or the link is out of date.",
    courses: "Browse courses",
  },
  loadError: {
    heading: "We couldn't load these words",
    body: "Check your connection, then try again.",
    retry: "Try again",
  },
} as const

/**
 * The first words (#386): a visitor studies a course's first round, then the summary asks for an account. Beside
 * `/study/$courseId`, which keeps needing a session. Client-rendered from the public catalog, `noindex`, never prerendered.
 */
export const Route = createFileRoute("/first-words/$courseId")({
  beforeLoad: async ({ context, params }) => {
    // Off until sign-up opens: the address is not a page at all.
    if (!firstWordsOpen()) throw notFound()
    // A learner studies from their own progress. Their course page has the right button.
    const viewer = await context.queryClient.ensureQueryData(sessionQuery)
    if (viewer !== null) {
      throw redirect({ to: "/courses/$courseId", params, replace: true })
    }
  },
  // A round is made new each time it opens. A half-finished one is not resumed.
  staleTime: 0,
  gcTime: 0,
  loader: async ({ context, params }) => {
    try {
      const [course] = await Promise.all([
        context.queryClient.ensureQueryData(
          catalogCourseQuery(params.courseId)
        ),
        // Listening cards need the browser's voices before the session picks exercises (#246).
        voicesReady(),
      ])
      // A course with no words yet has no first round.
      if (course.sampleWords.length === 0) throw notFound()
      return {
        course,
        cards: firstWordsCards(course.sampleWords, new Date()),
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_FOUND") {
        throw notFound()
      }
      throw error
    }
  },
  head: ({ params }) => seoHead(firstWordsSeo(params.courseId)),
  component: FirstWords,
  notFoundComponent: FirstWordsNotFound,
  errorComponent: FirstWordsLoadError,
})

function FirstWords(): JSX.Element {
  const { course, cards } = Route.useLoaderData()
  // A visitor has no settings yet: the defaults a new account starts with.
  const { autoPlay, classroomMode } = DEFAULT_LEARNER_SETTINGS

  return (
    <SessionShell>
      <SessionWorkspace
        // Keyed so another course starts a fresh session.
        key={course.courseId}
        course={course}
        cards={cards}
        newLeft={0}
        mode="learn"
        speed={false}
        preview={undefined}
        autoPlay={autoPlay}
        classroomMode={classroomMode}
        grading={gradingOf(DEFAULT_LEARNER_SETTINGS, course.learningLanguage)}
        visitor
      />
    </SessionShell>
  )
}

function FirstWordsNotFound(): JSX.Element {
  // With the switch off this address is any unknown one.
  if (!firstWordsOpen()) return <NotFound />
  return (
    <SessionShell>
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="flex w-full max-w-xl flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center">
          <Heading level={1} size="3">
            {messages.notFound.heading}
          </Heading>
          <Text variant="muted">{messages.notFound.body}</Text>
          <Link to="/courses" className={cn(buttonVariants({ size: "touch" }))}>
            {messages.notFound.courses}
          </Link>
        </div>
      </main>
    </SessionShell>
  )
}

function FirstWordsLoadError({ reset }: ErrorComponentProps): JSX.Element {
  return (
    <SessionShell>
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <LoadErrorCard
          heading={messages.loadError.heading}
          body={messages.loadError.body}
          retry={{ label: messages.loadError.retry, reset }}
          className="w-full"
        />
      </main>
    </SessionShell>
  )
}
