import { evaluateChoice } from "../answer/choice"
import {
  evaluateAnswer,
  spellingCheck,
  type Evaluation,
  type SpellingCheck,
  type Strictness,
} from "../answer/evaluate"
import {
  applyOutcome,
  canMarkKnown,
  DEFAULT_GRADING,
  type AnswerOutcome,
  type Grading,
  type OutcomeLog,
  type ReviewOutcome,
} from "../srs/outcome"
import type { CardProgress } from "../srs/progress"
import {
  checksSpelling,
  exerciseAnswers,
  exerciseKind,
  exerciseLanguage,
  exerciseOtherWords,
  type CourseLanguages,
  type Exercise,
  type ExerciseCard,
  type ExerciseKind,
} from "./exercise"
import { attemptChoices, capElapsedMs, type Attempt } from "./timing"

/**
 * New words met before they are practiced. Working memory holds about four
 * new items (Cowan, 2001); 5 makes the default daily 10 two even rounds (#241).
 */
export const LEARN_BATCH_SIZE = 5

// The study-session state machine (docs/state-management.md; diagram in
// packages/core/README.md). Any other status × event pair is a no-op.

/**
 * The least a card needs to be studied: its progress, how it is tested this
 * session, and its answers. Apps extend it with the mnemonic, audio…
 */
export type SessionCard = ExerciseCard & {
  readonly progress: CardProgress
}

/** One review in this session, ready to persist. */
export type SessionReview = OutcomeLog & {
  /** Response time from `capElapsedMs`; `null` when unknown. */
  readonly durationMs: number | null
  /** How the word was tested. */
  readonly exercise: Exercise
  /** How the word was spelled, when it was typed in the learning language (#147). */
  readonly spelling: SpellingCheck | null
}

/**
 * A later step of a learn session: meet a batch of new words, or practice
 * them. Review sessions have none.
 */
export type SessionPhase<T extends SessionCard> = {
  readonly step: "meet" | "practice"
  /** In the order they will be shown. */
  readonly cards: readonly T[]
}

type InProgress<T extends SessionCard> = {
  /** Cards still to meet or study in this step; the first is on screen. */
  readonly queue: readonly [T, ...T[]]
  /** Cards finished, with updated progress, in the order they finished. */
  readonly finished: readonly T[]
  /** Every review so far, including each miss of a requeued card. */
  readonly reviews: readonly SessionReview[]
  /** What comes after the queue, in order. Empty in a review session. */
  readonly upcoming: readonly SessionPhase<T>[]
}

export type SessionState<T extends SessionCard> =
  /**
   * A new word shown with its meaning and mnemonic, no test. Meeting saves
   * nothing: the word's first practice is its first review.
   */
  | ({
      readonly status: "meet"
      /** Words in this batch, so the app can say "New word 2 of 5". */
      readonly batchSize: number
    } & InProgress<T>)
  | ({ readonly status: "prompt" } & InProgress<T>)
  | ({
      readonly status: "answered"
      /** What the learner typed or picked; `null` if they revealed or flipped. */
      readonly answer: string | null
      /** `null` if revealed or flipped: nothing was typed or picked to check. */
      readonly evaluation: Evaluation | null
      /** How the word was spelled: `null` unless it was typed in the learning language. */
      readonly spelling: SpellingCheck | null
      readonly elapsedMs: number | null
      /**
       * Speed Review's countdown ran out (#134): nothing was typed or flipped,
       * and only `missed` resolves the card.
       */
      readonly timeUp: boolean
    } & InProgress<T>)
  /**
   * The learner stepped away (#134). The card is hidden and nothing can be
   * answered until `RESUME` brings back the state it paused, as it was.
   */
  | {
      readonly status: "paused"
      readonly resume: PausableState<T>
    }
  | {
      readonly status: "complete"
      readonly finished: readonly T[]
      readonly reviews: readonly SessionReview[]
    }

/** Where a session can pause from: a card is on screen. */
export type PausableState<T extends SessionCard> = Extract<
  SessionState<T>,
  { status: "meet" | "prompt" | "answered" }
>

