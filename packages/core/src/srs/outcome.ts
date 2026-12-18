import {
  recallVerdict,
  type Evaluation,
  type SpellingCheck,
} from "../answer/evaluate"
import {
  applyRating,
  previewDue,
  type CardProgress,
  type FsrsRating,
  type ReviewLog,
  type ScheduleOptions,
} from "./progress"
import { DEFAULT_DESIRED_RETENTION } from "./scheduler"

/**
 * How a card went after an answer or a reveal: what the learner picks in the
 * dock. `tough` means got there, but it was a struggle or a guess.
 */
export type AnswerOutcome = "missed" | "tough" | "got_it" | "easy"

/**
 * How a card went, in LingoBlack's terms: stable codes apps map to labels.
 * `known` is "I already know it" on a new word, settled with no test (#158).
 */
export type ReviewOutcome = AnswerOutcome | "known"

/**
 * The Rating Mapper: the one place a LingoBlack outcome becomes an FSRS rating.
 * `known` is Easy: one check weeks later, as people overestimate what they know.
 */
const RATING_FOR_OUTCOME = {
  missed: 1,
  tough: 2,
  got_it: 3,
  easy: 4,
  known: 4,
} as const satisfies Record<ReviewOutcome, FsrsRating>

const ALL_OUTCOMES = [
  "missed",
  "tough",
  "got_it",
  "easy",
] as const satisfies readonly AnswerOutcome[]

/**
 * How a learner grades a card (#133). `assistive` lets the answer narrow the
 * choices; `simple` is missed or got it; `full` always offers all four.
 */
export const GRADING_MODES = ["assistive", "simple", "full"] as const

export type GradingMode = (typeof GRADING_MODES)[number]

/** A learner's grading settings, as a study session uses them. */
export type Grading = {
  readonly mode: GradingMode
  readonly desiredRetention: number
}

export const DEFAULT_GRADING = {
  mode: "assistive",
  desiredRetention: DEFAULT_DESIRED_RETENTION,
} as const satisfies Grading

export type OutcomeLog = ReviewLog & { readonly outcome: ReviewOutcome }

export type OutcomeReview = {
  readonly progress: CardProgress
  readonly log: OutcomeLog
}

/**
 * The outcomes a learner may pick, worst to best. `null` means revealed
 * without typing. Rules for each mode: packages/core/README.md.
 */
export function outcomeChoices(
  evaluation: Evaluation | null,
  mode: GradingMode = "assistive"
): readonly AnswerOutcome[] {
  switch (mode) {
    case "assistive":
      return assistiveChoices(evaluation)
    case "simple":
      return simpleChoices(evaluation)
    case "full":
      return ALL_OUTCOMES
  }
}

/**
 * The outcomes after a pick from a few options (#137). As `outcomeChoices`, but a right pick in
 * `assistive` is got it or a guess, never easy: recognizing a word is easier than recalling it.
 */
export function recognitionChoices(
  evaluation: Evaluation | null,
  mode: GradingMode = "assistive"
): readonly AnswerOutcome[] {
  return mode === "assistive" &&
    evaluation !== null &&
    recallVerdict(evaluation) === "exact"
    ? ["tough", "got_it"]
    : outcomeChoices(evaluation, mode)
}

/** On a near answer the learner says typo or struggle. */
function assistiveChoices(
  evaluation: Evaluation | null
): readonly AnswerOutcome[] {
  if (evaluation === null) return ALL_OUTCOMES
  switch (recallVerdict(evaluation)) {
    case "exact":
      return ["got_it", "easy"]
    case "near":
      return ["tough", "got_it"]
    case "wrong":
      return ["missed"]
  }
}

/** Pass or fail: a correct answer is got it, a near one is the learner's call. */
function simpleChoices(
  evaluation: Evaluation | null
): readonly AnswerOutcome[] {
  switch (evaluation === null ? undefined : recallVerdict(evaluation)) {
    case "exact":
      return ["got_it"]
    case "wrong":
      return ["missed"]
    case "near":
    case undefined:
      return ["missed", "got_it"]
  }
}

/** Schedule a card from how it went. The log records the outcome too. */
export function applyOutcome(
  progress: CardProgress,
  outcome: ReviewOutcome,
  now: Date,
  options: ScheduleOptions = {}
): OutcomeReview {
  const { progress: next, log } = applyRating(
    progress,
    RATING_FOR_OUTCOME[outcome],
    now,
    options
  )
  return { progress: next, log: { ...log, outcome } }
}

/**
 * Whether "I already know it" is offered: only for a word the learner has
 * never reviewed, never one already in learning or review.
 */
export function canMarkKnown(progress: CardProgress): boolean {
  return progress.state === "new"
}

/**
 * When the card would next be due for each answer outcome, without reviewing
 * it, for hints like "see this again in 5 days".
 */
export function previewOutcomeDue(
  progress: CardProgress,
  now: Date,
  options: ScheduleOptions = {}
): Record<AnswerOutcome, string> {
  const due = previewDue(progress, now, options)
  return {
    missed: due[RATING_FOR_OUTCOME.missed],
    tough: due[RATING_FOR_OUTCOME.tough],
    got_it: due[RATING_FOR_OUTCOME.got_it],
    easy: due[RATING_FOR_OUTCOME.easy],
  }
}

/**
 * How a strictly checked answer rates the word's spelling track (#147): written exactly or not.
 * `null` when spelling wasn't checked strictly, so the track is left alone.
 */
export function spellingOutcome(
  check: SpellingCheck | null
): "missed" | "got_it" | null {
  if (check === null || !check.strict) return null
  return check.errors.length === 0 ? "got_it" : "missed"
}
