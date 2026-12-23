import { z } from "zod"

import { idSchema } from "./id"
import { MAX_ALT_LENGTH, mnemonicSchema, shippedImageSrc } from "./mnemonic"

/** Grammar fields are stable codes; the UI maps them to labels in the UI locale. */
export const partOfSpeechSchema = z.enum([
  "noun",
  "verb",
  "adjective",
  "adverb",
  "phrase",
])

export type PartOfSpeech = z.infer<typeof partOfSpeechSchema>

export const grammaticalGenderSchema = z.enum([
  "masculine",
  "feminine",
  "neuter",
])

export type GrammaticalGender = z.infer<typeof grammaticalGenderSchema>

/** Named by what it shows: `/meaning-pictures/house.svg`. */
export const meaningImageSrcSchema = shippedImageSrc("meaning-pictures")

/**
 * A picture of what the word means, for the picture card (#248). Never the mnemonic's picture,
 * which often shows the pun and gives the answer away (#137).
 */
export const meaningImageSchema = z.object({
  src: meaningImageSrcSchema,
  /**
   * Names the thing in the course's `answerLanguage`, never the word: "A house". A screen reader
   * user hears it and says the word in the learning language.
   */
  alt: z.string().min(1).max(MAX_ALT_LENGTH),
})

export type MeaningImage = z.infer<typeof meaningImageSchema>

/**
 * Longest text on a card. A term or answer is a word or short phrase, an
 * example one sentence. Bounded so one card can't fill a session (#185).
 */
export const CARD_TEXT_LIMITS = {
  term: 100,
  answer: 100,
  answers: 10,
  phonetic: 100,
  example: 300,
}

/**
 * One word to learn: what the course teaches, never how well a learner knows
 * it. That is `CardProgress` (`@workspace/schemas/srs/progress`).
 */
export const cardSchema = z.object({
  cardId: idSchema,
  /**
   * The word or phrase being learned, in the course's `learningLanguage`. A noun carries its
   * article where the language has them: "le fromage", "el agua" (#311).
   */
  term: z.string().min(1).max(CARD_TEXT_LIMITS.term),
  partOfSpeech: partOfSpeechSchema,
  /** Only for languages and words that have one. */
  gender: grammaticalGenderSchema.optional(),
  /**
   * Accepted meanings in the course's `answerLanguage`; any one counts. The
   * first is shown on reveal. Same field as core's `SessionCard`.
   */
  answers: z
    .array(z.string().min(1).max(CARD_TEXT_LIMITS.answer))
    .nonempty()
    .max(CARD_TEXT_LIMITS.answers),
  /** IPA, or a romanization for non-Latin scripts. Shown on reveal. */
  phonetic: z.string().min(1).max(CARD_TEXT_LIMITS.phonetic),
  /** A sentence using the term, and what it means. Shown on reveal. */
  example: z.object({
    /** In the course's `learningLanguage`. */
    text: z.string().min(1).max(CARD_TEXT_LIMITS.example),
    /** In the course's `answerLanguage`. */
    translation: z.string().min(1).max(CARD_TEXT_LIMITS.example),
  }),
  /**
   * Shown on reveal, most upvoted first; the learner can cycle through the
   * rest. Empty or missing when the card has none yet.
   */
  mnemonics: z.array(mnemonicSchema).optional(),
  /** A picture of the meaning, for words that have a clear one. Absent for the rest. */
  meaningImage: meaningImageSchema.optional(),
  /**
   * Capitals don't matter for this word, even to a learner who spells strictly (#147). Absent means
   * they do, as for German nouns and names.
   */
  ignoreCase: z.boolean().optional(),
})

export type Card = z.infer<typeof cardSchema>
