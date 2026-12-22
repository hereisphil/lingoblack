import { useRef, type JSX, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Check, Clock, PartyPopper, Timer } from "lucide-react"
import { isCourseFinished } from "@workspace/core/study/course-progress"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { addDays, localDateKey } from "@/lib/dates"
import { useFormatters, type Formatters } from "@/lib/formatters"
import { learnMoreLink } from "@/lib/study-links"
import { opensAgainMessage, type ReviewLimit } from "@/lib/review-limit"
import type { DashboardCourse } from "./dashboard-metrics"
import {
  courseTotal,
  startedCount,
  type KeepGoing,
  type NextCourse,
  type TodayState,
} from "./dashboard-model"
import { LanguageBadge } from "@/components/language-badge"
import { useNextCourseDismissed } from "./next-course-dismissal"

const messages = {
  review: {
    count: {
      one: "<n>{count}</n> word to review",
      other: "<n>{count}</n> words to review",
    },
    duration: "About {duration}",
    start: "Start review",
    startLabel: {
      one: "Start review, {count} word in {course}",
      other: "Start review, {count} words in {course}",
    },
    learnNew: {
      one: "Learn {count} new word",
      other: "Learn {count} new words",
    },
    learnNewLabel: {
      one: "Learn {count} new word in {course}",
      other: "Learn {count} new words in {course}",
    },
    // Speed Review (#134): the same words, each against a countdown. Opt in, never the default.
    speed: "Try a speed review",
    speedLabel: {
      one: "Try a speed review, {count} word in {course}, with a countdown on each",
      other:
        "Try a speed review, {count} words in {course}, with a countdown on each",
    },
  },
  learn: {
    count: {
      one: "<n>{count}</n> new word to learn",
      other: "<n>{count}</n> new words to learn",
    },
    nothingToReview: "Nothing to review right now.",
    start: "Start learning",
    startLabel: {
      one: "Start learning, {count} new word in {course}",
      other: "Start learning, {count} new words in {course}",
    },
  },
  done: {
    heading: "All done for today",
    detail: "Nothing to review right now. Check back later.",
    keepGoing: "Want to keep going?",
    learnMore: {
      one: "Learn {count} more new word",
      other: "Learn {count} more new words",
    },
    learnMoreCost: "Each new word means a few short reviews later.",
    practice: {
      one: "Practice {count} tricky word",
      other: "Practice {count} tricky words",
    },
    findAnother: "Find another course",
  },
  // Every word started (#179). Reviewing a finished course is a fine place to be.
  finished: {
    heading: "You finished this course!",
    nextReview: {
      today: "Your next review is today at {time}.",
      tomorrow: "Your next review is tomorrow at {time}.",
      later: "Your next review is on {date}.",
    },
    // An invitation, never a push: the learner may stay right here.
    moreOf: "Ready for more {language}?",
    tryNext: "Try {course} next.",
    seeNext: "See the next course",
    seeNextLabel: "See the next course, {course}",
    findMore: "Find more {language} courses",
    notNow: "Not now",
    notNowLabel: "Not now, hide this suggestion",
  },
  // The API's daily review limit (#231). Most learners never see either.
  limit: {
    close: {
      one: "{count} answer left for today.",
      other: "{count} answers left for today.",
    },
    heading: "That's all for today",
    detail: "You reached today's review limit.",
  },
  empty: {
    heading: "Pick your first course",
    detail: "Courses are word lists with memory tricks.",
    find: "Find a course",
  },
  progress: {
    one: "{started} of {count} word started",
    other: "{started} of {count} words started",
  },
  // A finished course counts learned words instead: every word is started.
  learned: {
    one: "{learned} of {count} word learned",
    other: "{learned} of {count} words learned",
  },
} as const

const headingId = "study-hero-heading"

// The hero sizes itself by its own width (a container query), so a landscape
// phone and a desktop column get the same layout at the same width.
const actionsClass =
  "flex flex-col gap-2 @min-[520px]:flex-row @min-[520px]:gap-3"
