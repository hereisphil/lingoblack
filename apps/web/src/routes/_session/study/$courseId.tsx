import type { JSX } from "react"
import { createFileRoute, notFound } from "@tanstack/react-router"
import type { StudyMode } from "@workspace/core/study/course-progress"
import {
  NO_COURSE_SETTINGS,
  withCourseSettings,
} from "@workspace/schemas/api/course-settings"
import { DEFAULT_LEARNER_SETTINGS } from "@workspace/schemas/api/settings"
import {
  MAX_EXTRA_NEW_CARDS,
  studyModeSchema,
} from "@workspace/schemas/api/study"
import { ApiError } from "@/lib/api"
import { isPreviewName } from "@/lib/preview-name"
import {
  courseSettingsQuery,
  sessionQuery,
  settingsQuery,
  studySessionQuery,
} from "@/lib/queries"
import { gradingOf } from "../-components/session-inputs"
import {
  CourseNotFound,
  SessionLoadError,
  SessionWorkspace,
} from "../-components/SessionWorkspace"
import {
  previewLoadFails,
  studyPreviewNames,
  type StudyPreviewName,
} from "../-components/study-previews"
import { StudyPreviewSwitcher } from "../-components/StudyPreviewSwitcher"
import { voicesReady } from "../-components/voices"
import { seoHead, studySeo } from "@/lib/seo"

type StudySearch = {
  mode: StudyMode
  /** New cards to add past today's limit. Only meaningful with `mode: "learn"`. */
  extra?: number | undefined
  /** Speed Review (#134): each card has a countdown. Not with `mode: "learn"`, whose new words need their time. */
  speed?: true | undefined
  /** Development-only seeded session state. */
  preview?: StudyPreviewName | undefined
}

function parseMode(value: unknown): StudyMode {
  const mode = studyModeSchema.safeParse(value)
  return mode.success ? mode.data : "review"
}

function parseExtra(value: unknown): number | undefined {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_EXTRA_NEW_CARDS
    ? value
    : undefined
}

export const Route = createFileRoute("/_session/study/$courseId")({
  // Every key is always set, even to undefined, because the router merges raw params into this result.
  validateSearch: (search: Record<string, unknown>): StudySearch => {
    const mode = parseMode(search.mode)
    return {
      mode,
      extra: mode === "learn" ? parseExtra(search.extra) : undefined,
      speed: mode !== "learn" && search.speed === true ? true : undefined,
      preview:
        import.meta.env.PREVIEWS &&
        isPreviewName(studyPreviewNames, search.preview)
          ? search.preview
          : undefined,
    }
  },
  loaderDeps: ({ search }) => ({
    mode: search.mode,
    extra: search.extra,
    preview: search.preview,
  }),
  // A session is what was waiting when it started. Never show an old one
  // again: its words may have been studied since.
  staleTime: 0,
  gcTime: 0,
  loader: async ({ context, params, deps: { preview, ...deps } }) => {
    // Listening cards need the browser's voices before the session picks exercises (#246).
    const voices = voicesReady()
    // Signed out, a dev preview studies a fixture course instead of the API.
    if (import.meta.env.PREVIEWS && preview !== undefined) {
      const viewer = await context.queryClient.ensureQueryData(sessionQuery)
      if (viewer === null) {
        const { spanishLearnSession } =
          await import("../-components/study-fixture")
        const session = spanishLearnSession()
        const { autoPlay, classroomMode } = DEFAULT_LEARNER_SETTINGS
        const grading = gradingOf(
          DEFAULT_LEARNER_SETTINGS,
          session.course.learningLanguage
        )
        return deps.mode === "learn"
          ? { ...session, autoPlay, classroomMode, grading }
          : {
              ...session,
              mode: deps.mode,
              cards: [],
              autoPlay,
              classroomMode,
              grading,
            }
      }
    }
    try {
      const [session, learner, course] = await Promise.all([
        context.queryClient.fetchQuery(
          studySessionQuery({ courseId: params.courseId, ...deps })
        ),
        // Read before the first card shows, so a learner who turned auto-play off never hears it (#249),
        // and the first answer is graded their way (#133).
        context.queryClient
          .ensureQueryData(settingsQuery)
          .catch(() => DEFAULT_LEARNER_SETTINGS),
        // This course's own, over the learner's (#315). Failing, the session still runs on theirs.
        context.queryClient
          .ensureQueryData(courseSettingsQuery(params.courseId))
          .catch(() => NO_COURSE_SETTINGS),
        voices,
      ])
      const settings = withCourseSettings(learner, course)
      return {
        ...session,
        autoPlay: settings.autoPlay,
        classroomMode: settings.classroomMode,
        grading: gradingOf(settings, session.course.learningLanguage),
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_FOUND") {
        throw notFound()
      }
      throw error
    }
  },
  head: ({ params }) => seoHead(studySeo(params.courseId)),
  component: StudySession,
  notFoundComponent: CourseNotFound,
  errorComponent: SessionLoadError,
})

function StudySession(): JSX.Element {
  const { course, cards, newLeft, autoPlay, classroomMode, grading } =
    Route.useLoaderData()
  const { mode, extra, speed, preview } = Route.useSearch()

  if (
    import.meta.env.PREVIEWS &&
    preview !== undefined &&
    previewLoadFails(preview)
  ) {
    return (
      <>
        <div className="flex justify-center px-4 pt-6 sm:px-6">
          <div className="w-full max-w-xl">
            <StudyPreviewSwitcher
              courseId={course.courseId}
              current={preview}
            />
          </div>
        </div>
        <SessionLoadError error={new Error("preview")} reset={() => {}} />
      </>
    )
  }

  return (
    // Keyed so switching course, session kind, preview or words starts a fresh session instead of keeping
    // the old reducer state. "Learn 5 more" twice opens the same address with the next words (#258).
    <SessionWorkspace
      key={`${course.courseId}:${mode}:${String(extra)}:${String(speed)}:${preview ?? ""}:${cards.map(({ cardId }) => cardId).join(",")}`}
      course={course}
      cards={cards}
      newLeft={newLeft}
      mode={mode}
      speed={speed === true}
      preview={preview}
      autoPlay={autoPlay}
      classroomMode={classroomMode}
      grading={grading}
    />
  )
}
