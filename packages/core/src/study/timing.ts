import { recallVerdict, type Evaluation } from "../answer/evaluate"
import { normalizeAnswer } from "../answer/normalize"
import {
  outcomeChoices,
  recognitionChoices,
  type AnswerOutcome,
  type GradingMode,
} from "../srs/outcome"
import type { CardProgress } from "../srs/progress"
import { exerciseAnswers, exerciseKind, type ExerciseCard } from "./exercise"

// Timing only suggests an outcome; the learner confirms, so a break never
// costs a card. Apps measure it, paused while the tab is hidden.

/** Past this, a response time says more about the learner's day than the card. */
export const MAX_INFORMATIVE_MS = 30_000

/** Time to read the prompt and start answering. */
const BASE_MS = 2_000
const PER_CHARACTER_MS = 300

/**
 * A review's `durationMs`: whole ms, capped at `MAX_INFORMATIVE_MS`, `null`
 * for a broken timer. Rounded because the API takes whole milliseconds.
 */
export function capElapsedMs(elapsedMs: number): number | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return null
  return Math.round(Math.min(elapsedMs, MAX_INFORMATIVE_MS))
}

export type SuggestOutcomeInput = {
  readonly evaluation: Evaluation | null
  /** From `capElapsedMs`. */
  readonly elapsedMs: number | null
  readonly progress: CardProgress
}

/**
 * An outcome to pre-highlight, or `null`. Never `easy` on a first review, as
 * FSRS-7 puts a first "easy" about 54 days out. Rules: packages/core/README.md.
 */
export function suggestOutcome({
  evaluation,
  elapsedMs,
  progress,
}: SuggestOutcomeInput): AnswerOutcome | null {
  if (evaluation === null || evaluation.verdict === "wrong") return null
  if (elapsedMs === null || elapsedMs >= MAX_INFORMATIVE_MS) return null

  const quick = quickMs(evaluation.matched)
  if (recallVerdict(evaluation) === "exact") {
    return elapsedMs <= quick && progress.state !== "new" ? "easy" : null
  }
  if (elapsedMs <= quick) return "got_it"
  if (elapsedMs >= quick * 2) return "tough"
  return null
}

export type SuggestFlipOutcomeInput = {
  /** The answer the learner had to think of: `exerciseAnswers(card)[0]`. */
  readonly answer: string
  /** From the prompt to the flip, from `capElapsedMs`. */
  readonly elapsedMs: number | null
}

/**
 * A flip card's outcome to pre-highlight, or `null` for the default ("got it").
 * A slow flip moves it down, never up past `got_it`.
 */
export function suggestFlipOutcome({
  answer,
  elapsedMs,
}: SuggestFlipOutcomeInput): AnswerOutcome | null {
  if (elapsedMs === null || elapsedMs >= MAX_INFORMATIVE_MS) return null
  const quick = quickMs(answer)
  if (elapsedMs >= quick * 4) return "missed"
  if (elapsedMs >= quick * 2) return "tough"
  return null
}

export type SuggestChoiceOutcomeInput = {
  /** The options shown, the answer among them. */
  readonly options: readonly string[]
  /** From the prompt to the pick, from `capElapsedMs`. */
  readonly elapsedMs: number | null
}

/**
 * A right pick's outcome to pre-highlight, or `null` for the default ("got it"). A slow pick
 * was likely a search or a guess, so it suggests "tough": a soft miss (#137).
 */
export function suggestChoiceOutcome({
  options,
  elapsedMs,
}: SuggestChoiceOutcomeInput): AnswerOutcome | null {
  if (elapsedMs === null || elapsedMs >= MAX_INFORMATIVE_MS) return null
  const letters = options.reduce(
    (sum, option) => sum + Array.from(normalizeAnswer(option)).length,
    0
  )
  const quick = BASE_MS + READ_PER_CHARACTER_MS * letters
  return elapsedMs >= quick * 2 ? "tough" : null
}

/** Reading an option is quicker than typing or recalling it. */
const READ_PER_CHARACTER_MS = 100

/**
 * What opened the outcome choices: a typed answer, a reveal (`evaluation: null`), a flip card turned over
 * (#245), an option picked (#137), or Speed Review's countdown running out (#134).
 */
