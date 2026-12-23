import { damerauLevenshtein } from "./edit-distance"
import {
  letters,
  normalizeAnswer,
  plainForms,
  removeAccents,
  stripAccents,
} from "./normalize"
import { answerPolicy, typosAllowed, type AnswerPolicy } from "./policy"
import {
  SPELLING_DIFFERENCE_KINDS,
  spellingDifferences,
  strictForm,
  type SpellingDifference,
  type SpellingDifferenceKind,
} from "./spelling"

/**
 * Why a `near` answer isn't exact. `case`, `punctuation` and `spacing` come only from strict
 * spelling (#147), for an answer the forgiving check calls exact.
 */
export type NearReason =
  | "accent"
  | "typo"
  | "other-word"
  | "infinitive"
  | "case"
  | "punctuation"
  | "spacing"

/**
 * How a typed answer compares with the expected one; `matched` is the closest
 * accepted answer as written. Verdicts: Evaluator in packages/core/README.md.
 */
export type Evaluation =
  | { readonly verdict: "exact"; readonly matched: string }
  | {
      readonly verdict: "near"
      readonly matched: string
      /**
       * `other-word`: another word right for the prompt, not this card's (#247). `matched` is that word.
       * `infinitive`: the verb without the word that opens its infinitive, "eat" for "to eat" (#312).
       */
      readonly reason: NearReason
      /** Edits needed once accents are ignored; 0 for `accent` and `other-word`. */
      readonly typos: number
      /** Where the answer differs from `matched`, to teach the fix (#147). None for `other-word`. */
      readonly differences: readonly SpellingDifference[]
    }
  | { readonly verdict: "wrong" }

/**
 * `assistive` (the default) forgives case, spacing and punctuation. `strict` holds the answer to
 * how it is written, with only what nobody can see removed (`strictForm`, #147).
 */
export type Strictness = "assistive" | "strict"

export type EvaluateOptions = {
  /**
   * Words that are right for the prompt but not the one the card teaches, like estar for "to be"
   * on ser's card. Typed with at most wrong accents, and no accepted answer close, they are `near`.
   */
  readonly otherWords?: readonly string[]
  readonly strictness?: Strictness
  /** Strict only: whether capitals count. True unless the card's author said not (`ignoreCase`). */
  readonly caseMatters?: boolean
  /** BCP 47 tag of the answer's language, as `exerciseLanguage` gives it. Picks the `answerPolicy` (#135). */
  readonly language?: string
  /** Overrides the language's policy. */
  readonly policy?: AnswerPolicy
}

/**
 * Compare what the learner typed with a card's accepted answer or answers.
 * Pure; the language only picks the policy (#135).
 */
export function evaluateAnswer(
  expected: string | readonly string[],
  actual: string,
  options: EvaluateOptions = {}
): Evaluation {
  const accepted = typeof expected === "string" ? [expected] : expected
  if (accepted.length === 0) {
    throw new RangeError("evaluateAnswer needs at least one expected answer")
  }

  const policy = options.policy ?? answerPolicy(options.language)
  const typed = normalizeAnswer(actual, policy)
  if (typed === "") return { verdict: "wrong" }

  const { strictness = "assistive", caseMatters = true } = options
  if (strictness === "strict") {
    const asTyped = strictForm(actual)
    const written = accepted.find((answer) =>
      caseMatters
        ? strictForm(answer) === asTyped
        : strictForm(answer).toLowerCase() === asTyped.toLowerCase()
    )
    if (written !== undefined) return { verdict: "exact", matched: written }
  }

  let best: Evaluation = { verdict: "wrong" }
  for (const answer of accepted) {
    const result = compare(answer, typed, actual, policy)
    if (rank(result) < rank(best)) best = result
    if (best.verdict === "exact") break
  }
  if (best.verdict !== "exact") {
    // Before a typo: "understand" is two letters from "to understand", and the slip is the missing "to".
    const bare = bareInfinitive(accepted, typed, actual, policy)
    if (rank(bare) <= rank(best)) best = bare
  }
  if (best.verdict === "wrong") {
    return otherWord(options.otherWords ?? [], typed, policy)
  }
  return strictness === "strict" && !isBareInfinitive(best)
    ? strictly(best, actual, caseMatters, policy)
    : best
}

function isBareInfinitive(evaluation: Evaluation): boolean {
  return evaluation.verdict === "near" && evaluation.reason === "infinitive"
}

/**
 * The verb typed without the word that opens its infinitive: "eat" for "to eat" (#312). As forgiving
 * of accents and typos as the answer itself is. `wrong` where the language has no such word.
 */
function bareInfinitive(
  accepted: readonly string[],
  typed: string,
  actual: string,
  policy: AnswerPolicy
): Evaluation {
  if (policy.infinitiveMarker === null) return { verdict: "wrong" }
  const opening = `${normalizeAnswer(policy.infinitiveMarker, policy)} `
  let best: Evaluation = { verdict: "wrong" }
  for (const answer of accepted) {
    const target = normalizeAnswer(answer, policy)
    if (!target.startsWith(opening)) continue
    const verb = compare(target.slice(opening.length), typed, actual, policy)
    if (verb.verdict === "wrong") continue
    const result: Evaluation = {
      verdict: "near",
      matched: answer,
      reason: "infinitive",
      typos: verb.verdict === "near" ? verb.typos : 0,
      differences: [],
    }
    if (rank(result) < rank(best)) best = result
  }
  return best
}

