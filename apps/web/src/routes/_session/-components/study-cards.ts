import { choiceOptions, hasChoice } from "@workspace/core/study/choice"
import {
  pickExercise,
  spellingDue,
  type Exercise,
} from "@workspace/core/study/exercise"
import type { StudyCardData } from "@workspace/schemas/api/study"
import type { Card } from "@workspace/schemas/content/card"

/**
 * Card shapes for a study session. They come from `@workspace/schemas`, the
 * contract `GET /api/courses/:courseId/study` answers with (#112).
 */
export type { Mnemonic } from "@workspace/schemas/content/mnemonic"

/** A picture of what a word means, never its mnemonic's picture (#137, #248). */
export type { MeaningImage } from "@workspace/schemas/content/card"

/** A card's content, as the study screens use it. */
export type StudyCard = Card

/** A card with the viewer's progress on it, as the API sends it. */
export type ProgressCard = StudyCardData

/**
 * A card in a study session: what `@workspace/core`'s session reducer
 * schedules, tested by its `exercise` (#245), with a choice card's `options` (#137).
 */
export type SessionStudyCard = ProgressCard & {
  readonly exercise: Exercise
  readonly options?: readonly string[] | undefined
}

const NO_DISTRACTORS = { meanings: [], terms: [] } as const

type WithExercisesOptions = {
  /** A number in [0, 1), like `Math.random`. */
  random: () => number
  /** Whether the browser has a voice for the course's language (`hasVoiceFor`), so a listening card is never silent. */
  audio: boolean
  /** Strict spelling (#147): a word whose spelling is due is typed in its language. */
  strict?: boolean
  /** When the session starts, for the spelling track's due date. */
  now?: Date
}

/** Gives each card the exercise it is tested by this session (`pickExercise`), and a choice card its options. */
export function withExercises(
  cards: readonly ProgressCard[],
  { random, audio, strict = false, now = new Date() }: WithExercisesOptions
): SessionStudyCard[] {
  return cards.map((card) =>
    withOptions(
      {
        ...card,
        exercise: pickExercise(
          card.progress,
          {
            audio,
            meaningPicture: card.meaningImage !== undefined,
            spellingDue:
              strict && spellingDue(card.progress, card.spelling, now),
            meaningChoice: hasChoice(card.distractors?.meanings),
            termChoice: hasChoice(card.distractors?.terms),
          },
          random
        ),
      },
      random
    )
  )
}

/** A choice card's options, drawn once so they stay put when a missed card comes back (#137). */
export function withOptions(
  card: SessionStudyCard,
  random: () => number
): SessionStudyCard {
  const options = choiceOptions(
    card,
    card.distractors ?? NO_DISTRACTORS,
    random
  )
  return options.length === 0 ? card : { ...card, options }
}