const mainButtonClass = cn(
  buttonVariants({ variant: "cta", size: "touch-xl" }),
  "w-full @min-[520px]:w-auto @min-[520px]:min-w-70"
)
const quietButtonClass = cn(
  buttonVariants({ variant: "hero-quiet", size: "touch-lg" }),
  "w-full @min-[520px]:w-auto"
)
// 24 px on phones, 30 px from 640 px: the greeting's size, for states with no number.
const headlineClass =
  "font-heading text-2xl font-bold text-pretty text-hero-foreground sm:text-3xl"
const mutedClass = "text-lg text-hero-muted-foreground"
// Text stays at a readable width (480 px). Buttons may use the full row. The
// free space on the end side is kept for mnemonic pictures later.
const textBlockClass = "flex max-w-120 flex-col gap-1"

function CourseHeading({ course }: { course: DashboardCourse }): JSX.Element {
  return (
    <div className="flex max-w-120 items-center gap-3">
      <LanguageBadge tag={course.learningLanguage} size="hero" tone="hero" />
      <h2
        id={headingId}
        className="min-w-0 font-heading text-lg font-semibold text-pretty wrap-break-word"
      >
        {course.title}
      </h2>
    </div>
  )
}

/** "16" on a line of its own at 56 or 72 px, then its phrase. One sentence for translators. */
function BigCount({
  count,
  message,
}: {
  count: number
  message: { one: string; other: string }
}): JSX.Element {
  const { rich } = useFormatters()

  return (
    <p className="text-xl font-semibold">
      {rich(
        message,
        {
          n: (text) => (
            <span className="block font-heading text-[3.5rem] leading-none font-bold tracking-tight tabular-nums @min-[520px]:text-7xl">
              {text}
            </span>
          ),
        },
        { count }
      )}
    </p>
  )
}

/**
 * One fill for the words started, or learned once all are started. The
 * sentence carries the numbers, so the bar is hidden from screen readers.
 */
function CourseProgress({ course }: { course: DashboardCourse }): JSX.Element {
  const { plural } = useFormatters()
  const total = courseTotal(course)
  const finished = isCourseFinished(course)
  const filled = finished ? course.masteredCount : startedCount(course)
  const share = total > 0 ? (filled / total) * 100 : 0

  return (
    <div className="flex max-w-120 flex-col gap-2">
      <div
        aria-hidden="true"
        className="h-2 overflow-hidden rounded-full bg-hero-chip"
      >
        <div
          className="h-full rounded-full bg-hero-foreground"
          style={{ width: `${share}%` }}
        />
      </div>
      <p className="text-base text-hero-muted-foreground tabular-nums">
        {finished
          ? plural(total, messages.learned, { learned: course.masteredCount })
          : plural(total, messages.progress, { started: filled })}
      </p>
    </div>
  )
}

function ReviewContent({
  state,
}: {
  state: Extract<TodayState, { status: "review" }>
}): JSX.Element {
  const { format, plural, duration } = useFormatters()
  const { dueCount, minutes, course } = state

  return (
    <>
      <div className={textBlockClass}>
        <BigCount count={dueCount} message={messages.review.count} />
        <p className={mutedClass}>
          {format(messages.review.duration, { duration: duration(minutes) })}
        </p>
      </div>
      <div className={actionsClass}>
        <Link
          to="/study/$courseId"
          params={{ courseId: course.courseId }}
          search={{ mode: "review" }}
          aria-label={plural(dueCount, messages.review.startLabel, {
            course: course.title,
          })}
          className={mainButtonClass}
        >
          {messages.review.start}
        </Link>
        {course.newAvailable > 0 ? (
          <Link
            to="/study/$courseId"
            params={{ courseId: course.courseId }}
            search={{ mode: "learn" }}
            aria-label={plural(
              course.newAvailable,
              messages.review.learnNewLabel,
              { course: course.title }
            )}
            className={quietButtonClass}
          >
            {plural(course.newAvailable, messages.review.learnNew)}
          </Link>
        ) : null}
      </div>
      <Link
        to="/study/$courseId"
        params={{ courseId: course.courseId }}
        search={{ mode: "review", speed: true }}
        aria-label={plural(dueCount, messages.review.speedLabel, {
          course: course.title,
        })}
        className="inline-flex min-h-11 items-center gap-2 self-start text-base font-semibold text-hero-foreground underline decoration-hero-muted-foreground underline-offset-4 hover:decoration-hero-foreground"
      >
        <Timer aria-hidden="true" className="size-5 shrink-0" />
        {messages.review.speed}
      </Link>
      {/* Under the button, so Start review keeps its place on a small phone. */}
      {isCourseFinished(course) ? (
        <p className="flex max-w-120 items-center gap-2 text-lg font-semibold">
          <Check aria-hidden="true" className="size-5 shrink-0" />
          {messages.finished.heading}
        </p>
      ) : null}
    </>
  )
}

