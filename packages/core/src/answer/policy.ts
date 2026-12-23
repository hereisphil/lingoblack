/**
 * How lenient the Evaluator is, per language (#135): plain data, so every app reads the same rules and a
 * strict mode (#147) can swap one knob. Each knob: "Answer policy" in packages/core/README.md.
 */
export type AnswerPolicy = {
  /** Typos forgiven by the answer's length in `letters`. Each step applies from its length up; below the first, none. */
  readonly typos: readonly TypoStep[]
  /** An answer right apart from its accents: `near` whatever its length, `ignored` (exact), or a `typo` per accent. */
  readonly accentMiss: "near" | "ignored" | "typo"
  /** Punctuation dropped outright, joining the letters around it. Any other punctuation breaks words. */
  readonly ignoredPunctuation: readonly string[]
  /** `ignored` where words are written without spaces between them, as in Japanese and Chinese. */
  readonly spaces: "words" | "ignored"
  /** Letters writers spell out without the key, beyond œ, æ and ß: ä as "ae" in German. Keys are lowercase. */
  readonly spelledOut: Readonly<Record<string, string>>
  /** The word that opens an infinitive, where the language has one: English's. An answer missing only it is `near` (#312). */
  readonly infinitiveMarker: string | null
}

export type TypoStep = {
  /** Shortest answer, in letters, this step applies to. */
  readonly letters: number
  readonly typos: number
}

/** One typo from 4 letters, two from 8: a slip in a short word is more often another word (sol, sal). */
export const DEFAULT_TYPOS: readonly TypoStep[] = [
  { letters: 4, typos: 1 },
  { letters: 8, typos: 2 },
]

export const DEFAULT_POLICY: AnswerPolicy = {
  typos: DEFAULT_TYPOS,
  accentMiss: "near",
  ignoredPunctuation: [],
  spaces: "words",
  spelledOut: {},
  infinitiveMarker: null,
}

const APOSTROPHES = ["'", "’", "ʼ"]

const GERMAN_SPELLED_OUT = { ä: "ae", ö: "oe", ü: "ue" }
// æ is spelled "ae" in every language, and ø typed as "o" too.
const NORDIC_SPELLED_OUT = { å: "aa", ø: "oe" }

/** What each language changes from `DEFAULT_POLICY`, by primary language subtag. */
const LANGUAGE_RULES: Readonly<Record<string, Partial<AnswerPolicy>>> = {
  // "oclock" and "Im sorry" are the words asked for, without the apostrophe a phone keyboard hides.
  // And manger is "to eat": the bare verb is close, never the whole meaning (#312).
  en: { ignoredPunctuation: APOSTROPHES, infinitiveMarker: "to" },
  de: { spelledOut: GERMAN_SPELLED_OUT },
  da: { spelledOut: NORDIC_SPELLED_OUT },
  nb: { spelledOut: NORDIC_SPELLED_OUT },
  nn: { spelledOut: NORDIC_SPELLED_OUT },
  no: { spelledOut: NORDIC_SPELLED_OUT },
  // Vowel points and the hamza's seat are left out of everyday writing.
  ar: { accentMiss: "ignored" },
  fa: { accentMiss: "ignored" },
  ur: { accentMiss: "ignored" },
  he: { accentMiss: "ignored" },
  yi: { accentMiss: "ignored" },
  ja: { spaces: "ignored" },
  // A wrong character is a different word, however long the answer.
  zh: { spaces: "ignored", typos: [] },
}

/** The policy for answers in `language`, a BCP 47 tag ("es", "pt-BR"); `DEFAULT_POLICY` if it has no rules, or none. */
export function answerPolicy(language?: string): AnswerPolicy {
  const primary = language?.split(/[-_]/u)[0]?.toLowerCase() ?? ""
  return { ...DEFAULT_POLICY, ...LANGUAGE_RULES[primary] }
}

/** Typos forgiven in an answer `letters` long. */
export function typosAllowed(letters: number, policy: AnswerPolicy): number {
  let allowed = 0
  for (const step of policy.typos) {
    if (letters >= step.letters) allowed = Math.max(allowed, step.typos)
  }
  return allowed
}
