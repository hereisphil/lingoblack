import { removeAccents, stripAccents } from "./normalize"

/**
 * What kind of slip a spelling difference is (#147). Stable codes, stored in the review log:
 * apps map them to words ("Check the accent").
 */
export const SPELLING_DIFFERENCE_KINDS = [
  "letters",
  "accent",
  "case",
  "punctuation",
  "spacing",
] as const

export type SpellingDifferenceKind = (typeof SPELLING_DIFFERENCE_KINDS)[number]

/**
 * One place a typed answer differs from the accepted one. Positions count characters (code
 * points) in each `strictForm`; `expected` is empty where the learner added something.
 */
export type SpellingDifference = {
  readonly kind: SpellingDifferenceKind
  /** Where it is in the accepted answer, end exclusive. */
  readonly at: number
  /** The accepted answer's characters there; empty when something was added. */
  readonly expected: string
  /** Where it is in what the learner typed, end exclusive. */
  readonly typedAt: number
  /** What the learner typed there; empty when something was left out. */
  readonly typed: string
}

/**
 * An answer as written, without what the learner can't see or choose: Unicode form, spaces at either end, a run
 * of spaces, and which apostrophe the keyboard types: an iPhone's is curly (#311).
 */
export function strictForm(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[’ʼ]/gu, "'")
    .replace(/\s+/gu, " ")
    .trim()
}

const isSpace = (character: string): boolean => /^\s$/u.test(character)
const isPunctuation = (character: string): boolean =>
  /^[\p{P}\p{S}]$/u.test(character)

/** Slips that cost little line up first: a capital before an accent, an accent before a letter. */
const COST = { case: 0.25, accent: 0.5, mark: 0.5, letter: 1 } as const

/** What one character typed in place of another is: empty when nothing that counts differs. */
function substitution(
  expected: string,
  typed: string,
  caseMatters: boolean
): readonly SpellingDifferenceKind[] {
  if (expected === typed) return []
  const lowerExpected = expected.toLowerCase()
  const lowerTyped = typed.toLowerCase()
  const caseOnly = lowerExpected === lowerTyped
  if (caseOnly) return caseMatters ? ["case"] : []
  if (
    removeAccents(lowerExpected) === removeAccents(lowerTyped) &&
    /\p{L}/u.test(expected)
  ) {
    const recased =
      caseMatters && removeAccents(expected) !== removeAccents(typed)
    return recased ? ["accent", "case"] : ["accent"]
  }
  // A hyphen typed as a space, or a comma as a full stop: "arc en ciel" for "arc-en-ciel".
  const mark = (character: string): boolean =>
    isSpace(character) || isPunctuation(character)
  return mark(expected) && mark(typed) ? ["punctuation"] : ["letters"]
}

function substitutionCost(kinds: readonly SpellingDifferenceKind[]): number {
  if (kinds.length === 0) return 0
  if (kinds.includes("letters")) return COST.letter
  if (kinds.includes("accent"))
    return COST.accent + (kinds.includes("case") ? COST.case : 0)
  if (kinds.includes("punctuation")) return COST.mark
  return COST.case
}

function gapKind(character: string): SpellingDifferenceKind {
  if (isSpace(character)) return "spacing"
  if (isPunctuation(character)) return "punctuation"
  return "letters"
}

function gapCost(character: string): number {
  return gapKind(character) === "letters" ? COST.letter : COST.mark
}

/** Two neighbouring letters typed the other way round, ending at `i` and `j`: "gaot" for "gato". */
function swapped(
  expected: readonly string[],
  typed: readonly string[],
  i: number,
  j: number
): boolean {
  return (
    i > 1 &&
    j > 1 &&
    expected[i - 1] !== expected[i - 2] &&
    expected[i - 1] === typed[j - 2] &&
    expected[i - 2] === typed[j - 1]
  )
}

type Edit = {
  readonly kinds: readonly SpellingDifferenceKind[]
  /** Position in the accepted answer before this edit. */
  readonly at: number
  readonly expected: string
  /** Position in the typed answer before this edit. */
  readonly typedAt: number
  readonly typed: string
}

