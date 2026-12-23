import type { JSX } from "react"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import {
  Link,
  createFileRoute,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import {
  DEFAULT_LEARNER_SETTINGS,
  DESIRED_RETENTION_CHOICES,
  GRADING_MODE_CHOICES,
  type DesiredRetention,
  type GradingModeData,
  type LearnerSettings,
} from "@workspace/schemas/api/settings"
import { languageSubtag } from "@workspace/schemas/locale/language-tag"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { LanguageBadge } from "@/components/language-badge"
import { LoadErrorCard } from "@/components/load-error-card"
import { useFormatters } from "@/lib/formatters"
import { learningLanguages } from "@/lib/learning-languages"
import { coursesQuery, saveSettings, settingsQuery } from "@/lib/queries"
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
import { pageHead } from "@/lib/seo"

const messages = {
  heading: "Learning Settings",
  intro: "Changes save as soon as you make them.",
  newWords: settingMessages.newWords,
  autoPlay: settingMessages.autoPlay,
  retention: settingMessages.retention,
  // #134: for a class, where the answers are a tab away.
  classroomMode: {
    label: "Classroom mode",
    hint: "Your session pauses and hides the card whenever you leave this window.",
    offHint:
      "You can always pause a session yourself, with Pause or the P key.",
  },
  // Plain words for the grading modes (#133). Never FSRS's grade names here.
  grading: {
    legend: "How you grade words",
    hint: "After each answer, you say how it went.",
    choices: {
      assistive: {
        title: "Guided",
        body: "Your answer settles most of it. You choose only when it can't.",
      },
      simple: {
        title: "Simple",
        body: "Two choices every time: Missed it or Got it.",
      },
      full: {
        title: "Detailed",
        body: "Four choices after every word, from Missed it to Easy.",
      },
    },
  },
  fsrsNames: {
    label: "Use classic flashcard button names",
    hint: "The buttons say Again, Hard, Good and Easy, as in Anki.",
  },
  // #147: per language, so a learner can be strict in one and not another.
  strictSpelling: {
    label: "Strict spelling",
    hint: "Words you type must be written exactly. Accents, capitals and punctuation all count.",
    later:
      "A word you remember still counts as remembered. Its spelling is practiced on its own.",
    none: "Add a course, then choose strict spelling for its language.",
  },
  // #315: a course can have its own.
  courses: {
    heading: "Settings for one course",
    hint: "Give a course its own new words, sound or review goal.",
  },
  loadError: {
    heading: "We couldn't load your settings",
    body: "Check your connection, then try again.",
    retry: "Try again",
  },
} as const

export const Route = createFileRoute("/_app/settings")({
  head: () => pageHead("/settings"),
  loader: async ({ context }) => {
    // The courses name the languages strict spelling can be chosen for. Without them, settings still load.
    const courses = context.queryClient
      .ensureQueryData(coursesQuery)
      .catch(() => [])
    const [settings] = await Promise.all([
      context.queryClient.ensureQueryData(settingsQuery),
      courses,
    ])
    return settings
  },
  component: Settings,
  errorComponent: SettingsError,
})

/** Learning Settings (#249): new words a day, auto-play, Classroom mode (#134), grading (#133) and strict spelling (#147). */
function Settings(): JSX.Element {
  const { data: settings } = useSuspenseQuery(settingsQuery)

  return (
    <div className={pageClass}>
      <div className="flex flex-col gap-2">
        <Heading>{messages.heading}</Heading>
        <Text variant="muted">{messages.intro}</Text>
      </div>
      <NewWordsSection settings={settings} />
      <SwitchSection settings={settings} setting="autoPlay" />
      <SwitchSection settings={settings} setting="classroomMode" />
      <GradingSection settings={settings} />
      <StrictSpellingSection settings={settings} />
      <RetentionSection settings={settings} />
      <CourseSettingsLinks />
    </div>
  )
}

/** One card's save of Learning Settings: every card shares one queue. */
function useSaveSettings(
  shown: LearnerSettings
): SettingsSave<LearnerSettings> {
  return useSettingsSave({
    queryKey: settingsQuery.queryKey,
    shown,
    save: saveSettings,
  })
}

function NewWordsSection({
  settings,
}: {
  settings: LearnerSettings
}): JSX.Element {
  const save = useSaveSettings(settings)

  return (
    <section aria-labelledby="new-words-heading" className={cardClass}>
      <fieldset aria-describedby="new-words-hint">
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
          checked={settings.newWordsPerDay}
          onChange={(newWordsPerDay) => {
            save.change({ newWordsPerDay })
          }}
        />
      </fieldset>
      <SaveStatus save={save.status} />
    </section>
  )
}

/** The settings that are on or off, each a switch with what it does. */
type SwitchSetting = "autoPlay" | "classroomMode"

/** Each switch's id: its heading is `${id}-heading`, its hint `${id}-hint`. */
const switchIds = {
  autoPlay: "auto-play",
  classroomMode: "classroom-mode",
} as const satisfies Record<SwitchSetting, string>

function SwitchSection({
  settings,
  setting,
}: {
  settings: LearnerSettings
  setting: SwitchSetting
}): JSX.Element {
  const save = useSaveSettings(settings)
  const copy = messages[setting]
  const id = switchIds[setting]
  const on = settings[setting]

  return (
    <section aria-labelledby={`${id}-heading`} className={cardClass}>
      <SettingSwitch
        id={id}
        label={
          <Heading id={`${id}-heading`} level={2} size="3">
            {copy.label}
          </Heading>
        }
        checked={on}
        onChange={(checked) => {
          save.change({ [setting]: checked })
        }}
      />
      <div id={`${id}-hint`} className="mt-1">
        <Text>{copy.hint}</Text>
        {on ? null : <Text>{copy.offHint}</Text>}
      </div>
      <SaveStatus save={save.status} />
    </section>
  )
}

/** Guided, simple or detailed grading (#133), and the switch for classic button names. */
function GradingSection({
  settings,
}: {
  settings: LearnerSettings
}): JSX.Element {
  const save = useSaveSettings(settings)

  return (
    <section aria-labelledby="grading-heading" className={cardClass}>
      <ChoiceList
        id="grading"
        legend={messages.grading.legend}
        hint={messages.grading.hint}
        choices={GRADING_MODE_CHOICES.map((mode) => ({
          value: mode,
          ...messages.grading.choices[mode],
          isDefault: mode === DEFAULT_LEARNER_SETTINGS.gradingMode,
        }))}
        checked={settings.gradingMode}
        onChange={(gradingMode: GradingModeData) => {
          save.change({ gradingMode })
        }}
      />
      <div className="mt-6 border-t pt-4">
        <SettingSwitch
          id="fsrs-names"
          label={
            <h3 id="fsrs-names-heading" className="text-base font-semibold">
              {messages.fsrsNames.label}
            </h3>
          }
          checked={settings.showFsrsNames}
          onChange={(showFsrsNames) => {
            save.change({ showFsrsNames })
          }}
        />
        <Text id="fsrs-names-hint" className="mt-1">
          {messages.fsrsNames.hint}
        </Text>
      </div>
      <SaveStatus save={save.status} />
    </section>
  )
}

/**
 * Strict spelling (#147): a switch for each language the learner studies, and any
 * already chosen. Off by default, and never worked out from the interface language.
 */
function StrictSpellingSection({
  settings,
}: {
  settings: LearnerSettings
}): JSX.Element {
  const save = useSaveSettings(settings)
  const { languageName } = useFormatters()
  const { data: courses = [] } = useQuery(coursesQuery)
  const strict = settings.strictSpelling
  const languages = [
    ...new Set([...learningLanguages(courses).map(languageSubtag), ...strict]),
  ]

  return (
    <section aria-labelledby="strict-spelling-heading" className={cardClass}>
      <Heading id="strict-spelling-heading" level={2} size="3">
        {messages.strictSpelling.label}
      </Heading>
      <div id="strict-spelling-hint" className="mt-1">
        <Text>{messages.strictSpelling.hint}</Text>
        <Text>{messages.strictSpelling.later}</Text>
      </div>
      {languages.length === 0 ? (
        <Text className="mt-4">{messages.strictSpelling.none}</Text>
      ) : (
        <ul className="mt-4 flex flex-col divide-y border-t">
          {languages.map((language) => (
            <li key={language} className="py-2">
              <SettingSwitch
                id={`strict-spelling-${language}`}
                label={
                  <h3
                    id={`strict-spelling-${language}-heading`}
                    className="text-base font-semibold"
                  >
                    {languageName(language)}
                  </h3>
                }
                checked={strict.includes(language)}
                describedBy="strict-spelling-hint"
                onChange={(checked) => {
                  // From the latest list, so two quick switches both count.
                  save.change((latest) => ({
                    strictSpelling: checked
                      ? [...latest.strictSpelling, language]
                      : latest.strictSpelling.filter(
                          (other) => other !== language
                        ),
                  }))
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <SaveStatus save={save.status} />
    </section>
  )
}

/** The review goal (#133): FSRS's desired retention, in words remembered. */
function RetentionSection({
  settings,
}: {
  settings: LearnerSettings
}): JSX.Element {
  const save = useSaveSettings(settings)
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
          isDefault: retention === DEFAULT_LEARNER_SETTINGS.desiredRetention,
        }))}
        checked={settings.desiredRetention}
        onChange={(desiredRetention: DesiredRetention) => {
          save.change({ desiredRetention })
        }}
      />
      <Text className="mt-3">{messages.retention.later}</Text>
      <SaveStatus save={save.status} />
    </section>
  )
}

/**
 * Each added course, linking to its own settings (#315). Left out until the
 * courses load, and when there are none.
 */
function CourseSettingsLinks(): JSX.Element | null {
  const { data: courses } = useQuery(coursesQuery)
  if (courses === undefined || courses.length === 0) return null

  return (
    <section aria-labelledby="course-settings-heading" className={cardClass}>
      <Heading id="course-settings-heading" level={2} size="3">
        {messages.courses.heading}
      </Heading>
      <Text className="mt-1">{messages.courses.hint}</Text>
      <ul className="mt-4 divide-y rounded-lg border border-border-strong">
        {courses.map((course) => (
          <li key={course.courseId}>
            <Link
              to="/settings/$courseId"
              params={{ courseId: course.courseId }}
              className="flex min-h-11 items-center gap-3 px-3 py-2 text-base font-semibold text-foreground-strong first:rounded-t-lg last:rounded-b-lg hover:bg-muted"
            >
              <LanguageBadge tag={course.learningLanguage} />
              <span className="min-w-0 flex-1 text-pretty wrap-break-word">
                {course.title}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground rtl:rotate-180"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SettingsError({ reset }: ErrorComponentProps): JSX.Element {
  return (
    <div className={pageClass}>
      <LoadErrorCard
        heading={messages.loadError.heading}
        body={messages.loadError.body}
        retry={{ label: messages.loadError.retry, reset }}
        // As wide as the settings cards it stands in for.
        className="max-w-none"
      />
    </div>
  )
}
