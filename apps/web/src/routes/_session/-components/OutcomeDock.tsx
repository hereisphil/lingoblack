import { useId, useMemo, useState, type JSX } from "react"
import { recallVerdict, type Evaluation } from "@workspace/core/answer/evaluate"
import {
  previewOutcomeDue,
  type AnswerOutcome,
  type GradingMode,
} from "@workspace/core/srs/outcome"
import type { CardProgress } from "@workspace/core/srs/progress"
import {
  attemptChoices,
  defaultOutcome,
  type Attempt,
} from "@workspace/core/study/timing"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { outcomeAnswers, outcomeDue } from "@/components/outcome-labels"
import { useFormatters } from "@/lib/formatters"
import type { SessionGrading } from "./session-inputs"
import { SessionDock } from "./SessionDock"
import { ShortcutHint } from "./ShortcutHint"
import { useShortcutKeys } from "./use-shortcut-keys"

type OutcomeLabels = Readonly<Partial<Record<AnswerOutcome, string>>>

const messages = {
  // Names the choices for screen readers when no question is shown.
  label: "How did it go?",
  question: "Did you know it?",
  missedHint: "You'll see this word again in this session.",
  due: outcomeDue,
  // A missed word goes to the end of this session's queue, whatever FSRS says.
  dueThisSession: "Back later this session",
  // Read between a choice and its due time, so it isn't run together ("Got it Back in…").
  dueSeparator: ", ",
  revealed: outcomeAnswers,
  exact: {
    got_it: "Got it",
    easy: "That was easy",
  },
  typo: {
    tough: "No, I wasn't sure",
    got_it: "Yes, just a typo",
  },
  accent: {
    tough: "No, I wasn't sure",
    got_it: "Yes, just the accents",
  },
  // A right pick (#137): it could have been a guess, which schedules it sooner.
  picked: {
    tough: "No, I guessed",
    got_it: "Yes, I knew it",
  },
  // Another word with the same meaning (#247): did they know this card's word too?
  otherWord: {
    tough: "No, not this word",
    got_it: "Yes, I knew this one too",
  },
  // The verb without "to" (#312): did they know the meaning, or guess near it?
  infinitive: {
    tough: "No, I wasn't sure",
    got_it: "Yes, I knew it",
  },
  // The noun with no article or another (#311): a slip, or did they not know its gender?
  article: {
    tough: "No, I wasn't sure",
    got_it: "Yes, just the article",
  },
  wrong: {
    missed: "Continue",
  },
  // Detailed grading (#133): every answer gets all four, so one plain set for each.
  detailedQuestion: "How well did you know it?",
  detailed: {
    missed: "Missed it",
    tough: "Hard to recall",
    got_it: "Got it",
    easy: "Easy",
  },
  // Only for a learner who asked for them in Learning Settings (#133).
  fsrsNames: {
    missed: "Again",
    tough: "Hard",
    got_it: "Good",
    easy: "Easy",
  },
} as const satisfies Record<string, string | OutcomeLabels>

type DockCopy = {
  /** Names the choices for screen readers. */
  label: string
  /** Whether `label` is also shown. Not when the verdict above already sets it up. */
  showLabel: boolean
  /** One line of what happens next. */
  hint: string | null
  labels: OutcomeLabels
}

function copyOf(attempt: Attempt, mode: GradingMode): DockCopy {
  // Speed Review's time ran out (#134): missed, like a wrong answer, in any mode, and the verdict above says so.
  if (attempt.kind === "time_up") {
    return {
      label: messages.label,
      showLabel: false,
      hint: messages.missedHint,
      labels: messages.wrong,
    }
  }
  // `null` for a reveal or a flip: nothing was typed or picked to check.
  const evaluation =
    attempt.kind === "typed" || attempt.kind === "choice"
      ? attempt.evaluation
      : null
  switch (mode) {
    case "assistive":
      return attempt.kind === "choice" &&
        evaluation !== null &&
        recallVerdict(evaluation) === "exact"
        ? {
            // "Correct!" above doesn't ask, so the question shows.
            label: messages.question,
            showLabel: true,
            hint: null,
            labels: messages.picked,
          }
        : assistiveCopy(evaluation)
    case "simple":
      return simpleCopy(evaluation)
    case "full":
      return {
        label: messages.detailedQuestion,
        showLabel: true,
        hint: null,
        labels: messages.detailed,
      }
  }
}