function LearnContent({ course }: { course: DashboardCourse }): JSX.Element {
  const { plural } = useFormatters()

  return (
    <>
      <div className={textBlockClass}>
        <BigCount count={course.newAvailable} message={messages.learn.count} />
        <p className={mutedClass}>{messages.learn.nothingToReview}</p>
      </div>
      <div className={actionsClass}>
        <Link
          to="/study/$courseId"
          params={{ courseId: course.courseId }}
          search={{ mode: "learn" }}
          aria-label={plural(course.newAvailable, messages.learn.startLabel, {
            course: course.title,
          })}
          className={mainButtonClass}
        >
          {messages.learn.start}
        </Link>
      </div>
    </>
  )
}

function KeepGoingActions({
  keepGoing,
}: {
  keepGoing: KeepGoing
}): JSX.Element {
  const { plural } = useFormatters()
  const { course, extraNew, trickyCount } = keepGoing

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-120 font-semibold">{messages.done.keepGoing}</p>
      <div className={actionsClass}>
        {extraNew > 0 ? (
          <Link
            {...learnMoreLink(course.courseId, extraNew)}
            className={quietButtonClass}
          >
            {plural(extraNew, messages.done.learnMore)}
          </Link>
        ) : null}
        {trickyCount > 0 ? (
          <Link
            to="/study/$courseId"
            params={{ courseId: course.courseId }}
            search={{ mode: "practice" }}
            className={quietButtonClass}
          >
            {plural(trickyCount, messages.done.practice)}
          </Link>
        ) : null}
      </div>
      {extraNew > 0 ? (
        <p className="max-w-120 text-base text-hero-muted-foreground">
          {messages.done.learnMoreCost}
        </p>
      ) : null}
    </div>
  )
}

/** No amber button on purpose: when everything is done, the right next step is to stop. */
function DoneContent({
  course,
  keepGoing,
}: {
  course: DashboardCourse
  keepGoing: KeepGoing | null
}): JSX.Element {
  return (
    <>
      <div className="flex flex-col gap-3">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-full bg-hero-chip"
        >
          <Check className="size-7" strokeWidth={2.5} />
        </span>
        <div className={textBlockClass}>
          <p className={headlineClass}>{messages.done.heading}</p>
          <p className={mutedClass}>{messages.done.detail}</p>
        </div>
      </div>
      {keepGoing === null ? (
        <div className={actionsClass}>
          {/* Most learners study one language: start with more of the same (#179). */}
          <Link
            to="/courses"
            search={{ language: course.learningLanguage }}
            className={quietButtonClass}
          >
            {messages.done.findAnother}
          </Link>
        </div>
      ) : (
        <KeepGoingActions keepGoing={keepGoing} />
      )}
    </>
  )
}

