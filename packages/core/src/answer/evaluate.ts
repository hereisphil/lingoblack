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
  | "article"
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
       * `other-word`: another word right for the prompt (#247), which `matched` is. `infinitive`: "eat" for
       * "to eat" (#312). `article`: the noun without its article, or with another, "fromage" for "le fromage" (#311).
       */
      readonly reason: NearReason
      /** Edits needed once accents are ignored; 0 for `accent` and `other-word`, the noun's own for `article`. */
      readonly typos: number
      /** Where the answer differs from `matched`, to teach the fix (#147). None for `other-word`, `infinitive` and `article`. */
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
    const result = compareWithArticle(answer, typed, actual, policy)
    if (rank(result) < rank(best)) best = result
    if (best.verdict === "exact") break
  }
  if (best.verdict !== "exact" && strictness === "assistive") {
    const plain = withoutOptionalArticle(accepted, typed, actual, policy)
    if (rank(plain) < rank(best)) best = plain
  }
  if (best.verdict !== "exact") {
    // Before a typo: "understand" is two letters from "to understand", and the slip is the missing "to".
    const bare = bareInfinitive(accepted, typed, actual, policy)
    if (rank(bare) <= rank(best)) best = bare
  }
  const slip = best.verdict === "near" ? best.reason : null
  if (best.verdict === "wrong" || slip === "article") {
    // Before an article slip: "la amiga" on el amigo's card is another right word, not a wrong article.
    const other = otherWord(options.otherWords ?? [], typed, policy, {
      anyArticle:
        strictness === "assistive" &&
        (best.verdict !== "near" || best.typos > 0),
    })
    if (other.verdict !== "wrong") return other
  }
  if (best.verdict === "wrong" || strictness === "assistive") return best
  // Strict holds a noun to its article: without the right one it is missed, not misspelled (#311).
  if (slip === "article") return { verdict: "wrong" }
  return slip === "infinitive"
    ? best
    : strictly(best, actual, caseMatters, policy)
}

type Noun = { readonly article: string; readonly noun: string }

/** Splits a normalized answer after the article that opens it: "l eau" is "l" and "eau". `null` when none does. */
function splitArticle(normalized: string, policy: AnswerPolicy): Noun | null {
  for (const word of policy.articles) {
    const article = normalizeAnswer(word, policy)
    if (normalized.startsWith(`${article} `)) {
      return { article, noun: normalized.slice(article.length + 1) }
    }
  }
  return null
}

/**
 * `compare`, for an answer that may open with an article (#311). What each slip counts as, and why "la hermana"
 * for "el hermano" is wrong: "Articles" in packages/core/README.md.
 */
function compareWithArticle(
  answer: string,
  typed: string,
  actual: string,
  policy: AnswerPolicy
): Evaluation {
  const target = normalizeAnswer(answer, policy)
  const expected = splitArticle(target, policy)
  if (expected === null) return compare(answer, typed, actual, policy)

  const given = splitArticle(typed, policy)
  let whole: Evaluation = { verdict: "wrong" }
  // The right article, or none that is a word: "leau" and "ke fromage" are typos, as in any answer.
  if (given === null || given.article === expected.article) {
    whole = compare(answer, typed, actual, policy)
    if (
      whole.verdict === "near" &&
      whole.typos > 0 &&
      !endsWithNoun(typed, expected.noun, policy)
    ) {
      whole = { verdict: "wrong" }
    }
  }
  if (given?.article === expected.article) return whole

  const noun = compare(expected.noun, given?.noun ?? typed, actual, policy)
  if (noun.verdict === "wrong") return whole
  const typos = noun.verdict === "near" ? noun.typos : 0
  const roomForTypo = given === null && typos < typosForgiven(target, policy)
  if (typos > 0 && !roomForTypo) return whole
  const slip: Evaluation = {
    verdict: "near",
    matched: answer,
    reason: "article",
    typos,
    differences: [],
  }
  return rank(slip) < rank(whole) ? slip : whole
}

/** Whether what was typed ends in the noun, with no more typos than the noun alone is forgiven: "el sal" isn't "el sol". */
function endsWithNoun(
  typed: string,
  noun: string,
  policy: AnswerPolicy
): boolean {
  const written = letters(stripAccents(typed))
  const allowed = typosForgiven(noun, policy)
  return plainForms(noun, policy).some((form) => {
    const target = letters(form)
    return written.some(
      (_, start) => damerauLevenshtein(target, written.slice(start)) <= allowed
    )
  })
}

/**
 * An answer typed with an article it doesn't need: "the cheese" for "cheese", which is what "le fromage" says
 * (#311). Never for an infinitive. `wrong` where the language has no such article.
 */
function withoutOptionalArticle(
  accepted: readonly string[],
  typed: string,
  actual: string,
  policy: AnswerPolicy
): Evaluation {
  let best: Evaluation = { verdict: "wrong" }
  if (policy.optionalArticle === null) return best
  const opening = `${normalizeAnswer(policy.optionalArticle, policy)} `
  if (!typed.startsWith(opening)) return best
  const written = strictForm(actual)
  const rest = written.slice(written.indexOf(" ") + 1)
  const skipped = Array.from(written).length - Array.from(rest).length
  for (const answer of accepted) {
    if (opensInfinitive(normalizeAnswer(answer, policy), policy)) continue
    const result = compare(answer, typed.slice(opening.length), rest, policy)
    if (rank(result) < rank(best)) best = result
  }
  return best.verdict === "near"
    ? {
        ...best,
        differences: best.differences.map((difference) => ({
          ...difference,
          typedAt: difference.typedAt + skipped,
        })),
      }
    : best
}

function opensInfinitive(target: string, policy: AnswerPolicy): boolean {
  return (
    policy.infinitiveMarker !== null &&
    target.startsWith(`${normalizeAnswer(policy.infinitiveMarker, policy)} `)
  )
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
  // A missing "to" or a wrong article is no slip of spelling either.
  if (
    evaluation.reason === "other-word" ||
    evaluation.reason === "infinitive" ||
    evaluation.reason === "article"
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

/**
 * No typos forgiven: a slip toward another word is more likely a miss than a match. `anyArticle` takes a
 * noun without its article, or with another: "hora" for "la hora" (#311).
 */
function otherWord(
  words: readonly string[],
  typed: string,
  policy: AnswerPolicy,
  { anyArticle }: { readonly anyArticle: boolean }
): Evaluation {
  const matches = (target: string, written: string): boolean =>
    target !== "" && plainForms(target, policy).includes(stripAccents(written))
  const typedNoun = splitArticle(typed, policy)?.noun ?? typed
  const targets = words.map((word) => normalizeAnswer(word, policy))
  let index = targets.findIndex((target) => matches(target, typed))
  if (index === -1 && anyArticle) {
    index = targets.findIndex((target) => {
      const noun = splitArticle(target, policy)?.noun
      return noun !== undefined && matches(noun, typedNoun)
    })
  }
  const word = words[index]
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
  if (typos > 0 && typos > typosForgiven(target, policy)) {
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

/** Typos forgiven in a normalized answer, by its length in letters as written. */
function typosForgiven(target: string, policy: AnswerPolicy): number {
  return typosAllowed(letters(removeAccents(target)).length, policy)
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