/** The cheapest way to turn the accepted answer into what was typed, one character at a time. */
function align(
  expected: readonly string[],
  typed: readonly string[],
  caseMatters: boolean
): Edit[] {
  const rows = expected.length + 1
  const cols = typed.length + 1
  const cost = new Float64Array(rows * cols)
  for (let i = 1; i < rows; i++) {
    cost[i * cols] =
      (cost[(i - 1) * cols] ?? 0) + gapCost(expected[i - 1] ?? "")
  }
  for (let j = 1; j < cols; j++) {
    cost[j] = (cost[j - 1] ?? 0) + gapCost(typed[j - 1] ?? "")
  }
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const a = expected[i - 1] ?? ""
      const b = typed[j - 1] ?? ""
      cost[i * cols + j] = Math.min(
        (cost[(i - 1) * cols + j - 1] ?? 0) +
          substitutionCost(substitution(a, b, caseMatters)),
        (cost[(i - 1) * cols + j] ?? 0) + gapCost(a),
        (cost[i * cols + j - 1] ?? 0) + gapCost(b),
        swapped(expected, typed, i, j)
          ? (cost[(i - 2) * cols + j - 2] ?? 0) + COST.letter
          : Number.POSITIVE_INFINITY
      )
    }
  }

  const edits: Edit[] = []
  let i = expected.length
  let j = typed.length
  const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9
  while (i > 0 || j > 0) {
    const here = cost[i * cols + j] ?? 0
    const a = expected[i - 1] ?? ""
    const b = typed[j - 1] ?? ""
    if (
      swapped(expected, typed, i, j) &&
      near(here, (cost[(i - 2) * cols + j - 2] ?? 0) + COST.letter)
    ) {
      const pair = expected.slice(i - 2, i).join("")
      edits.push({
        kinds: ["letters"],
        at: i - 2,
        expected: pair,
        typedAt: j - 2,
        typed: typed.slice(j - 2, j).join(""),
      })
      i -= 2
      j -= 2
      continue
    }
    // Walking back, an addition is taken first on a tie: "manzanna" adds its n after the n.
    if (j > 0 && near(here, (cost[i * cols + j - 1] ?? 0) + gapCost(b))) {
      edits.push({
        kinds: [gapKind(b)],
        at: i,
        expected: "",
        typedAt: j - 1,
        typed: b,
      })
      j--
      continue
    }
    if (i > 0 && j > 0) {
      const kinds = substitution(a, b, caseMatters)
      if (
        near(
          here,
          (cost[(i - 1) * cols + j - 1] ?? 0) + substitutionCost(kinds)
        )
      ) {
        edits.push({ kinds, at: i - 1, expected: a, typedAt: j - 1, typed: b })
        i--
        j--
        continue
      }
    }
    edits.push({
      kinds: [gapKind(a)],
      at: i - 1,
      expected: a,
      typedAt: j,
      typed: "",
    })
    i--
  }
  return edits.reverse()
}

/** Folds what a keyboard without œ or ß types into an accent slip: "strasse" for "Straße". */
function spelledOut(expected: string, typed: string): boolean {
  return (
    stripAccents(expected.toLowerCase()) === stripAccents(typed.toLowerCase())
  )
}

/**
 * Where and how `typed` differs from the accepted answer, both compared in `strictForm`,
 * in the answer's order. Neighbouring slips of one kind join into one. Empty when they match.
 */
export function spellingDifferences(
  expected: string,
  typed: string,
  { caseMatters = true }: { readonly caseMatters?: boolean } = {}
): readonly SpellingDifference[] {
  const edits = align(
    Array.from(strictForm(expected)),
    Array.from(strictForm(typed)),
    caseMatters
  )
  const differences: SpellingDifference[] = []
  for (const kind of SPELLING_DIFFERENCE_KINDS) {
    let open: Omit<SpellingDifference, "kind"> | null = null
    const close = (): void => {
      if (open !== null) {
        const merged = open
        differences.push(
          kind === "letters" && spelledOut(merged.expected, merged.typed)
            ? { kind: "accent", ...merged }
            : { kind, ...merged }
        )
        open = null
      }
    }
    for (const edit of edits) {
      if (!edit.kinds.includes(kind)) {
        close()
        continue
      }
      open =
        open === null
          ? {
              at: edit.at,
              expected: edit.expected,
              typedAt: edit.typedAt,
              typed: edit.typed,
            }
          : {
              at: open.at,
              expected: open.expected + edit.expected,
              typedAt: open.typedAt,
              typed: open.typed + edit.typed,
            }
    }
    close()
  }
  return differences.sort(
    (x, y) =>
      x.at - y.at ||
      SPELLING_DIFFERENCE_KINDS.indexOf(x.kind) -
        SPELLING_DIFFERENCE_KINDS.indexOf(y.kind)
  )
}

/** A stretch of an answer, and the slips the learner made in it, if any. */
export type MarkedText = {
  readonly text: string
  readonly kinds: readonly SpellingDifferenceKind[]
}

/** Whether the learner added something the accepted answer doesn't have. */
export function isAddition(difference: SpellingDifference): boolean {
  return difference.expected === ""
}

/**
 * The accepted answer in stretches, each with the kinds of slip in it, so an app can highlight
 * the missing accent or comma. Something added isn't in it: `markAdditions` marks that.
 */
export function markDifferences(
  expected: string,
  differences: readonly SpellingDifference[]
): readonly MarkedText[] {
  return mark(
    expected,
    differences.map(({ kind, at, expected: text }) => ({ kind, at, text }))
  )
}

/** The typed answer in stretches, with only what the learner added marked: the full stop in "gare.". */
export function markAdditions(
  typed: string,
  differences: readonly SpellingDifference[]
): readonly MarkedText[] {
  return mark(
    typed,
    differences
      .filter(isAddition)
      .map(({ kind, typedAt, typed: text }) => ({ kind, at: typedAt, text }))
  )
}

function mark(
  answer: string,
  slips: readonly {
    readonly kind: SpellingDifferenceKind
    readonly at: number
    readonly text: string
  }[]
): readonly MarkedText[] {
  const characters = Array.from(strictForm(answer))
  const kindsAt = characters.map(() => new Set<SpellingDifferenceKind>())
  for (const { kind, at, text } of slips) {
    const end = at + Array.from(text).length
    for (let k = at; k < end; k++) kindsAt[k]?.add(kind)
  }
  const marked: { text: string; kinds: SpellingDifferenceKind[] }[] = []
  characters.forEach((character, k) => {
    const kinds = SPELLING_DIFFERENCE_KINDS.filter((kind) =>
      kindsAt[k]?.has(kind)
    )
    const last = marked.at(-1)
    if (last !== undefined && last.kinds.join() === kinds.join()) {
      last.text += character
    } else {
      marked.push({ text: character, kinds })
    }
  })
  return marked
}
