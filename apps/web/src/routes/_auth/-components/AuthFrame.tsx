import type { JSX, ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { BookOpen, Repeat, Timer, type LucideIcon } from "lucide-react"
import type {
  CatalogCourseDetail,
  SampleStory,
  SampleWord,
} from "@workspace/schemas/api/catalog"
import { BackLink } from "@/components/back-link"
import { BrandMark } from "@/components/brand-mark"
import { SiteFooterNav } from "@/components/site-footer-nav"
import { StoryPart } from "@/components/story-part"
import { useFormatters } from "@/lib/formatters"
import { catalogCourseQuery } from "@/lib/queries"
import { courseIdOf } from "@/lib/session"

const messages = {
  home: "Home",
  course: "Back to the course",
  nextCourse:
    "Next, you'll learn your first words in <course>{course}</course>.",
  signUpLead: "Learn words with pictures and stories.",
  signInLead: "Your words are waiting.",
  words: {
    one: "{count} word",
    other: "{count} words",
  },
  firstWord: "Your first word",
  reasonStories: "Short stories make new words easy to remember.",
  reasonReviews: "Each word comes back right before you would forget it.",
  reasonMinutes: "A few minutes a day, on your phone or computer.",
} as const

/**
 * Back to the course the visitor was reading, by its title, or home. The
 * title is usually cached from that page; until it arrives, a plain label.
 */
function AuthBackLink({
  returnTo,
}: {
  returnTo: string | undefined
}): JSX.Element {
  const courseId = courseIdOf(returnTo)
  const { data: course } = useQuery({
    ...catalogCourseQuery(courseId ?? ""),
    enabled: courseId !== null,
  })
  if (courseId === null) return <BackLink to="/">{messages.home}</BackLink>
  return (
    <BackLink courseId={courseId}>{course?.title ?? messages.course}</BackLink>
  )
}

/** A link inside an auth page's sentence. Tall enough to tap (44 px). */
export const authLinkClass =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"

/** What the hero side says: the course sign-up leads to, or the general version. */
export type AuthHeroContent =
  | { page: "signUp"; course: CatalogCourseDetail | undefined }
  | { page: "signIn" }

const reasons: readonly { icon: LucideIcon; text: string }[] = [
  { icon: BookOpen, text: messages.reasonStories },
  { icon: Repeat, text: messages.reasonReviews },
  { icon: Timer, text: messages.reasonMinutes },
]

/** The course's first word, its meanings, and its story when it has one. */
function FirstWord({
  word,
  story,
  learningLanguage,
}: {
  word: SampleWord
  story: SampleStory | null
  learningLanguage: string
}): JSX.Element {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-hero-chip px-6 py-5">
      <p className="text-sm font-semibold">{messages.firstWord}</p>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          lang={learningLanguage}
          className="font-heading text-4xl leading-tight font-extrabold wrap-break-word"
        >
          {word.term}
        </span>
        <span className="text-lg text-hero-muted-foreground">
          {word.answers.join(", ")}
        </span>
      </p>
      {story?.cardId === word.cardId ? (
        <p
          lang={story.contentLocale}
          className="border-t border-hero-border pt-3 text-base leading-relaxed"
        >
          {story.story.map((part, index) => (
            // Parts never reorder, so their position is a stable key.
            <StoryPart
              key={index}
              part={part}
              learningLanguage={learningLanguage}
              surface="hero"
            />
          ))}
        </p>
      ) : null}
    </div>
  )
}

/**
 * The black side: a band with the mark and one line on a phone; from 64 rem a
 * panel beside the form, with the first word and why to join (#293).
 */
function AuthHero(props: AuthHeroContent): JSX.Element {
  const { rich, plural, languageName } = useFormatters()
  const course = props.page === "signUp" ? props.course : undefined
  const firstWord = course?.sampleWords[0]

  return (
    <aside className="flex flex-col gap-3 rounded-b-2xl border-b border-hero-border bg-hero px-5 pt-4 pb-5 text-hero-foreground [--ring:var(--hero-ring)] lg:sticky lg:top-4 lg:m-4 lg:me-0 lg:min-h-[calc(100dvh-2rem)] lg:gap-8 lg:self-start lg:rounded-2xl lg:border lg:px-8 lg:py-10 lg:shadow-(--hero-shadow) xl:px-12">
      {/* Home, always: the back link may lead to a course instead (#293). */}
      <Link to="/" className="flex min-h-11 items-center self-start">
        <BrandMark surface="hero" size="panel" />
      </Link>

      <div className="flex max-w-120 flex-col gap-7 lg:my-auto">
        <div className="flex flex-col gap-3.5">
          <p className="text-lg leading-snug font-semibold text-pretty lg:font-heading lg:text-3xl lg:leading-tight lg:font-bold lg:tracking-tight lg:text-balance">
            {course === undefined
              ? props.page === "signIn"
                ? messages.signInLead
                : messages.signUpLead
              : rich(
                  messages.nextCourse,
                  {
                    course: (chunk) => (
                      <strong className="font-extrabold text-cta">
                        {chunk}
                      </strong>
                    ),
                  },
                  { course: course.title }
                )}
          </p>
          {course === undefined ? null : (
            <ul className="hidden flex-wrap gap-2 lg:flex">
              <li className="rounded-full bg-hero-chip px-3 py-1 text-sm font-semibold">
                {languageName(course.learningLanguage)}
              </li>
              <li className="rounded-full bg-hero-chip px-3 py-1 text-sm font-semibold">
                {plural(course.wordCount, messages.words)}
              </li>
            </ul>
          )}
        </div>

        {course === undefined || firstWord === undefined ? null : (
          <div className="hidden lg:block">
            <FirstWord
              word={firstWord}
              story={course.firstStory}
              learningLanguage={course.learningLanguage}
            />
          </div>
        )}

        <ul className="hidden flex-col gap-3.5 lg:flex">
          {reasons.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3.5 text-base">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-hero-chip text-cta">
                <Icon aria-hidden="true" className="size-4.5" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

/**
 * Every auth page: the hero side, then the form with its heading. One column
 * on a phone, two from 64 rem, flipped in right-to-left languages (#293).
 */
export function AuthFrame({
  title,
  hero,
  returnTo,
  preview,
  children,
}: {
  title: string
  hero: AuthHeroContent
  /** Where signing in or up leads: the back link returns to its course, if it has one. */
  returnTo: string | undefined
  /** A development-only switcher between `?preview=` states, over the form. */
  preview?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex min-h-dvh w-full flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <AuthHero {...hero} />
      <div className="flex min-w-0 grow flex-col lg:min-h-dvh">
        <main className="flex grow flex-col items-center px-5 pt-2 pb-6 sm:px-6 lg:px-10 lg:py-5">
          {/* Auto margins center it when it fits, and never push it above the top when it doesn't. */}
          <div className="flex w-full max-w-md flex-col lg:my-auto">
            {preview}
            {/* The way out sits with the form, where the eye already is, not in the page's corner. */}
            <AuthBackLink returnTo={returnTo} />
            <h1 className="mt-1 mb-4 font-heading text-3xl leading-tight font-bold tracking-tight">
              {title}
            </h1>
            {children}
          </div>
        </main>
        <footer className="px-6 py-10">
          <SiteFooterNav tone="onLight" />
        </footer>
      </div>
    </div>
  )
}
