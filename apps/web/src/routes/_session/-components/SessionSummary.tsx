import { useState, type JSX } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeft, RotateCcw } from "lucide-react"
import type { SessionReview } from "@workspace/core/study/session-reducer"
import { summarizeSession } from "@workspace/core/study/summary"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { cn } from "@workspace/ui/lib/utils"
import { learnReturnPath } from "@/lib/session"
import { learnMoreLink } from "@/lib/study-links"
import { useFormatters } from "@/lib/formatters"
import { MnemonicImage } from "@/components/mnemonic-image"
import { ShortcutHint } from "./ShortcutHint"
import type { SessionStudyCard } from "./study-cards"
import { useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  heading: "All done!",
  body: {
    one: "You finished the {count} word in this session.",
    other: "You finished all {count} words in this session.",
  },
  // `time` is "in 14 hours", "in 5 days"…
  nextReview: "Your next review is {time}.",
  stats: "Session results",
  words: { one: "word studied", other: "words studied" },
  remembered: "remembered the first time",
  minutes: { one: "minute studied", other: "minutes studied" },
  back: "Back to dashboard",
  again: "Study these words again",
  // #315: new words a day, sound and the review goal, for this course alone.
  settings: "Settings for this course",
  learnMore: {
    // Offer, don't push: a little every day sticks better than one long session.
    detail:
      "You've met today's new words. Short daily sessions work best, so more is up to you.",
    start: {
      one: "Learn {count} more new word",
      other: "Learn {count} more new words",
    },
  },
  // A visitor's first words (#386). Never "trial": docs/research/study-before-signup.md.
  firstWords: {
    heading: "Save your words",
    body: "Create a free account to keep the words you just learned. LingoBlack brings each one back just before you would forget it. Your answers wait on this device for 3 hours.",
    createAccount: "Create an account",
    backToCourse: "Back to the course",
  },
} as const

/** More new words past today's, for a learn session that used them up (#258). */
type LearnMore = {
  courseId: string
  count: number
  /**
   * The session's answers are saved. Until then the API would hand back the
   * words just learned, so the link waits.
   */
  ready: boolean
}

type SessionSummaryProps = {
  finished: readonly SessionStudyCard[]
  reviews: readonly SessionReview[]
  /** Time on screen this round, hidden-tab time left out. */
  activeMs: () => number | null
  /** BCP 47 tag of the terms. */
  learningLanguage: string
  /** Sends RESTART: the same words, from the top. */
  onRestart: () => void
  /** `null` when there is nothing more to offer. */
  learnMore: LearnMore | null
  /** The session's course, for the link to its own settings (#315). */
  courseId: string
}

/**
 * Takes focus when it appears, so keyboard and screen-reader users land on
 * the result, not the page body (the dock button they pressed is gone).
 */
function focusOnMount(element: HTMLElement | null): void {
  element?.focus()
}

type SummaryResultProps = Pick<
  SessionSummaryProps,
  "finished" | "reviews" | "activeMs" | "learningLanguage"
> & {
  /** When the words come back. Not for a visitor, who has no schedule until there is an account (#386). */
  showsNextReview: boolean
}

