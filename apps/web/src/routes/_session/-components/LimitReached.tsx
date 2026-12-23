import { useId, useState, type JSX, type ReactNode } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  Clock,
  Hourglass,
  type LucideIcon,
} from "lucide-react"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Heading } from "@workspace/ui/components/heading"
import { Text } from "@workspace/ui/components/text"
import { cn } from "@workspace/ui/lib/utils"
import { useFormatters } from "@/lib/formatters"
import { opensAgainMessage } from "@/lib/review-limit"
import { ShortcutHint } from "./ShortcutHint"
import type { LimitStop } from "./use-save-reviews"
import { useShortcutKeys } from "./use-shortcut-keys"

const messages = {
  heading: "That's all for today",
  body: "You reached today's review limit.",
  saved: {
    one: "{count} answer from this session is saved.",
    other: "{count} answers from this session are saved.",
  },
  unsaved: {
    one: "Your last answer isn't saved yet. Keep this page open, and it saves when studying opens.",
    other:
      "Your last {count} answers aren't saved yet. Keep this page open, and they save when studying opens.",
  },
  back: "Back to dashboard",
  // Once the limit resets with the page still open, and every answer saved.
  open: {
    heading: "Studying is open again",
    body: "Today's review limit has reset.",
    saved: {
      one: "Your answer from this session is saved.",
      other: "All {count} answers from this session are saved.",
    },
    resume: "Keep studying",
    // The limit took the session's last answer: going on shows its results.
    results: "See your results",
  },
} as const

type LimitReachedProps = {
  limit: LimitStop
  /** This session's answers, saved or not. */
  answered: number
  /** Answers that wait for the reset. */
  unsaved: number
  /** No word is left: going on shows the session's results. */
  finished: boolean
  /** Goes on with the session, once `limit.open`. */
  onResume: () => void
}

function focusOnMount(element: HTMLElement | null): void {
  element?.focus()
}

/**
 * Ends a session at the API's daily review limit (#231): a planned stop. Says
 * what saved and when studying opens, then that it's open, if the page still is.
 */
export function LimitReached(props: LimitReachedProps): JSX.Element {
  // Keyed, so the new state takes focus and is read out as it comes.
  return props.limit.open ? (
    <LimitOpen key="open" {...props} />
  ) : (
    <LimitClosed key="closed" {...props} />
  )
}

function LimitClosed({
  limit,
  answered,
  unsaved,
}: LimitReachedProps): JSX.Element {
  const { plural, format, clock } = useFormatters()
  const navigate = useNavigate()
  useShortcutKeys({
    Enter: () => {
      void navigate({ to: "/dashboard" })
    },
  })
  // Read once, so "today" or "tomorrow" holds still while the page is open.
  const [now] = useState(() => new Date())
  const opensAgain = opensAgainMessage(
    limit.opensAt === null ? null : new Date(limit.opensAt),
    now,
    { clock, format }
  )
  const saved = answered - unsaved

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <Panel heading={messages.heading} body={messages.body}>
        <Line icon={Clock}>{opensAgain}</Line>
        {saved > 0 ? (
          <Line icon={CircleCheck}>{plural(saved, messages.saved)}</Line>
        ) : null}
        {unsaved > 0 ? (
          <Line icon={Hourglass}>{plural(unsaved, messages.unsaved)}</Line>
        ) : null}
      </Panel>
      <Link
        to="/dashboard"
        className={cn(
          buttonVariants({ variant: "cta", size: "touch-xl" }),
          "rounded-xl text-base"
        )}
        aria-keyshortcuts="Enter"
      >
        <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
        {messages.back}
        <ShortcutHint />
      </Link>
    </div>
  )
}

function LimitOpen({
  answered,
  finished,
  onResume,
}: LimitReachedProps): JSX.Element {
  const { plural } = useFormatters()
  useShortcutKeys({ Enter: onResume })

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <Panel heading={messages.open.heading} body={messages.open.body}>
        <Line icon={CircleCheck}>{plural(answered, messages.open.saved)}</Line>
      </Panel>
      {/* The main action first in reading order, as on the summary. */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          variant="cta"
          size="touch-xl"
          className="rounded-xl text-base pointer-fine:px-4"
          aria-keyshortcuts="Enter"
          onClick={onResume}
        >
          {finished ? messages.open.results : messages.open.resume}
          <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
          <ShortcutHint />
        </Button>
        <Link
          to="/dashboard"
          className={cn(
            buttonVariants({ variant: "outline", size: "touch-xl" }),
            "rounded-xl bg-card text-base font-semibold shadow-sm"
          )}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {messages.back}
        </Link>
      </div>
    </div>
  )
}

function Panel({
  heading,
  body,
  children,
}: {
  heading: string
  body: string
  children: ReactNode
}): JSX.Element {
  const id = useId()
  return (
    <section
      ref={focusOnMount}
      tabIndex={-1}
      aria-labelledby={id}
      className="flex animate-in flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 text-center duration-300 outline-none fade-in slide-in-from-bottom-2 motion-reduce:animate-none sm:gap-4 sm:p-8"
    >
      <Heading id={id} level={2} size="1">
        {heading}
      </Heading>
      <Text variant="muted" className="text-pretty">
        {body}
      </Text>
      <ul className="mt-1 flex w-full flex-col gap-3 border-t border-border pt-4 text-start sm:mt-2 sm:pt-6">
        {children}
      </ul>
    </section>
  )
}

function Line({
  icon: Icon,
  children,
}: {
  icon: LucideIcon
  children: ReactNode
}): JSX.Element {
  return (
    <li className="flex items-start gap-3">
      <Icon
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-muted-foreground"
      />
      <Text>{children}</Text>
    </li>
  )
}