export type Attempt =
  | { readonly kind: "typed"; readonly evaluation: Evaluation | null }
  | {
      readonly kind: "choice"
      /** `null` if the learner revealed the answer instead of picking. */
      readonly evaluation: Evaluation | null
      /** The options shown: `ExerciseCard.options`. */
      readonly options: readonly string[]
    }
  | {
      readonly kind: "flip"
      /** What the learner had to think of: `exerciseAnswers(card)[0]`. */
      readonly answer: string
    }
  | { readonly kind: "time_up" }

/** A card whose time ran out wasn't answered in time: it is missed, and comes back this session. */
export const TIME_UP_CHOICES: readonly AnswerOutcome[] = ["missed"]

/** The outcomes the learner may pick, worst to best, in the learner's grading mode (#133). */
export function attemptChoices(
  attempt: Attempt,
  mode: GradingMode = "assistive"
): readonly AnswerOutcome[] {
  switch (attempt.kind) {
    case "typed":
      return outcomeChoices(attempt.evaluation, mode)
    case "choice":
      return recognitionChoices(attempt.evaluation, mode)
    case "flip":
      return outcomeChoices(null, mode)
    case "time_up":
      return TIME_UP_CHOICES
  }
}

/**
 * The outcome Enter confirms, or `null` on a near miss: the timing nudge, else got it or missed, never "easy".
 * In `simple` mode a nudge to "tough" or "easy" is "got it" (#133). Rules: packages/core/README.md.
 */
export function defaultOutcome(
  attempt: Attempt,
  elapsedMs: number | null,
  progress: CardProgress,
  mode: GradingMode = "assistive"
): AnswerOutcome | null {
  const outcome = assistiveDefault(attempt, elapsedMs, progress)
  return mode === "simple" && (outcome === "tough" || outcome === "easy")
    ? "got_it"
    : outcome
}

function assistiveDefault(
  attempt: Attempt,
  elapsedMs: number | null,
  progress: CardProgress
): AnswerOutcome | null {
  if (attempt.kind === "time_up") return "missed"
  if (attempt.kind === "flip") {
    return suggestFlipOutcome({ answer: attempt.answer, elapsedMs }) ?? "got_it"
  }
  const { evaluation } = attempt
  if (attempt.kind === "choice") {
    if (evaluation === null || recallVerdict(evaluation) === "wrong") {
      return "missed"
    }
    return (
      suggestChoiceOutcome({ options: attempt.options, elapsedMs }) ?? "got_it"
    )
  }
  const suggested = suggestOutcome({ evaluation, elapsedMs, progress })
  if (suggested !== null) return suggested
  if (evaluation === null) return "missed"
  switch (recallVerdict(evaluation)) {
    case "exact":
      return "got_it"
    case "near":
      return null
    case "wrong":
      return "missed"
  }
}

/** Speed Review never gives a card less than this (#134). */
const SPEED_BASE_MS = {
  /** Read the prompt, then type. */
  typed: 5_000,
  /** Read or look, then think of it and flip. */
  flip: 4_000,
  /** Read the prompt, then read the options (#137). */
  choice: 3_000,
} as const
/** Typing a letter, thinking of a longer word, or reading every option's (#137). */
const SPEED_PER_CHARACTER_MS = { typed: 400, flip: 150, choice: 100 } as const
/** A listening card's word has to play before there is anything to recall. */
const SPEED_LISTENING_MS = 2_000
/** Under `MAX_INFORMATIVE_MS`, so a Speed Review time still says something about the card. */
export const MAX_SPEED_REVIEW_MS = 20_000

/**
 * How long Speed Review gives a card before it counts as missed (#134), in whole seconds.
 * Longer answers get more, typing more than flipping, and a listening card time to hear it.
 */
export function speedReviewMs(card: ExerciseCard): number {
  const kind = exerciseKind(card.exercise)
  // A choice card's learner reads every option, not only the answer.
  const read =
    kind === "choice" && card.options !== undefined
      ? card.options
      : [exerciseAnswers(card)[0] ?? ""]
  const characters = read.reduce(
    (sum, text) => sum + Array.from(normalizeAnswer(text)).length,
    0
  )
  const ms =
    SPEED_BASE_MS[kind] +
    SPEED_PER_CHARACTER_MS[kind] * characters +
    (card.exercise === "listening-flip" ? SPEED_LISTENING_MS : 0)
  return Math.min(MAX_SPEED_REVIEW_MS, Math.ceil(ms / 1_000) * 1_000)
}

function quickMs(answer: string): number {
  return BASE_MS + PER_CHARACTER_MS * Array.from(normalizeAnswer(answer)).length
}