/** What the forgiving check let pass, held to how it is written: "Canción" typed "cancion". */
function strictly(
  evaluation: Exclude<Evaluation, { verdict: "wrong" }>,
  actual: string,
  caseMatters: boolean,
  policy: AnswerPolicy
): Evaluation {
  // Where the language leaves accents out of everyday writing (Arabic's vowel points), so does strict.
  const differences = spellingDifferences(evaluation.matched, actual, {
    caseMatters,
  }).filter(
    (difference) => policy.accentMiss !== "ignored" || !onlyMarks(difference)
  )
  if (evaluation.verdict === "near") {
    return { ...evaluation, differences }
  }
  if (differences.length === 0) {
    return evaluation
  }
  // Exact once case, spacing and punctuation are ignored, so one of those is what differs.
  const reason =
    STRICT_REASONS.find((kind) =>
      differences.some((difference) => difference.kind === kind)
    ) ?? "punctuation"
  return {
    verdict: "near",
    matched: evaluation.matched,
    reason,
    typos: 0,
    differences,
  }
}

/** An accent, or a slip of marks alone: Arabic's vowel points stand apart from their letters. */
function onlyMarks(difference: SpellingDifference): boolean {
  return (
    difference.kind === "accent" ||
    /^\p{M}+$/u.test(difference.expected + difference.typed)
  )
}

const STRICT_REASONS = [
  "case",
  "punctuation",
  "spacing",
] as const satisfies readonly NearReason[]

/**
 * The verdict recall is graded by. Strict spelling never makes a recalled word harder to
 * schedule: "canción" for "Canción" is exact here, and the slip goes to the spelling track (#147).
 */
export function recallVerdict(evaluation: Evaluation): Evaluation["verdict"] {
  return evaluation.verdict === "near" &&
    (STRICT_REASONS as readonly NearReason[]).includes(evaluation.reason)
    ? "exact"
    : evaluation.verdict
}

/**
 * What a typed answer says about spelling, for the review log and the spelling track (#147).
 * `strict`: case, punctuation and spacing were checked too. `errors`: each kind of slip once.
 */
export type SpellingCheck = {
  readonly strict: boolean
  readonly errors: readonly SpellingDifferenceKind[]
}

/**
 * Only for a word the learner recalled: a wrong answer says nothing about spelling, and
 * another right word says nothing about this one's. `null` when nothing was typed.
 */
export function spellingCheck(
  evaluation: Evaluation | null,
  strictness: Strictness
): SpellingCheck | null {
  if (evaluation === null || evaluation.verdict === "wrong") return null
  if (evaluation.verdict === "exact") {
    return { strict: strictness === "strict", errors: [] }
  }
  // A missing "to" is no slip of spelling either.
  if (
    evaluation.reason === "other-word" ||
    evaluation.reason === "infinitive"
  ) {
    return null
  }
  return {
    strict: strictness === "strict",
    errors: SPELLING_DIFFERENCE_KINDS.filter((kind) =>
      evaluation.differences.some((difference) => difference.kind === kind)
    ),
  }
}

/** No typos forgiven: a slip toward another word is more likely a miss than a match. */
function otherWord(
  words: readonly string[],
  typed: string,
  policy: AnswerPolicy
): Evaluation {
  const plainTyped = stripAccents(typed)
  const word = words.find((candidate) => {
    const target = normalizeAnswer(candidate, policy)
    return target !== "" && plainForms(target, policy).includes(plainTyped)
  })
  return word === undefined
    ? { verdict: "wrong" }
    : {
        verdict: "near",
        matched: word,
        reason: "other-word",
        typos: 0,
        differences: [],
      }
}

/** `typed` is normalized; `actual` is as typed, for where the slips are. */
function compare(
  answer: string,
  typed: string,
  actual: string,
  policy: AnswerPolicy
): Evaluation {
  const target = normalizeAnswer(answer, policy)
  if (target === "") return { verdict: "wrong" }
  if (target === typed) return { verdict: "exact", matched: answer }

  const typos =
    policy.accentMiss !== "typo"
      ? typosBesideAccents(target, typed, policy)
      : damerauLevenshtein(letters(target), letters(typed))
  const reason = typos === 0 ? "accent" : "typo"
  if (
    typos > 0 &&
    typos > typosAllowed(letters(removeAccents(target)).length, policy)
  ) {
    return { verdict: "wrong" }
  }
  return {
    verdict: "near",
    matched: answer,
    reason,
    typos,
    // Forgiving: only the slips it counts, so a capital it ignores is never marked.
    differences: spellingDifferences(answer, actual, {
      caseMatters: false,
    }).filter(
      (difference) =>
        difference.kind === "accent" || difference.kind === "letters"
    ),
  }
}

/** Edits left once accents are ignored, against the closest way to type the answer without them. */
function typosBesideAccents(
  target: string,
  typed: string,
  policy: AnswerPolicy
): number {
  const plainTyped = letters(stripAccents(typed))
  return Math.min(
    ...plainForms(target, policy).map((form) =>
      damerauLevenshtein(letters(form), plainTyped)
    )
  )
}

function rank(evaluation: Evaluation): number {
  switch (evaluation.verdict) {
    case "exact":
      return 0
    case "near":
      return 1 + evaluation.typos
    case "wrong":
      return Number.POSITIVE_INFINITY
  }
}