/** Simple grading's pass and fail (#133). A near answer's two say which it was, as in assistive. */
function simpleCopy(evaluation: Evaluation | null): DockCopy {
  const copy = assistiveCopy(evaluation)
  if (evaluation === null || recallVerdict(evaluation) !== "near") return copy
  return {
    ...copy,
    labels: { missed: copy.labels.tough, got_it: copy.labels.got_it },
  }
}

function assistiveCopy(evaluation: Evaluation | null): DockCopy {
  if (evaluation === null) {
    // No verdict above, so the question is what makes the choices make sense. A flip asks it too.
    return {
      label: messages.question,
      showLabel: true,
      hint: null,
      labels: messages.revealed,
    }
  }
  if (evaluation.verdict === "wrong") {
    return {
      label: messages.label,
      showLabel: false,
      hint: messages.missedHint,
      labels: messages.wrong,
    }
  }
  // A word recalled but not written exactly (#147) is graded as recalled: its spelling has its own track.
  if (recallVerdict(evaluation) === "exact") {
    return {
      label: messages.label,
      showLabel: false,
      hint: null,
      labels: messages.exact,
    }
  }
  // "So close! Just a typo." above already asks it, so the phone keeps the room for the meaning.
  return {
    label: messages.question,
    showLabel: false,
    hint: null,
    labels: nearLabels(evaluation),
  }
}

function nearLabels(evaluation: Evaluation): DockCopy["labels"] {
  const reason = evaluation.verdict === "near" ? evaluation.reason : null
  switch (reason) {
    case "other-word":
      return messages.otherWord
    case "infinitive":
      return messages.infinitive
    case "article":
      return messages.article
    case "accent":
      return messages.accent
    default:
      return messages.typo
  }
}

type OutcomeDockProps = {
  attempt: Attempt
  /** Capped response time from the session, for the timing nudge. */
  elapsedMs: number | null
  /** The card's progress before this review. */
  progress: CardProgress
  /** The learner's grading settings (#133): which choices, their names and their due times. */
  grading: SessionGrading
  /** Settles the card: the session moves to the next one, or completes. */
  onResolve: (outcome: AnswerOutcome) => void
}

/**
 * Session Outcome Dock (#51), sticky so the next step is in reach without scrolling past the mnemonic.
 * `attemptChoices` never asks what the answer settled: a wrong answer gets one button, a correct one two.
 */