export type SessionEvent =
  /** The learner typed an answer. `elapsedMs` is raw; the reducer caps it. */
  | {
      readonly type: "SUBMIT"
      readonly answer: string
      readonly elapsedMs: number | null
      /**
       * `strict` holds a word typed in the learning language to how it is written (#147). A meaning,
       * typed in the learner's own language, is always checked the forgiving way.
       */
      readonly strictness?: Strictness
      /** The course's languages, so the Evaluator checks with the answer's language rules (#135). */
      readonly languages?: CourseLanguages
    }
  /**
   * The learner picked one of a choice card's options (#137). Ignored on any other card, and for
   * a pick that isn't one of its `options`. `elapsedMs` is raw.
   */
  | {
      readonly type: "CHOOSE"
      readonly option: string
      readonly elapsedMs: number | null
      /** The course's languages, so two options are compared with the options' language rules. */
      readonly languages?: CourseLanguages
    }
  /** The learner met the word on screen and moves on. Saves nothing. */
  | { readonly type: "NEXT" }
  /** The learner revealed a typed or choice card's answer without answering. */
  | { readonly type: "REVEAL"; readonly elapsedMs: number | null }
  /**
   * The learner thought of the answer and flipped a flip card, to rate
   * themselves. Ignored on a typed card, as SUBMIT and REVEAL are on a flip card.
   */
  | { readonly type: "FLIP"; readonly elapsedMs: number | null }
  /**
   * "I already know it": settles a new word as `known` with no test, and moves
   * on. Ignored unless the card on screen passes `canMarkKnown`.
   */
  | {
      readonly type: "KNOW"
      readonly elapsedMs: number | null
      readonly now: Date
      /** The learner's grading settings (#133); `DEFAULT_GRADING` if unset. */
      readonly grading?: Grading
    }
  /**
   * Ignored unless the outcome is in `outcomeChoices` for the grading mode.
   * `missed` requeues the card at the back until it is no longer missed.
   */
  | {
      readonly type: "RESOLVE"
      /** One of `attemptChoices(sessionAttempt(state), grading.mode)`. */
      readonly outcome: AnswerOutcome
      readonly now: Date
      /** The learner's grading settings (#133); `DEFAULT_GRADING` if unset. */
      readonly grading?: Grading
    }
  /** Study the same cards again. */
  | { readonly type: "RESTART" }
  /** Hide the card and stop everything until `RESUME` (#134). */
  | { readonly type: "PAUSE" }
  /** Bring back the paused card, as it was. */
  | { readonly type: "RESUME" }
  /**
   * Speed Review's countdown ran out on the card on screen (#134). It turns
   * over like a reveal, and only `missed` resolves it. `elapsedMs` is raw.
   */
  | { readonly type: "TIME_UP"; readonly elapsedMs: number | null }

/** The first state for a list of cards, in order. No cards means complete. */
export function startSession<T extends SessionCard>(
  cards: readonly T[]
): SessionState<T> {
  return enter({ step: "practice", cards }, [], [], [])
}

export type LearnSessionOptions = {
  /** A number in [0, 1), like `Math.random`. Shuffles each practice round. */
  readonly random: () => number
  readonly batchSize?: number
}

/**
 * The first state for new words: meet a batch in course order, practice it
 * in a shuffled order, then the next batch. No cards means complete.
 */
export function startLearnSession<T extends SessionCard>(
  cards: readonly T[],
  { random, batchSize = LEARN_BATCH_SIZE }: LearnSessionOptions
): SessionState<T> {
  const size = Math.max(1, Math.floor(batchSize))
  const phases: SessionPhase<T>[] = []
  for (let start = 0; start < cards.length; start += size) {
    const batch = cards.slice(start, start + size)
    phases.push(
      { step: "meet", cards: batch },
      { step: "practice", cards: shuffled(batch, random) }
    )
  }
  const [first, ...rest] = phases
  return first === undefined
    ? { status: "complete", finished: [], reviews: [] }
    : enter(first, rest, [], [])
}

/** Words settled so far, and in all, for the progress bar. */
export function sessionCounts<T extends SessionCard>(
  state: SessionState<T>
): { readonly settled: number; readonly total: number } {
  if (state.status === "paused") return sessionCounts(state.resume)
  const settled = state.finished.length
  if (state.status === "complete") return { settled, total: settled }
  // A word being met is counted in the practice step that follows it.
  const queued = state.status === "meet" ? 0 : state.queue.length
  const upcoming = state.upcoming
    .filter((phase) => phase.step === "practice")
    .reduce((sum, phase) => sum + phase.cards.length, 0)
  return { settled, total: settled + queued + upcoming }
}

