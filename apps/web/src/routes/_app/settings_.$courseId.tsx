import { useRef, type JSX, type ReactNode } from "react"
import { useSuspenseQuery, type QueryClient } from "@tanstack/react-query"
import {
  Link,
  createFileRoute,
  notFound,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import {
  withCourseSettings,
  type CourseSetting,
  type CourseSettings,
} from "@workspace/schemas/api/course-settings"
import {
  DESIRED_RETENTION_CHOICES,
  type DesiredRetention,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { cn } from "@workspace/ui/lib/utils"
import { LanguageBadge } from "@/components/language-badge"
import { LoadErrorCard } from "@/components/load-error-card"
import { ApiError } from "@/lib/api"
import { useFormatters } from "@/lib/formatters"
import {
  catalogCourseQuery,
  courseSettingsQuery,
  coursesQuery,
  saveCourseSettings,
  settingsQuery,
} from "@/lib/queries"
import { useSettingsSave, type SettingsSave } from "@/lib/settings-save"
import {
  accountCardClass as cardClass,
  accountPageClass as pageClass,
} from "./-components/account-layout"
import {
  ChoiceList,
  NewWordsChoices,
  retentionKey,
  SaveStatus,
  SettingSwitch,
  settingMessages,
} from "./-components/setting-controls"
import { courseSettingsSeo, seoHead } from "@/lib/seo"

const messages = {
  // `course` is the course's title.
  back: "Learning Settings",
  heading: "Course settings",
  intro:
    "These apply only to this course. Anything you leave alone follows your Learning Settings.",
  saves: "Changes save as soon as you make them.",
  newWords: {
    legend: settingMessages.newWords.legend,
    hint: "How many new words this course gives you a day.",
  },
  autoPlay: settingMessages.autoPlay,
  retention: settingMessages.retention,
  follows: "Same as your Learning Settings.",
  own: "Only for this course.",
  // `value` is what Learning Settings has: "10", "On", "Balanced".
  learner: "Your Learning Settings: {value}.",
  reset: "Use Learning Settings",
  // `setting` is the card's name, so each button is told apart.
  resetLabel: "Use Learning Settings for {setting}",
  notFound: {
    heading: "We couldn't find that course",
    body: "It may have been removed, or the link is out of date.",
  },
  loadError: {
    heading: "We couldn't load this course's settings",
    body: "Check your connection, then try again.",
    retry: "Try again",
  },
} as const

type SettingsCourse = {
  courseId: string
  title: string
  learningLanguage: string
}

/** The course, from the dashboard's list, or the catalog's for one taken off it. */
async function findCourse(
  queryClient: QueryClient,
  courseId: string
): Promise<SettingsCourse> {
  const added = await queryClient.ensureQueryData(coursesQuery)
  const found = added.find((course) => course.courseId === courseId)
  return (
    found ?? (await queryClient.ensureQueryData(catalogCourseQuery(courseId)))
  )
}

export const Route = createFileRoute("/_app/settings_/$courseId")({
  loader: async ({ context: { queryClient }, params: { courseId } }) => {
    try {
      const [course] = await Promise.all([
        findCourse(queryClient, courseId),
        queryClient.ensureQueryData(settingsQuery),
        queryClient.ensureQueryData(courseSettingsQuery(courseId)),
      ])
      return {
        courseId: course.courseId,
        title: course.title,
        learningLanguage: course.learningLanguage,
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_FOUND") {
        throw notFound()
      }
      throw error
    }
  },
  head: ({ loaderData, params }) =>
    seoHead(courseSettingsSeo(params.courseId, loaderData?.title ?? "")),
  component: CourseSettingsPage,
  notFoundComponent: CourseNotFound,
  errorComponent: CourseSettingsError,
})

/** One course's settings (#315): each follows Learning Settings until the learner changes it here. */
function CourseSettingsPage(): JSX.Element {
  const course = Route.useLoaderData()
  const { data: learner } = useSuspenseQuery(settingsQuery)
  const { data: own } = useSuspenseQuery(courseSettingsQuery(course.courseId))
  const shown = withCourseSettings(learner, own)
  const props = { courseId: course.courseId, learner, own, shown }

  return (
    <div className={pageClass}>
      <div className="flex flex-col gap-3">
        <Link
          to="/settings"
          className={cn(
            buttonVariants({ variant: "ghost", size: "touch" }),
            // Text lines up with the page; the hover background keeps its padding.
            "-ms-3 self-start"
          )}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {messages.back}
        </Link>
        <div className="flex flex-col gap-2">
          <Heading>{messages.heading}</Heading>
          <p className="flex items-center gap-2 text-base font-semibold text-foreground-strong">
            <LanguageBadge tag={course.learningLanguage} />
            <span className="min-w-0 text-pretty wrap-break-word">
              {course.title}
            </span>
          </p>
          <Text variant="muted">{messages.intro}</Text>
          <Text variant="muted">{messages.saves}</Text>
        </div>
      </div>
      <NewWordsSection {...props} />
      <AutoPlaySection {...props} />
      <RetentionSection {...props} />
    </div>
  )
}

type SectionProps = {
  courseId: string
  learner: LearnerSettings
  /** What this course changed, `null` where it follows Learning Settings. */
  own: CourseSettings
  /** What applies here: the course's own over the learner's. */
  shown: LearnerSettings
}

/** One card's save of this course's settings: the three cards share one queue. */
function useSaveCourseSettings(
  courseId: string,
  own: CourseSettings
): SettingsSave<CourseSettings> {
  return useSettingsSave({
    queryKey: courseSettingsQuery(courseId).queryKey,
    shown: own,
    save: (settings, learnerId) =>
      saveCourseSettings(courseId, settings, learnerId),
  })
}

function NewWordsSection({
  courseId,
  learner,
  own,
  shown,
}: SectionProps): JSX.Element {
  const save = useSaveCourseSettings(courseId, own)
  const { number } = useFormatters()

  return (
    <section aria-labelledby="new-words-heading" className={cardClass}>
      <fieldset aria-describedby="new-words-hint new-words-source">
        <legend id="new-words-heading">
          <Heading level={2} size="3">
            {messages.newWords.legend}
          </Heading>
        </legend>
        <Text id="new-words-hint" className="mt-1">
          {messages.newWords.hint}
        </Text>
        <NewWordsChoices
          name="newWordsPerDay"
          checked={shown.newWordsPerDay}
          onChange={(newWordsPerDay) => {
            save.change({ newWordsPerDay })
          }}
        />
      </fieldset>
      <SourceNote
        id="new-words"
        setting="newWordsPerDay"
        own={own}
        learnerValue={number(learner.newWordsPerDay)}
        onReset={() => {
          save.change({ newWordsPerDay: null })
        }}
      />
      <SaveStatus save={save.status} />
    </section>
  )
}

function AutoPlaySection({
  courseId,
  learner,
  own,
  shown,
}: SectionProps): JSX.Element {
  const save = useSaveCourseSettings(courseId, own)
  const on = shown.autoPlay

  return (
    <section aria-labelledby="auto-play-heading" className={cardClass}>
      <SettingSwitch
        id="auto-play"
        label={
          <Heading id="auto-play-heading" level={2} size="3">
            {messages.autoPlay.label}
          </Heading>
        }
        checked={on}
        onChange={(autoPlay) => {
          save.change({ autoPlay })
        }}
      />
      <div id="auto-play-hint" className="mt-1">
        <Text>{messages.autoPlay.hint}</Text>
        {on ? null : <Text>{messages.autoPlay.offHint}</Text>}
      </div>
      <SourceNote
        id="auto-play"
        setting="autoPlay"
        own={own}
        learnerValue={
          learner.autoPlay ? settingMessages.on : settingMessages.off
        }
        onReset={() => {
          save.change({ autoPlay: null })
        }}
      />
      <SaveStatus save={save.status} />
    </section>
  )
}

function RetentionSection({
  courseId,
  learner,
  own,
  shown,
}: SectionProps): JSX.Element {
  const save = useSaveCourseSettings(courseId, own)
  const { format, percent } = useFormatters()

  return (
    <section aria-labelledby="retention-heading" className={cardClass}>
      <ChoiceList
        id="retention"
        legend={messages.retention.legend}
        hint={messages.retention.hint}
        choices={DESIRED_RETENTION_CHOICES.map((retention) => ({
          value: retention,
          ...messages.retention.choices[retentionKey(retention)],
          detail: format(messages.retention.remembered, {
            percent: percent(retention),
          }),
          // The app's default means little here: the note below names the learner's own.
          isDefault: false,
        }))}
        checked={shown.desiredRetention}
        onChange={(desiredRetention: DesiredRetention) => {
          save.change({ desiredRetention })
        }}
      />
      <Text className="mt-3">{messages.retention.later}</Text>
      <SourceNote
        id="retention"
        setting="desiredRetention"
        own={own}
        learnerValue={
          messages.retention.choices[retentionKey(learner.desiredRetention)]
            .title
        }
        onReset={() => {
          save.change({ desiredRetention: null })
        }}
      />
      <SaveStatus save={save.status} />
    </section>
  )
}

/** Each card's name, for its reset button's label. */
const settingNames = {
  newWordsPerDay: messages.newWords.legend,
  autoPlay: messages.autoPlay.label,
  desiredRetention: messages.retention.legend,
} as const satisfies Record<CourseSetting, string>

/**
 * Where a card's value comes from, in words: Learning Settings, or this course alone with the learner's own
 * value and a way back to it. Reset moves focus here, since its button goes.
 */
function SourceNote({
  id,
  setting,
  own,
  learnerValue,
  onReset,
}: {
  id: string
  setting: CourseSetting
  own: CourseSettings
  learnerValue: string
  onReset: () => void
}): JSX.Element {
  const { format } = useFormatters()
  const note = useRef<HTMLParagraphElement>(null)
  const changed = own[setting] !== null

  let text: ReactNode = messages.follows
  if (changed) {
    text = (
      <>
        <span className="font-semibold text-foreground">{messages.own}</span>{" "}
        {format(messages.learner, { value: learnerValue })}
      </>
    )
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-4">
      <p
        ref={note}
        id={`${id}-source`}
        tabIndex={-1}
        className="min-w-0 flex-1 basis-56 text-base text-pretty text-muted-foreground outline-none"
      >
        {text}
      </p>
      {changed ? (
        <Button
          variant="outline"
          size="touch"
          aria-label={format(messages.resetLabel, {
            setting: settingNames[setting],
          })}
          onClick={() => {
            onReset()
            note.current?.focus()
          }}
        >
          {messages.reset}
        </Button>
      ) : null}
    </div>
  )
}

function CourseNotFound(): JSX.Element {
  return (
    <div className={pageClass}>
      <LoadErrorCard
        heading={messages.notFound.heading}
        body={messages.notFound.body}
        className="max-w-none"
      />
    </div>
  )
}

function CourseSettingsError({ reset }: ErrorComponentProps): JSX.Element {
  return (
    <div className={pageClass}>
      <LoadErrorCard
        heading={messages.loadError.heading}
        body={messages.loadError.body}
        retry={{ label: messages.loadError.retry, reset }}
        className="max-w-none"
      />
    </div>
  )
}