export function OutcomeDock({
  attempt,
  elapsedMs,
  progress,
  grading,
  onResolve,
}: OutcomeDockProps): JSX.Element {
  const labelId = useId()
  const hintId = useId()
  const { format, relativeTime } = useFormatters()
  // When the dock opened, so the due times don't shift while the learner decides.
  const [openedAt] = useState(() => new Date())
  const { mode, desiredRetention, showFsrsNames } = grading
  const copy = copyOf(attempt, mode)
  const { label, showLabel, hint } = copy
  const labels = showFsrsNames ? messages.fsrsNames : copy.labels
  // Worst to best, the way a scale reads from the start. Keys 1 to 4 follow it.
  const choices = attemptChoices(attempt, mode)
  // Enter's choice: the amber button.
  const primary = defaultOutcome(attempt, elapsedMs, progress, mode)
  const pick = (outcome: AnswerOutcome) => (): void => {
    onResolve(outcome)
  }
  useShortcutKeys({
    ...Object.fromEntries(
      choices.map((outcome, index) => [String(index + 1), pick(outcome)])
    ),
    Enter: primary === null ? undefined : pick(primary),
  })

  // A dock with a hint already says when the word comes back.
  const dueOf = useMemo((): Record<AnswerOutcome, string> | null => {
    if (hint !== null) {
      return null
    }
    const due = previewOutcomeDue(progress, openedAt, { desiredRetention })
    const back = (outcome: AnswerOutcome): string =>
      format(messages.due, {
        time: relativeTime(new Date(due[outcome]), openedAt),
      })
    return {
      missed: messages.dueThisSession,
      tough: back("tough"),
      got_it: back("got_it"),
      easy: back("easy"),
    }
  }, [hint, progress, openedAt, desiredRetention, format, relativeTime])

  return (
    <SessionDock
      aria-label={showLabel ? undefined : label}
      aria-labelledby={showLabel ? labelId : undefined}
      aria-describedby={hint === null ? undefined : hintId}
      className={cn(
        "animate-in duration-300 fade-in slide-in-from-bottom-4 motion-reduce:animate-none",
        // Measured: one row of choices is 81 to 115 px tall, two rows 163 to 179 px, or up to 223 px once the due times show.
        choices.length > 2
          ? "[:root:has(&)]:scroll-pb-48 [@media(min-height:45rem)]:[:root:has(&)]:scroll-pb-60"
          : "[:root:has(&)]:scroll-pb-32"
      )}
      // One choice sits beside its hint, so the dock stays one row tall on a phone. From 64rem, three or four choices
      // line up in one row as wide as the session (#291); a label too long to fit beside them wraps above.
      rowClassName={
        choices.length === 1
          ? "items-center gap-4"
          : choices.length > 2
            ? "flex-col @5xl:max-w-6xl @5xl:flex-row @5xl:flex-wrap @5xl:items-center @5xl:gap-x-6"
            : "flex-col"
      }
    >
      {showLabel ? (
        <p id={labelId} className="font-semibold text-foreground">
          {label}
        </p>
      ) : null}
      {hint === null ? null : (
        <p id={hintId} className="flex-1 text-muted-foreground">
          {hint}
        </p>
      )}
      <div
        className={cn(
          "grid gap-2 sm:gap-3",
          choices.length > 1 ? "grid-cols-2" : "ms-auto max-w-1/2",
          choices.length > 2 &&
            "@5xl:min-w-[min(100%,48rem)] @5xl:flex-1 @5xl:grid-cols-4"
        )}
      >
        {choices.map((outcome, index) => {
          const isPrimary = outcome === primary
          const digit = String(index + 1)
          const due = dueOf?.[outcome] ?? null
          return (
            <Button
              key={outcome}
              variant={isPrimary ? "cta" : "outline"}
              size={isPrimary ? "touch-xl" : "touch-lg"}
              // One size for every label, so a row of two reads as a pair.
              // The key shares the name's line only, so the due time under them has the button's whole width.
              className={cn(
                "grid content-center gap-0 rounded-xl px-3 text-base font-semibold sm:px-5 pointer-fine:px-3 @md:pointer-fine:gap-x-2",
                choices.length > 1
                  ? "grid-cols-[1fr_auto_1fr]"
                  : "grid-cols-[1fr_auto]",
                !isPrimary && "shadow-sm"
              )}
              aria-keyshortcuts={isPrimary ? `Enter ${digit}` : digit}
              onClick={pick(outcome)}
            >
              {/* The name is all the visible text ("Got it, back in 5 days"), so voice control and WCAG 2.5.3 match what is on screen. */}
              <span className={cn(choices.length > 1 && "col-start-2")}>
                {labels[outcome] ?? messages.revealed[outcome]}
              </span>
              <ShortcutHint
                shortcut={isPrimary ? undefined : digit}
                placement="dock"
              />
              {due === null ? null : (
                <>
                  <span className="sr-only">{messages.dueSeparator}</span>
                  <span
                    // Shown only on screens tall enough to keep the meaning in view above the dock. Screen readers always hear it.
                    className="sr-only col-span-full text-sm font-semibold [@media(min-height:45rem)]:not-sr-only"
                  >
                    {due}
                  </span>
                </>
              )}
            </Button>
          )
        })}
      </div>
    </SessionDock>
  )
}