export function sessionReducer<T extends SessionCard>(
  state: SessionState<T>,
  event: SessionEvent
): SessionState<T> {
  switch (state.status) {
    case "meet":
      switch (event.type) {
        case "NEXT":
          return meetNext(state, state.queue.slice(1), state)
        case "KNOW":
          return know(state, event)
        case "PAUSE":
          return { status: "paused", resume: state }
        default:
          return state
      }
    case "prompt":
      switch (event.type) {
        case "SUBMIT":
          return kindOf(state) === "typed" ? submit(state, event) : state
        case "CHOOSE":
          return kindOf(state) === "choice" ? choose(state, event) : state
        case "REVEAL":
        case "FLIP":
          // REVEAL belongs to a typed or choice card, FLIP to a flip card.
          return (kindOf(state) === "flip") === (event.type === "FLIP")
            ? answer(state, {
                answer: null,
                evaluation: null,
                elapsedMs: event.elapsedMs,
              })
            : state
        case "TIME_UP":
          return answer(state, {
            answer: null,
            evaluation: null,
            elapsedMs: event.elapsedMs,
            timeUp: true,
          })
        case "KNOW":
          return know(state, event)
        case "PAUSE":
          return { status: "paused", resume: state }
        default:
          return state
      }
    case "answered":
      switch (event.type) {
        case "RESOLVE":
          return resolve(state, event)
        case "PAUSE":
          return { status: "paused", resume: state }
        default:
          return state
      }
    case "paused":
      return event.type === "RESUME" ? state.resume : state
    case "complete":
      return event.type === "RESTART" ? startSession(state.finished) : state
  }
}

function kindOf<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "prompt" }>
): ExerciseKind {
  return exerciseKind(state.queue[0].exercise)
}

/**
 * What the card on screen was answered with, for `attemptChoices` and `defaultOutcome`: the
 * same choices the reducer accepts in `RESOLVE`, so the dock and the reducer never disagree.
 */
export function sessionAttempt<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "answered" }>
): Attempt {
  if (state.timeUp) return { kind: "time_up" }
  const card = state.queue[0]
  switch (exerciseKind(card.exercise)) {
    case "typed":
      return { kind: "typed", evaluation: state.evaluation }
    case "choice":
      return {
        kind: "choice",
        evaluation: state.evaluation,
        options: card.options ?? [],
      }
    case "flip":
      return { kind: "flip", answer: exerciseAnswers(card)[0] ?? "" }
  }
}

function submit<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "prompt" }>,
  event: Extract<SessionEvent, { type: "SUBMIT" }>
): SessionState<T> {
  const card = state.queue[0]
  const term = checksSpelling(card.exercise)
  const strictness = term ? (event.strictness ?? "assistive") : "assistive"
  const evaluation = evaluateAnswer(exerciseAnswers(card), event.answer, {
    otherWords: exerciseOtherWords(card),
    strictness,
    caseMatters: card.ignoreCase !== true,
    ...(event.languages && {
      language: exerciseLanguage(card.exercise, event.languages),
    }),
  })
  return answer(state, {
    answer: event.answer,
    evaluation,
    spelling: term ? spellingCheck(evaluation, strictness) : null,
    elapsedMs: event.elapsedMs,
  })
}

function choose<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "prompt" }>,
  event: Extract<SessionEvent, { type: "CHOOSE" }>
): SessionState<T> {
  const card = state.queue[0]
  if (card.options !== undefined && !card.options.includes(event.option)) {
    return state
  }
  const evaluation = evaluateChoice(exerciseAnswers(card), event.option, {
    otherWords: exerciseOtherWords(card),
    ...(event.languages && {
      language: exerciseLanguage(card.exercise, event.languages),
    }),
  })
  return answer(state, {
    answer: event.option,
    evaluation,
    elapsedMs: event.elapsedMs,
  })
}

