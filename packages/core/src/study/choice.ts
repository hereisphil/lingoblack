import { normalizeAnswer } from "../answer/normalize"
import type { MeaningCard } from "../answer/same-meaning"
import { exerciseAsks, exerciseKind, type ExerciseCard } from "./exercise"

/** Options a choice card shows, the answer among them (#137). */
export const CHOICE_OPTIONS = 4

/** The fewest a choice card shows: with fewer, a word is never tested by choice. */
export const MIN_CHOICE_OPTIONS = 3

/** What `choiceDistractors` needs from each card of a course. */
export type ChoiceCard = MeaningCard & {
  /** Wrong options of the same one come first. */
  readonly partOfSpeech?: string
}

/** Wrong options for one card: its part of speech first, then nearest in the course. */
export type ChoiceDistractors = {
  /** Other words' shown meanings, none of them right for this word. */
  readonly meanings: readonly string[]
  /** Other words, none of them right for this word's shown meaning. */
  readonly terms: readonly string[]
}

type Normalized = {
  readonly card: ChoiceCard
  readonly term: string
  readonly shown: string
  readonly answers: ReadonlySet<string>
}

/**
 * Wrong options for each of `cardIds`, likeliest mix-ups first, and never one that is also right
 * (bank and bench for banco). How they are chosen: packages/core/README.md, "Exercises".
 */
export function choiceDistractors(
  cards: readonly ChoiceCard[],
  cardIds: Iterable<string>,
  /** The most of each kind per card: more than a card shows, so the same ones don't always come back. */
  pool: number
): ReadonlyMap<string, ChoiceDistractors> {
  const normalized: Normalized[] = cards.map((card) => ({
    card,
    term: normalizeAnswer(card.term),
    shown: normalizeAnswer(card.answers[0] ?? ""),
    answers: new Set(card.answers.map((answer) => normalizeAnswer(answer))),
  }))
  const indexById = new Map(
    cards.map((card, index) => [card.cardId, index] as const)
  )

  const result = new Map<string, ChoiceDistractors>()
  for (const cardId of cardIds) {
    const index = indexById.get(cardId)
    const own = index === undefined ? undefined : normalized[index]
    if (index === undefined || own === undefined) continue
    const meanings: string[] = []
    const terms: string[] = []
    const seenMeanings = new Set(own.answers)
    const seenTerms = new Set([own.term])
    for (const other of likeliest(normalized, index)) {
      if (meanings.length >= pool && terms.length >= pool) break
      // Another card for the same word: its meaning is right for this word too.
      if (
        meanings.length < pool &&
        other.term !== own.term &&
        other.shown !== "" &&
        !seenMeanings.has(other.shown)
      ) {
        seenMeanings.add(other.shown)
        meanings.push(other.card.answers[0] ?? "")
      }
      // A word that also means what this card shows is right too: estar for "to be".
      if (
        terms.length < pool &&
        other.term !== "" &&
        !seenTerms.has(other.term) &&
        !other.answers.has(own.shown)
      ) {
        seenTerms.add(other.term)
        terms.push(other.card.term)
      }
    }
    result.set(cardId, { meanings, terms })
  }
  return result
}

/** The other cards: those of the same part of speech, nearest first, then the rest, nearest first. */
function* likeliest(
  cards: readonly Normalized[],
  index: number
): Generator<Normalized> {
  const partOfSpeech = cards[index]?.card.partOfSpeech
  for (const same of [true, false]) {
    for (const other of nearest(cards, index)) {
      if ((other.card.partOfSpeech === partOfSpeech) === same) yield other
    }
  }
}

/** The other cards, nearest first: one after, one before, two after… */
function* nearest<T>(items: readonly T[], index: number): Generator<T> {
  for (let distance = 1; distance < items.length; distance++) {
    const after = items[index + distance]
    if (after !== undefined) yield after
    const before = index - distance >= 0 ? items[index - distance] : undefined
    if (before !== undefined) yield before
  }
}

/** Whether there are enough wrong options to test a word by choice, for `pickExercise`'s materials. */
export function hasChoice(distractors: readonly string[] | undefined): boolean {
  return (distractors?.length ?? 0) >= MIN_CHOICE_OPTIONS - 1
}

/**
 * A choice card's options, in the order shown: its answer and up to three wrong options, drawn and
 * shuffled with `random` (like `Math.random`). Empty for a card that isn't tested by choice.
 */
export function choiceOptions(
  card: ExerciseCard,
  distractors: ChoiceDistractors,
  random: () => number
): readonly string[] {
  if (exerciseKind(card.exercise) !== "choice") return []
  const term = exerciseAsks(card.exercise) === "term"
  const answer = term ? card.term : (card.answers[0] ?? "")
  const wrong = shuffled(
    term ? distractors.terms : distractors.meanings,
    random
  )
  return shuffled([answer, ...wrong.slice(0, CHOICE_OPTIONS - 1)], random)
}

/** Fisher–Yates with the caller's randomness. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(random() * (i + 1)), i)
    ;[result[i], result[j]] = [result[j] as T, result[i] as T]
  }
  return result
}