/** "Your next review is tomorrow at 7:02 AM.", where the learner is. */
function nextReviewMessage(
  at: Date,
  now: Date,
  { clock, day, format }: Pick<Formatters, "clock" | "day" | "format">
): string {
  const { nextReview } = messages.finished
  const key = localDateKey(at)
  if (key <= localDateKey(now)) {
    return format(nextReview.today, { time: clock(at) })
  }
  if (key === localDateKey(addDays(now, 1))) {
    return format(nextReview.tomorrow, { time: clock(at) })
  }
  return format(nextReview.later, { date: day(at) })
}

/**
 * Every word started and nothing to review: a quiet celebration, when the
 * next review comes, and where more of the same language waits (#179).
 */
function FinishedContent({
  course,
  keepGoing,
  next,
  now,
}: {
  course: DashboardCourse
  keepGoing: KeepGoing | null
  next: NextCourse
  now: Date
}): JSX.Element {
  const formatters = useFormatters()
  const { plural, format, languageName } = formatters
  const trickyCount = keepGoing?.trickyCount ?? 0
  // Set aside for good, in this browser. The celebration stays.
  const [dismissed, dismiss] = useNextCourseDismissed(course.courseId)
  const invite = !dismissed
  // Where focus goes when the button that had it disappears.
  const headlineRef = useRef<HTMLParagraphElement>(null)

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Decoration: on a phone, the room goes to the way on. */}
        <span
          aria-hidden="true"
          className="hidden size-12 place-items-center rounded-full bg-hero-chip @min-[520px]:grid"
        >
          <PartyPopper className="size-7" strokeWidth={2.25} />
        </span>
        <div className={textBlockClass}>
          <p
            ref={headlineRef}
            tabIndex={-1}
            className={cn(headlineClass, "outline-none")}
          >
            {messages.finished.heading}
          </p>
          {course.nextReviewAt === null ? null : (
            <p className={mutedClass}>
              {nextReviewMessage(
                new Date(course.nextReviewAt),
                now,
                formatters
              )}
            </p>
          )}
        </div>
      </div>
      {invite || trickyCount > 0 ? (
        <div className="flex flex-col gap-3">
          {!invite || next.kind === "catalog" ? null : (
            <div className={textBlockClass}>
              <p className="font-semibold">
                {format(messages.finished.moreOf, {
                  language: languageName(course.learningLanguage),
                })}
              </p>
              {next.kind === "course" ? (
                <p className="text-base text-pretty text-hero-muted-foreground">
                  {format(messages.finished.tryNext, {
                    course: next.course.title,
                  })}
                </p>
              ) : null}
            </div>
          )}
          <div className={actionsClass}>
            {invite ? <NextCourseLink next={next} /> : null}
            {trickyCount > 0 ? (
              <Link
                to="/study/$courseId"
                params={{ courseId: course.courseId }}
                search={{ mode: "practice" }}
                className={quietButtonClass}
              >
                {plural(trickyCount, messages.done.practice)}
              </Link>
            ) : null}
            {invite ? (
              <Button
                variant="ghost"
                size="touch-lg"
                aria-label={messages.finished.notNowLabel}
                onClick={() => {
                  dismiss()
                  headlineRef.current?.focus()
                }}
                className="font-semibold text-hero-foreground hover:bg-hero-chip-hover hover:text-hero-foreground dark:hover:bg-hero-chip-hover"
              >
                {messages.finished.notNow}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  )
}

/** The way to the next course: its overview, where adding it is one tap. */
function NextCourseLink({ next }: { next: NextCourse }): JSX.Element {
  const { format, languageName } = useFormatters()

  switch (next.kind) {
    case "course":
      return (
        <Link
          to="/courses/$courseId"
          params={{ courseId: next.course.courseId }}
          aria-label={format(messages.finished.seeNextLabel, {
            course: next.course.title,
          })}
          className={quietButtonClass}
        >
          {messages.finished.seeNext}
        </Link>
      )
    case "language":
      return (
        <Link
          to="/courses"
          search={{ language: next.language }}
          className={quietButtonClass}
        >
          {format(messages.finished.findMore, {
            language: languageName(next.language),
          })}
        </Link>
      )
    case "catalog":
      return (
        <Link to="/courses" className={quietButtonClass}>
          {messages.done.findAnother}
        </Link>
      )
  }
}

/** At the daily review limit: no button, because there is nothing to start until it resets. */
function RestContent({
  opensAt,
  now,
}: {
  opensAt: Date | null
  now: Date
}): JSX.Element {
  const { clock, format } = useFormatters()

  return (
    <div className="flex flex-col gap-3">
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-full bg-hero-chip"
      >
        <Clock className="size-7" strokeWidth={2.5} />
      </span>
      <div className={textBlockClass}>
        <p className={headlineClass}>{messages.limit.heading}</p>
        <p className={mutedClass}>{messages.limit.detail}</p>
        <p className={mutedClass}>
          {opensAgainMessage(opensAt, now, { clock, format })}
        </p>
      </div>
    </div>
  )
}

/** Shown only near the daily limit, so it stays quiet until it matters. */
function LimitNote({ remaining }: { remaining: number }): JSX.Element {
  const { plural } = useFormatters()

  return (
    <p className="flex max-w-120 items-center gap-2 text-base text-hero-muted-foreground tabular-nums">
      <Clock aria-hidden="true" className="size-4 shrink-0" />
      {plural(remaining, messages.limit.close)}
    </p>
  )
}

function EmptyContent(): JSX.Element {
  return (
    <>
      <div className={cn(textBlockClass, "gap-2")}>
        <h2 id={headingId} className={headlineClass}>
          {messages.empty.heading}
        </h2>
        <p className={mutedClass}>{messages.empty.detail}</p>
      </div>
      <div className={actionsClass}>
        <Link to="/courses" className={mainButtonClass}>
          {messages.empty.find}
        </Link>
      </div>
    </>
  )
}

function HeroFrame({ children }: { children: ReactNode }): JSX.Element {
  return (
    <section
      aria-labelledby={headingId}
      // --ring is reset so focus outlines inside the black panel use its own white ring.
      className="@container rounded-2xl border border-transparent bg-hero text-hero-foreground shadow-(--hero-shadow) [--ring:var(--hero-ring)] dark:border-hero-border"
    >
      <div className="flex flex-col gap-5 p-4 @min-[520px]:gap-6 @min-[520px]:p-8">
        {children}
      </div>
    </section>
  )
}

/** The one thing to do today: the focus course, its count and its button. */
export function StudyHero({
  state,
  limit,
  next,
  now,
}: {
  state: TodayState
  /** The day's review budget (#231). */
  limit: ReviewLimit
  /** Where a finished course invites the learner next (#179). */
  next: NextCourse
  now: Date
}): JSX.Element {
  if (state.status === "no-courses") {
    return (
      <HeroFrame>
        <EmptyContent />
      </HeroFrame>
    )
  }
  return (
    <HeroFrame>
      <CourseHeading course={state.course} />
      {limit.status === "reached" ? (
        <RestContent opensAt={limit.opensAt} now={now} />
      ) : (
        <>
          <TodayContent state={state} next={next} now={now} />
          {limit.status === "close" ? (
            <LimitNote remaining={limit.remaining} />
          ) : null}
        </>
      )}
      <CourseProgress course={state.course} />
    </HeroFrame>
  )
}

function TodayContent({
  state,
  next,
  now,
}: {
  state: Exclude<TodayState, { status: "no-courses" }>
  next: NextCourse
  now: Date
}): JSX.Element {
  switch (state.status) {
    case "review":
      return <ReviewContent state={state} />
    case "learn":
      return <LearnContent course={state.course} />
    case "caught-up":
      return isCourseFinished(state.course) ? (
        <FinishedContent
          course={state.course}
          keepGoing={state.keepGoing}
          next={next}
          now={now}
        />
      ) : (
        <DoneContent course={state.course} keepGoing={state.keepGoing} />
      )
  }
}
