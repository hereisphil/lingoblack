import type { JSX, ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { BRAND } from "@workspace/schemas/brand"
import { Button } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Section } from "@workspace/ui/components/section"
import { Spinner } from "@workspace/ui/components/spinner"
import { useFormatters } from "@/lib/formatters"
import { catalogQuery } from "@/lib/queries"
import { FACTS_CHECKED, sharedAnswerLanguage } from "./at-a-glance"

const repositoryUrl = "https://github.com/hereisphil/lingoblack"

/** The rows of docs/aeo.md, "One set of facts". A fact that changes there changes here in the same commit. */
const messages = {
  title: "At a glance",
  rows: {
    what: "What it is",
    price: "Price",
    where: "Where it runs",
    status: "Status",
    courses: "Courses",
    method: "Method",
    notBuilt: "Not built yet",
    courseLicense: "Course content license",
    codeLicense: "Code license",
    builder: "Who builds it",
    tracking: "Ads and tracking",
    checked: "Last checked",
  },
  what: "A web app for learning vocabulary with mnemonics and spaced repetition.",
  price: "Free.",
  where: "In a web browser. No mobile app yet.",
  status: "Beta. Sign-up needs an invite code.",
  method:
    "A memory story on {stories} of the {words} words, and the plan is one on every word. Reviews are scheduled with FSRS, the open algorithm Anki also ships.",
  notBuilt: "Community mnemonics, courses made by learners, a mobile app.",
  courseLicense: "CC BY 4.0.",
  codeLicense:
    "MIT, for the code only. The name, the mark and {mascot} are not covered.",
  builder: "One developer, in public on <github>GitHub</github>.",
  tracking: "No ads. No cookies from other companies.",
  course: {
    one: "<course>{title}</course> ({count} word)",
    other: "<course>{title}</course> ({count} words)",
  },
  forSpeakers: "For {language} speakers.",
  noCourses: "No courses yet.",
  loading: "Loading courses",
  error: "We couldn't load the courses.",
  retry: "Try again",
} as const

const inlineLink =
  "font-semibold wrap-break-word text-link underline underline-offset-4"

/**
 * The Courses cell. Names and word counts come from the public catalog, so the page
 * can't fall behind the product. The other rows never wait on it.
 */
function CoursesFact(): JSX.Element {
  const { format, languageName, rich } = useFormatters()
  const { data: courses, isError, isFetching, refetch } = useQuery(catalogQuery)

  if (courses === undefined) {
    if (isError && !isFetching) {
      return (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p>{messages.error}</p>
          <Button
            variant="outline"
            size="touch"
            onClick={() => {
              void refetch()
            }}
          >
            {messages.retry}
          </Button>
        </div>
      )
    }
    return (
      <p role="status" className="flex items-center gap-2">
        <Spinner />
        {messages.loading}
      </p>
    )
  }

  if (courses.length === 0) return <p>{messages.noCourses}</p>

  const answerLanguage = sharedAnswerLanguage(courses)
  return (
    <>
      <ul>
        {courses.map((course) => (
          <li key={course.courseId} className="tabular-nums">
            {rich(
              messages.course,
              {
                course: (chunk: string): ReactNode => (
                  <Link
                    to="/courses/$courseId"
                    params={{ courseId: course.courseId }}
                    className={inlineLink}
                  >
                    {chunk}
                  </Link>
                ),
              },
              { title: course.title, count: course.wordCount }
            )}
          </li>
        ))}
      </ul>
      {answerLanguage === null ? null : (
        <p className="mt-1">
          {format(messages.forSpeakers, {
            language: languageName(answerLanguage),
          })}
        </p>
      )}
    </>
  )
}

/**
 * The facts an answer engine repeats, in one place and as real text (#214, docs/aeo.md).
 * A table, because each row is a name and its value.
 */
export function AtAGlance(): JSX.Element {
  const { calendarDate, format, rich } = useFormatters()
  const { words, stories } = import.meta.env.COURSE_STATS

  const rows: readonly { name: string; value: ReactNode }[] = [
    { name: messages.rows.what, value: messages.what },
    { name: messages.rows.price, value: messages.price },
    { name: messages.rows.where, value: messages.where },
    { name: messages.rows.status, value: messages.status },
    { name: messages.rows.courses, value: <CoursesFact /> },
    {
      name: messages.rows.method,
      // Counted from the course files at build time: the catalog doesn't carry story counts.
      value: format(messages.method, { stories, words }),
    },
    { name: messages.rows.notBuilt, value: messages.notBuilt },
    { name: messages.rows.courseLicense, value: messages.courseLicense },
    {
      name: messages.rows.codeLicense,
      value: format(messages.codeLicense, { mascot: BRAND.mascotShort }),
    },
    {
      name: messages.rows.builder,
      value: rich(messages.builder, {
        github: (chunk: string): ReactNode => (
          <a href={repositoryUrl} className={inlineLink}>
            {chunk}
          </a>
        ),
      }),
    },
    { name: messages.rows.tracking, value: messages.tracking },
    {
      name: messages.rows.checked,
      value: (
        <time dateTime={FACTS_CHECKED}>{calendarDate(FACTS_CHECKED)}</time>
      ),
    },
  ]

  return (
    <Section aria-labelledby="at-a-glance" className="pt-0">
      <Heading
        level={2}
        id="at-a-glance"
        className="scroll-mt-(--marketing-header-clearance)"
      >
        {messages.title}
      </Heading>
      <table
        aria-labelledby="at-a-glance"
        className="mt-6 w-full max-w-3xl table-fixed border-t text-base leading-7"
      >
        <tbody>
          {rows.map(({ name, value }) => (
            <tr key={name} className="border-b align-top">
              <th
                scope="row"
                className="w-2/5 py-3 pe-4 text-start font-semibold wrap-break-word text-foreground-strong sm:w-1/3"
              >
                {name}
              </th>
              <td className="py-3 wrap-break-word text-foreground">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
