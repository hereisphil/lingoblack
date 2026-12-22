import { useEffect, useReducer, type JSX } from "react"
import {
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query"
import {
  createFileRoute,
  Link,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { isCourseFinished } from "@workspace/core/study/course-progress"
import type { CatalogCourse } from "@workspace/schemas/api/catalog"
import { Section } from "@workspace/ui/components/section"
import { cn } from "@workspace/ui/lib/utils"
import { LoadErrorCard } from "@/components/load-error-card"
import { LoadingRow } from "@/components/loading-row"
import { PreviewSwitcher } from "@/components/PreviewSwitcher"
import { useViewer, useViewerIfAny } from "@/components/session-provider"
import { languageTagParam } from "@/lib/learning-languages"
import { isPreviewName } from "@/lib/preview-name"
import { catalogQuery, coursesQuery, historyQuery } from "@/lib/queries"
import { opensAgainMessage, reviewLimit } from "@/lib/review-limit"
import { useFormatters } from "@/lib/formatters"
import {
  metricsFromApi,
  type DashboardMetrics,
} from "./-components/dashboard-metrics"
import {
  nextCourse,
  otherCourses,
  sortCourses,
  studyingLanguages,
  tipFor,
  todayState,
  totalMastered,
} from "./-components/dashboard-model"
import {
  dashboardPreviews,
  previewNames,
  type DashboardPreview,
  type PreviewName,
} from "./-components/dashboard-previews"
import { DashboardGreeting } from "./-components/DashboardGreeting"
import { CourseList } from "./-components/CourseList"
import { LanguageFilter } from "./-components/LanguageFilter"
import { ProgressDisclosure } from "./-components/ProgressDisclosure"
import { StudyHero } from "./-components/StudyHero"
import { ThisWeek } from "./-components/ThisWeek"
import { TipCard } from "./-components/TipCard"
import { BRAND } from "@workspace/schemas/brand"

const messages = {
  title: `Dashboard · ${BRAND.name}`,
  loading: "Loading your courses",
  error: {
    heading: "We couldn't load your courses",
    body: "Check your connection, then try again.",
    retry: "Try again",
  },
} as const

// Phones: 16 px gutter and a tighter top, so both hero buttons fit the first screen.
// Shared with the error screen, so the greeting never moves between them.
const pageClass = "flex flex-col gap-4 px-4 pt-4 sm:gap-8 sm:px-6 sm:pt-8"

type DashboardSearch = {
  preview?: PreviewName | undefined
  /** BCP 47 tag of the learning language to focus on. Absent means all. */
  studying?: string | undefined
}

// Every key is always set, even to undefined, because the router merges raw params into this result.
export const Route = createFileRoute("/_app/dashboard")({
  validateSearch: (search: Record<string, unknown>): DashboardSearch => ({
    preview:
      import.meta.env.PREVIEWS && isPreviewName(previewNames, search.preview)
        ? search.preview
        : undefined,
    studying: languageTagParam(search.studying),
  }),
  head: () => ({ meta: [{ title: messages.title }] }),
  // A preview is a fixed snapshot and never asks the API.
  loaderDeps: ({ search }) => ({
    preview: search.preview,
    studying: search.studying,
  }),
  loader: async ({ context, deps }) => {
    if (deps.preview !== undefined) {
      return
    }
    const [courses] = await Promise.all([
      context.queryClient.ensureQueryData(coursesQuery),
      context.queryClient.ensureQueryData(historyQuery),
    ])
    // A ?studying= the menu can't show is stale: drop it before the page renders.
    if (
      deps.studying !== undefined &&
      !studyingLanguages(otherCourses(courses)).includes(deps.studying)
    ) {
      throw redirect({ to: "/dashboard", search: {}, replace: true })
    }
    // Only a finished course invites a next one (#179). Never waited on: the
    // hero guesses the language until the catalog arrives.
    if (courses.some(isCourseFinished)) {
      void context.queryClient.prefetchQuery(catalogQuery)
    }
  },
  component: Dashboard,
  pendingComponent: DashboardPending,
  errorComponent: DashboardError,
})

function Dashboard(): JSX.Element {
  const { preview } = Route.useSearch()
  if (import.meta.env.PREVIEWS && preview !== undefined) {
    const seeded: DashboardPreview = dashboardPreviews[preview]
    if (seeded.loadFailed === true) {
      return <DashboardError error={new Error("preview")} reset={() => {}} />
    }
    return (
      <DashboardView metrics={seeded.metrics} catalog={seeded.catalog ?? []} />
    )
  }
  return <LiveDashboard />
}

/** Both queries stay subscribed, so numbers refresh on tab focus and after reviews save (`use-save-reviews.ts`). */
function LiveDashboard(): JSX.Element {
  const { data: courses } = useSuspenseQuery(coursesQuery)
  const { data: history } = useSuspenseQuery(historyQuery)
  const queryClient = useQueryClient()
  // A failed catalog only costs the suggestion: the hero links the language instead.
  const { data: catalog } = useQuery({
    ...catalogQuery,
    enabled: courses.some(isCourseFinished),
  })
  // Renders again at the reset even if the refetch answers the same data.
  const [, rerender] = useReducer((renders: number) => renders + 1, 0)
  // At the daily limit, the page goes back to normal by itself at the reset (#231).
  const { remaining, resetsAt } = history.reviewBudget
  const reopensAt = remaining === 0 ? resetsAt : null
  useEffect(() => {
    if (reopensAt === null) return
    const wait = Math.max(0, Date.parse(reopensAt) - Date.now()) + 1_000
    const timer = setTimeout(() => {
      rerender()
      void queryClient.invalidateQueries({ queryKey: historyQuery.queryKey })
    }, wait)
    return () => {
      clearTimeout(timer)
    }
  }, [reopensAt, queryClient])
  return (
    <DashboardView
      metrics={metricsFromApi(courses, history)}
      catalog={catalog}
    />
  )
}

function DashboardView({
  metrics,
  catalog,
}: {
  metrics: DashboardMetrics
  /** For a finished course's next one. `undefined` until it loads. */
  catalog: readonly CatalogCourse[] | undefined
}): JSX.Element {
  const viewer = useViewer()
  const search = Route.useSearch()
  const preview = search.preview
  const {
    courses: allCourses,
    dailyGoal,
    daysOfStudy,
    progressTrends,
    reviewBudget,
  } = metrics
  const now = new Date()
  const { clock, format } = useFormatters()
  const limit = reviewLimit(reviewBudget, now)
  // Why every study button is off, when the day's reviews are used up.
  const locked =
    limit.status === "reached"
      ? opensAgainMessage(limit.opensAt, now, { clock, format })
      : null

  // The hero, the week and the tip cover every course. The Studying menu
  // narrows only the list of other courses.
  const today = todayState(allCourses)
  const next =
    today.status === "no-courses"
      ? ({ kind: "catalog" } as const)
      : nextCourse(today.course, catalog)
  const others = otherCourses(allCourses)
  const languages = studyingLanguages(others)
  // Previews skip the loader, so a stale ?studying= is ignored here too.
  const studying =
    search.studying !== undefined && languages.includes(search.studying)
      ? search.studying
      : undefined
  const listedCourses =
    studying === undefined
      ? others
      : others.filter((course) => course.learningLanguage === studying)
  // Every tip leads to studying, which waits at the daily limit.
  const tip = limit.status === "reached" ? null : tipFor(allCourses, today)
  // One course is the usual start, and enough: the page doesn't nudge a new
  // learner toward a second one, so "Your other courses" waits until there is one.
  const hasOtherCourses = others.length > 0

  return (
    <Section padding="compact" className={pageClass}>
      {import.meta.env.PREVIEWS && preview !== undefined ? (
        <DashboardPreviewSwitcher current={preview} />
      ) : null}
      <DashboardGreeting
        name={viewer.displayName}
        hasCourses={allCourses.length > 0}
        now={now}
      />
      {today.status === "no-courses" ? (
        <div className="max-w-2xl">
          <StudyHero state={today} limit={limit} next={next} now={now} />
        </div>
      ) : (
        <>
          {/* DOM order is reading order, with no CSS order. The hero spans rows 1 and 2, and only row 2 is flexible,
              so row 1 is exactly as tall as This week and the tip starts right under it. */}
          <div className="@container">
            {/* Without other courses their row is left out, not left empty: an empty row would add a second gap. */}
            <div
              className={cn(
                "grid grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-10 @[56rem]:grid-cols-[minmax(0,1fr)_20rem]",
                hasOtherCourses
                  ? "@[56rem]:grid-rows-[auto_1fr_auto_auto]"
                  : "@[56rem]:grid-rows-[auto_1fr_auto]"
              )}
            >
              <div className="@[56rem]:col-start-1 @[56rem]:row-span-2 @[56rem]:row-start-1">
                <StudyHero state={today} limit={limit} next={next} now={now} />
              </div>
              <div className="@[56rem]:col-start-2 @[56rem]:row-start-1">
                <ThisWeek
                  days={dailyGoal.days}
                  target={dailyGoal.target}
                  now={now}
                  clearedToday={today.status === "caught-up"}
                  streakDays={daysOfStudy}
                />
              </div>
              {hasOtherCourses ? (
                <CourseList
                  courses={listedCourses}
                  locked={locked}
                  filter={
                    languages.length > 0 ? (
                      <LanguageFilter
                        languages={languages}
                        current={studying}
                      />
                    ) : null
                  }
                  className="@[56rem]:col-start-1 @[56rem]:row-start-3"
                />
              ) : null}
              {tip === null ? null : (
                // Spans the courses' row too, so a tall tip never pushes the courses down.
                <div className="@[56rem]:col-start-2 @[56rem]:row-span-2 @[56rem]:row-start-2">
                  <TipCard tip={tip} />
                </div>
              )}
              <div
                className={cn(
                  "@[56rem]:col-start-1",
                  hasOtherCourses
                    ? "@[56rem]:row-start-4"
                    : "@[56rem]:row-start-3"
                )}
              >
                <ProgressDisclosure
                  retentionPercent={progressTrends.retentionPercent}
                  newCardsThisMonth={progressTrends.newCardsThisMonth}
                  spelling={progressTrends.spelling}
                  wordsLearned={totalMastered(allCourses)}
                  courses={sortCourses(allCourses)}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </Section>
  )
}

/** Shown only if the courses take more than a second to arrive. */
function DashboardPending(): JSX.Element {
  return (
    <Section padding="compact" className="px-4 pt-4 sm:px-6 sm:pt-8">
      <LoadingRow label={messages.loading} />
    </Section>
  )
}

/**
 * Only the courses failed, so the greeting stays and the page keeps its shape.
 * Time of day: without the courses, a new learner can't be told apart.
 */
function DashboardError({ reset }: ErrorComponentProps): JSX.Element {
  const { preview } = Route.useSearch()
  // An ended session also lands here, on its way to /signin: no one to greet.
  const name = useViewerIfAny()?.displayName
  return (
    <Section padding="compact" className={pageClass}>
      {import.meta.env.PREVIEWS && preview !== undefined ? (
        <DashboardPreviewSwitcher current={preview} />
      ) : null}
      {name === undefined ? null : (
        <DashboardGreeting name={name} hasCourses now={new Date()} />
      )}
      <LoadErrorCard
        heading={messages.error.heading}
        // The greeting is the page's heading; this card is a part of it.
        level={name === undefined ? 1 : 2}
        body={messages.error.body}
        retry={{ label: messages.error.retry, reset }}
      />
    </Section>
  )
}

/** Development only: links between the seeded dashboard states. */
function DashboardPreviewSwitcher({
  current,
}: {
  current: PreviewName
}): JSX.Element {
  return (
    <PreviewSwitcher
      label="Dashboard previews"
      names={previewNames}
      current={current}
      renderLink={(name, props) => (
        <Link to="/dashboard" search={{ preview: name }} {...props} />
      )}
    />
  )
}