/** What got done: the picture, the heading and three numbers. A learner's summary and a visitor's both open with it. */
function SummaryResult({
  finished,
  reviews,
  activeMs,
  learningLanguage,
  showsNextReview,
}: SummaryResultProps): JSX.Element {
  const { number, percent, plural, format, relativeTime } = useFormatters()
  const { words, rememberedFirstTime, nextDue } = summarizeSession(
    finished,
    reviews
  )
  // Read once, when the session ends, so the numbers hold still.
  const [endedAt] = useState(() => ({
    at: new Date(),
    minutes: Math.max(1, Math.round((activeMs() ?? 0) / 60_000)),
  }))
  // A word from this session with a picture: a reminder of the memory hooks just used.
  const pictured = finished.find((card) =>
    card.mnemonics?.some((mnemonic) => mnemonic.image !== undefined)
  )
  const picture = pictured?.mnemonics?.find(
    (mnemonic) => mnemonic.image !== undefined
  )

  const stats = [
    { value: number(words), label: plural(words, messages.words) },
    {
      value: percent(words === 0 ? 0 : rememberedFirstTime / words),
      label: messages.remembered,
    },
    {
      value: number(endedAt.minutes),
      label: plural(endedAt.minutes, messages.minutes),
    },
  ]

  return (
    <section
      ref={focusOnMount}
      tabIndex={-1}
      aria-labelledby="session-summary-heading"
      className="flex animate-in flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 text-center duration-300 outline-none fade-in slide-in-from-bottom-2 motion-reduce:animate-none sm:gap-4 sm:p-8"
    >
      {pictured !== undefined && picture !== undefined ? (
        <MnemonicImage
          image={picture.image}
          term={pictured.term}
          learningLanguage={learningLanguage}
          imageLanguage={picture.contentLocale}
          className="w-28 rounded-xl sm:w-40"
        />
      ) : null}
      <Heading id="session-summary-heading" level={2} size="1">
        {messages.heading}
      </Heading>
      <div className="flex flex-col gap-1">
        <Text variant="muted">{plural(words, messages.body)}</Text>
        {nextDue === null || !showsNextReview ? null : (
          <Text variant="muted">
            {format(messages.nextReview, {
              time: relativeTime(new Date(nextDue), endedAt.at),
            })}
          </Text>
        )}
      </div>
      {/* One row of three on every width, divided by rules, so the phone keeps its buttons on screen. */}
      <ul
        aria-label={messages.stats}
        className="mt-1 grid w-full grid-cols-3 divide-x divide-border border-t border-border pt-4 sm:mt-2 sm:pt-6"
      >
        {stats.map(({ value, label }) => (
          <li key={label} className="flex flex-col items-center gap-1 px-2">
            <span className="font-heading text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
              {value}
            </span>
            <span className="text-sm font-semibold text-balance text-foreground">
              {label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The end of a session (`07 - Study session final page.png`): what got done, and what's next. */
export function SessionSummary({
  finished,
  reviews,
  activeMs,
  learningLanguage,
  onRestart,
  learnMore,
  courseId,
}: SessionSummaryProps): JSX.Element {
  const navigate = useNavigate()
  // Enter goes back to the dashboard, like the amber button in the outcome dock.
  useShortcutKeys({
    Enter: () => {
      void navigate({ to: "/dashboard" })
    },
  })

  return (
    // Built for a 375 px phone first: the result, the main action, then the way to go again, all on the first screen.
    <div className="flex flex-col gap-4 sm:gap-6">
      <SummaryResult
        finished={finished}
        reviews={reviews}
        activeMs={activeMs}
        learningLanguage={learningLanguage}
        showsNextReview
      />

      {/* The main action first in reading order: on a phone it sits right under the result. */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/dashboard"
          className={cn(
            buttonVariants({ variant: "cta", size: "touch-xl" }),
            "rounded-xl text-base pointer-fine:px-4"
          )}
          aria-keyshortcuts="Enter"
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {messages.back}
          <ShortcutHint />
        </Link>
        <Button
          variant="outline"
          size="touch-xl"
          className="rounded-xl bg-card text-base font-semibold shadow-sm"
          onClick={onRestart}
        >
          <RotateCcw aria-hidden="true" />
          {messages.again}
        </Button>
      </div>
      {learnMore === null ? null : <LearnMoreOffer {...learnMore} />}
      {/* Last and quiet: after a session is when a learner notices the day was too long or too short. */}
      <Link
        to="/settings/$courseId"
        params={{ courseId }}
        className="inline-flex min-h-11 items-center self-center text-base font-semibold text-link underline underline-offset-4"
      >
        {messages.settings}
      </Link>
    </div>
  )
}

/** A quiet link under the buttons, never one of them: stopping here is the right call for most days. */
function LearnMoreOffer({ courseId, count, ready }: LearnMore): JSX.Element {
  const { plural } = useFormatters()

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <Text variant="muted" className="max-w-md text-pretty">
        {messages.learnMore.detail}
      </Text>
      <Link
        {...learnMoreLink(courseId, count)}
        aria-disabled={!ready}
        onClick={(event) => {
          if (!ready) event.preventDefault()
        }}
        className="inline-flex min-h-11 items-center text-base font-semibold text-link underline underline-offset-4 aria-disabled:cursor-progress"
      >
        {plural(count, messages.learnMore.start)}
      </Link>
    </div>
  )
}

/**
 * The end of a visitor's first words (#386): the same result, then the ask. "Save your words" is true, not a
 * gate: a new account takes the answers (#387). Nothing here needs one: no dashboard, no settings, no more words.
 */
export function FirstWordsSummary({
  finished,
  reviews,
  activeMs,
  learningLanguage,
  courseId,
}: Pick<
  SessionSummaryProps,
  "finished" | "reviews" | "activeMs" | "learningLanguage" | "courseId"
>): JSX.Element {
  const navigate = useNavigate()
  // Sign-up returns to the course's learn session, as the course page's Start learning does (#174).
  const signUp = {
    to: "/signup",
    search: { redirect: learnReturnPath(courseId) },
  } as const
  // Enter takes the main action, as it does on a learner's summary.
  useShortcutKeys({
    Enter: () => {
      void navigate(signUp)
    },
  })

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <SummaryResult
        finished={finished}
        reviews={reviews}
        activeMs={activeMs}
        learningLanguage={learningLanguage}
        showsNextReview={false}
      />
      <section
        aria-labelledby="save-your-words-heading"
        className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 text-center sm:gap-4 sm:p-8"
      >
        <Heading id="save-your-words-heading" level={2} size="3">
          {messages.firstWords.heading}
        </Heading>
        {/* The button before its reasons: under them it starts below a phone's first screen, where a visitor never sees it. */}
        <Link
          {...signUp}
          className={cn(
            buttonVariants({ variant: "cta", size: "touch-xl" }),
            "w-full rounded-xl text-base sm:w-auto sm:min-w-60 pointer-fine:px-4"
          )}
          aria-keyshortcuts="Enter"
          aria-describedby="save-your-words-detail"
        >
          {messages.firstWords.createAccount}
          <ShortcutHint />
        </Link>
        <Text
          id="save-your-words-detail"
          variant="muted"
          className="max-w-md text-pretty"
        >
          {messages.firstWords.body}
        </Text>
      </section>
      <Link
        to="/courses/$courseId"
        params={{ courseId }}
        className="inline-flex min-h-11 items-center gap-1.5 self-center text-base font-semibold text-link underline underline-offset-4"
      >
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {messages.firstWords.backToCourse}
      </Link>
    </div>
  )
}
