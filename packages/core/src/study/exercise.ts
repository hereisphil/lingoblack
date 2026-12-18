import type { CardProgress } from "../srs/progress"

/**
 * One way to test a word (#245). Every exercise rates the same FSRS progress;
 * which one a review used is logged, in case directions split later (#137).
 */
export const EXERCISES = [
  "meaning-typed",
  "listening-flip",
  "term-typed",
  "picture-flip",
  "meaning-choice",
  "term-choice",
] as const

/** What each one asks of the learner: packages/core/README.md, "Exercises". */
export type Exercise = (typeof EXERCISES)[number]

/**
 * `typed`: the Evaluator checks what the learner typed. `flip`: the learner thinks of the answer,
 * flips the card, and rates themselves. `choice`: the learner picks the answer from a few (#137).
 */
export type ExerciseKind = "typed" | "flip" | "choice"

const KIND = {
  "meaning-typed": "typed",
  "listening-flip": "flip",
  "term-typed": "typed",
  "picture-flip": "flip",
  "meaning-choice": "choice",
  "term-choice": "choice",
} as const satisfies Record<Exercise, ExerciseKind>

export function exerciseKind(exercise: Exercise): ExerciseKind {
  return KIND[exercise]
}

/** What the learner has to produce: the meaning when the word is the prompt, the word otherwise. */
export type ExerciseAsks = "meaning" | "term"

const ASKS = {
  "meaning-typed": "meaning",
  "listening-flip": "meaning",
  "term-typed": "term",
  "picture-flip": "term",
  "meaning-choice": "meaning",
  "term-choice": "term",
} as const satisfies Record<Exercise, ExerciseAsks>

export function exerciseAsks(exercise: Exercise): ExerciseAsks {
  return ASKS[exercise]
}

/**
 * Whether the learner types the word itself, in the learning language: the only answer whose
 * spelling is checked and tracked (#147). A meaning is typed in their own language.
 */
export function checksSpelling(exercise: Exercise): boolean {
  return exerciseKind(exercise) === "typed" && exerciseAsks(exercise) === "term"
}

/** A course's two languages, as BCP 47 tags. */
export type CourseLanguages = {
  /** The terms'. */
  readonly learning: string
  /** The meanings'. */
  readonly answer: string
}

/**
 * The language the learner answers in: the learning language when the word is asked (#247), the answer
 * language when the meaning is. It picks the Evaluator's policy (#135) and the answer field's `lang`.
 */
export function exerciseLanguage(
  exercise: Exercise,
  languages: CourseLanguages
): string {
  return exerciseAsks(exercise) === "term"
    ? languages.learning
    : languages.answer
}

/** What an exercise needs from a card to know its answer. */
export type ExerciseCard = {
  readonly exercise: Exercise
  /** The word, in the learning language. */
  readonly term: string
  /** Accepted meanings, in the answer language. */
  readonly answers: readonly string[]
  /** Other words with the first meaning, like estar for ser: the API's `sameMeaning` (#247). */
  readonly sameMeaning?: readonly string[] | undefined
  /** The author says capitals don't matter for this word, even in strict spelling (#147). */
  readonly ignoreCase?: boolean | undefined
  /** A choice card's options in the order shown, the answer among them (`choiceOptions`, #137). */
  readonly options?: readonly string[] | undefined
}

/**
 * The answers this exercise asks for, any one right: the meanings when the
 * word is the prompt, the word when the meaning or a picture is.
 */
export function exerciseAnswers(card: ExerciseCard): readonly string[] {
  return exerciseAsks(card.exercise) === "term" ? [card.term] : card.answers
}

/**
 * Words that are right for the prompt but not the card's own, graded `near` by the Evaluator:
 * estar when ser's meaning, "to be", is the prompt. None when the word is the prompt.
 */
export function exerciseOtherWords(card: ExerciseCard): readonly string[] {
  return exerciseAsks(card.exercise) === "term" ? (card.sameMeaning ?? []) : []
}

/** What a card has that some exercises need. */
export type ExerciseMaterials = {
  /** The word can be played aloud in its language (#246). */
  readonly audio: boolean
  /** The card has a picture of its meaning, never the mnemonic's (#248). */
  readonly meaningPicture: boolean
  /** The learner spells strictly and the word's spelling track is due (`spellingDue`, #147). */
  readonly spellingDue?: boolean | undefined
  /** Enough other meanings in the course to pick this word's from (`hasChoice`, #137). */
  readonly meaningChoice?: boolean | undefined
  /** Enough other words in the course to pick this one from, by its meaning (#137). */
  readonly termChoice?: boolean | undefined
}

/**
 * How often each exercise comes up against the others. Picking from a few is easier than
 * recalling and can be a lucky guess, so the two choice exercises together count as one (#137).
 */
const WEIGHT = {
  "meaning-typed": 1,
  "listening-flip": 1,
  "term-typed": 1,
  "picture-flip": 1,
  "meaning-choice": 0.5,
  "term-choice": 0.5,
} as const satisfies Record<Exercise, number>

/**
 * Whether a word's spelling should be tested now, under strict spelling (#147): its spelling
 * track is due, or it has none yet. A word not yet in review is tested for its meaning first.
 */
export function spellingDue(
  progress: CardProgress,
  spelling: CardProgress | undefined,
  now: Date
): boolean {
  if (progress.state !== "review") return false
  return spelling === undefined || Date.parse(spelling.due) <= now.getTime()
}

/**
 * How to test a word this session: packages/core/README.md, "Exercises". A word in review
 * gets any exercise it has at random, by `WEIGHT`, or is typed when its spelling is due.
 */
export function pickExercise(
  progress: CardProgress,
  materials: ExerciseMaterials,
  random: () => number
): Exercise {
  if (progress.state !== "review") return "meaning-typed"
  // Strict spelling is graded only on the word typed in its language.
  if (materials.spellingDue === true) return "term-typed"
  const offered = EXERCISES.filter((exercise) => {
    switch (exercise) {
      case "meaning-typed":
      case "term-typed":
        return true
      case "listening-flip":
        return materials.audio
      case "picture-flip":
        return materials.meaningPicture
      case "meaning-choice":
        return materials.meaningChoice === true
      case "term-choice":
        return materials.termChoice === true
    }
  })
  const total = offered.reduce((sum, exercise) => sum + WEIGHT[exercise], 0)
  const drawn = random() * total
  let reached = 0
  for (const exercise of offered) {
    reached += WEIGHT[exercise]
    if (drawn < reached) return exercise
  }
  return offered.at(-1) ?? "meaning-typed"
}