function answer<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "prompt" }>,
  {
    answer,
    evaluation,
    spelling = null,
    elapsedMs,
    timeUp = false,
  }: {
    answer: string | null
    evaluation: Evaluation | null
    spelling?: SpellingCheck | null
    elapsedMs: number | null
    timeUp?: boolean
  }
): SessionState<T> {
  return {
    status: "answered",
    queue: state.queue,
    finished: state.finished,
    reviews: state.reviews,
    upcoming: state.upcoming,
    answer,
    evaluation,
    spelling,
    elapsedMs: cappedOrNull(elapsedMs),
    timeUp,
  }
}

function know<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "meet" | "prompt" }>,
  event: Extract<SessionEvent, { type: "KNOW" }>
): SessionState<T> {
  return canMarkKnown(state.queue[0].progress)
    ? settle(state, "known", cappedOrNull(event.elapsedMs), event)
    : state
}

function resolve<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "answered" }>,
  event: Extract<SessionEvent, { type: "RESOLVE" }>
): SessionState<T> {
  const { mode } = event.grading ?? DEFAULT_GRADING
  if (!attemptChoices(sessionAttempt(state), mode).includes(event.outcome)) {
    return state
  }
  return settle(state, event.outcome, state.elapsedMs, event)
}

/**
 * Records the card on screen's outcome and moves to the next card. A word
 * settled while being met leaves the practice that follows too.
 */
function settle<T extends SessionCard>(
  state: Extract<SessionState<T>, { queue: unknown }>,
  outcome: ReviewOutcome,
  durationMs: number | null,
  { now, grading = DEFAULT_GRADING }: { now: Date; grading?: Grading }
): SessionState<T> {
  const [current, ...rest] = state.queue
  const { progress, log } = applyOutcome(current.progress, outcome, now, {
    desiredRetention: grading.desiredRetention,
  })
  const card: T = { ...current, progress }
  const reviews = [
    ...state.reviews,
    {
      ...log,
      durationMs,
      exercise: current.exercise,
      spelling: state.status === "answered" ? state.spelling : null,
    },
  ]

  const missed = outcome === "missed"
  const queue = missed ? [...rest, card] : rest
  const finished = missed ? state.finished : [...state.finished, card]

  if (state.status === "meet") {
    const id = current.progress.cardId
    const upcoming = state.upcoming.map((phase) => ({
      step: phase.step,
      cards: phase.cards.filter((c) => c.progress.cardId !== id),
    }))
    return meetNext(state, rest, { finished, reviews, upcoming })
  }

  const [first, ...later] = queue
  return first === undefined
    ? advance(state.upcoming, finished, reviews)
    : {
        status: "prompt",
        queue: [first, ...later],
        finished,
        reviews,
        upcoming: state.upcoming,
      }
}

function meetNext<T extends SessionCard>(
  state: Extract<SessionState<T>, { status: "meet" }>,
  rest: readonly T[],
  {
    finished,
    reviews,
    upcoming,
  }: Pick<InProgress<T>, "finished" | "reviews" | "upcoming">
): SessionState<T> {
  const [first, ...later] = rest
  return first === undefined
    ? advance(upcoming, finished, reviews)
    : {
        status: "meet",
        batchSize: state.batchSize,
        queue: [first, ...later],
        finished,
        reviews,
        upcoming,
      }
}

function advance<T extends SessionCard>(
  upcoming: readonly SessionPhase<T>[],
  finished: readonly T[],
  reviews: readonly SessionReview[]
): SessionState<T> {
  const [phase, ...rest] = upcoming
  return phase === undefined
    ? { status: "complete", finished, reviews }
    : enter(phase, rest, finished, reviews)
}

function enter<T extends SessionCard>(
  phase: SessionPhase<T>,
  upcoming: readonly SessionPhase<T>[],
  finished: readonly T[],
  reviews: readonly SessionReview[]
): SessionState<T> {
  const [first, ...rest] = phase.cards
  if (first === undefined) return advance(upcoming, finished, reviews)
  const queue: [T, ...T[]] = [first, ...rest]
  return phase.step === "meet"
    ? {
        status: "meet",
        batchSize: phase.cards.length,
        queue,
        finished,
        reviews,
        upcoming,
      }
    : { status: "prompt", queue, finished, reviews, upcoming }
}

/** Fisher–Yates with the caller's randomness, so the reducer stays pure. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j] as T, result[i] as T]
  }
  return result
}

function cappedOrNull(elapsedMs: number | null): number | null {
  return elapsedMs === null ? null : capElapsedMs(elapsedMs)
}
