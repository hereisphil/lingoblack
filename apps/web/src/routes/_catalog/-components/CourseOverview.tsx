import type { JSX, ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import type { CatalogCourseDetail } from "@workspace/schemas/api/catalog"
import { Heading } from "@workspace/ui/components/heading"
import { BackLink } from "@/components/back-link"
import { Text } from "@workspace/ui/components/text"
import { LanguageBadge } from "@/components/language-badge"
import { StoryPart } from "@/components/story-part"
import { useFormatters } from "@/lib/formatters"
import { CourseFacts } from "./CourseFacts"

const messages = {
  back: "All courses",
  // What a beginner searches for, in a sentence (#212, docs/seo.md).
  keywords: {
    one: "{count} first {language} word for beginners, with a mnemonic story.",
    other:
      "{count} first {language} words for beginners, with mnemonic stories.",
  },
  sampleHeading: "First words",
  sampleIntro: "You'll meet these first.",
  // Each course links its language's guide, and the guide links back (#212, docs/seo.md).
  guides: {
    es: "New to memory stories? Read <guide>how to remember Spanish words</guide>.",
    fr: "New to memory stories? Read <guide>how to remember French words</guide>.",
  },
  aboutHeading: "About this course",
  source: "Source",
  license: "License",
  credit: "Credit",
} as const

const guidePaths = {
  es: "/blog/how-to-remember-spanish-words",
  fr: "/blog/how-to-remember-french-words",
} as const

function hasGuide(language: string): language is keyof typeof guidePaths {
  return language in guidePaths
}

/** Back to the catalog: shown on the overview and on its not-found state. */
export function BackToCourses(): JSX.Element {
  return <BackLink to="/courses">{messages.back}</BackLink>
}

/**
 * One course's page (#174): what it teaches, its first words and where they
 * came from. `actions` is the buttons, which depend on who is looking.
 */
export function CourseOverview({
  course,
  actions,
}: {
  course: CatalogCourseDetail
  actions: ReactNode
}): JSX.Element {
  const { plural, languageName, rich } = useFormatters()
  const language = course.learningLanguage

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <BackToCourses />
        <div className="flex items-start gap-4">
          <LanguageBadge tag={course.learningLanguage} size="lg" />
          <div className="flex min-w-0 flex-col gap-2">
            <Heading level={1} size="2" className="text-pretty wrap-break-word">
              {course.title}
            </Heading>
            <Text className="text-pretty wrap-break-word">
              {plural(course.wordCount, messages.keywords, {
                language: languageName(course.learningLanguage),
              })}
            </Text>
            <Text variant="lead" className="text-pretty wrap-break-word">
              {course.description}
            </Text>
            <CourseFacts course={course} />
          </div>
        </div>
      </div>

      {actions}

      {course.sampleWords.length === 0 ? null : (
        <section
          aria-labelledby="sample-heading"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <Heading id="sample-heading" level={2} size="3">
              {messages.sampleHeading}
            </Heading>
            <Text variant="muted">{messages.sampleIntro}</Text>
          </div>
          <ul className="divide-y rounded-xl border bg-card shadow-xs dark:shadow-none">
            {course.sampleWords.map((word) => (
              <li key={word.cardId} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <span className="flex min-w-0 flex-col">
                    <span
                      lang={course.learningLanguage}
                      className="text-lg font-semibold wrap-break-word text-foreground-strong"
                    >
                      {word.term}
                    </span>
                    <span
                      translate="no"
                      className="text-base wrap-break-word text-muted-foreground"
                    >
                      {word.phonetic}
                    </span>
                  </span>
                  <span
                    lang={course.answerLanguage}
                    className="text-base wrap-break-word text-foreground"
                  >
                    {word.answers[0]}
                  </span>
                </div>
                {word.mnemonic === null ? null : (
                  <p
                    lang={word.mnemonic.contentLocale}
                    className="text-base leading-relaxed wrap-break-word text-foreground"
                  >
                    {word.mnemonic.story.map((part, index) => (
                      // Parts never reorder, so their position is a stable key.
                      <StoryPart
                        key={index}
                        part={part}
                        learningLanguage={course.learningLanguage}
                      />
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasGuide(language) ? (
        <Text className="wrap-break-word">
          {rich(messages.guides[language], {
            guide: (chunk) => (
              <Link
                to={guidePaths[language]}
                className="font-semibold text-link underline underline-offset-4"
              >
                {chunk}
              </Link>
            ),
          })}
        </Text>
      ) : null}

      <section aria-labelledby="about-heading" className="flex flex-col gap-3">
        <Heading id="about-heading" level={2} size="3">
          {messages.aboutHeading}
        </Heading>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-base">
          <dt className="font-semibold text-foreground">{messages.source}</dt>
          <dd className="wrap-break-word text-foreground">{course.source}</dd>
          <dt className="font-semibold text-foreground">{messages.license}</dt>
          <dd className="wrap-break-word text-foreground">{course.license}</dd>
          {course.attribution === null ? null : (
            <>
              <dt className="font-semibold text-foreground">
                {messages.credit}
              </dt>
              <dd className="wrap-break-word text-foreground">
                {course.attribution}
              </dd>
            </>
          )}
        </dl>
      </section>
    </div>
  )
}
