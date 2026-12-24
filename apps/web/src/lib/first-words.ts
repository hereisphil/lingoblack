import { createProgress } from "@workspace/core/srs/progress"
import type { SampleWord } from "@workspace/schemas/api/catalog"
import type { StudyCardData } from "@workspace/schemas/api/study"

declare global {
  interface Window {
    /** Browser tests turn the first words on for one page. Read only in a build that keeps previews. */
    __FIRST_WORDS__?: boolean
  }
}

/**
 * The one switch for the first words (#386), off until sign-up opens. A build turns it on with `VITE_FIRST_WORDS=1`,
 * and a browser test per page: docs/product-ux.md, "The first words, before an account".
 */
export function firstWordsOpen(): boolean {
  if (import.meta.env.FIRST_WORDS === true) return true
  return import.meta.env.PREVIEWS === true && window.__FIRST_WORDS__ === true
}

/**
 * The catalog's sample words as a learn session's cards, each new, its progress made here. A word's one story
 * is its only mnemonic. The catalog sends no author or votes with it, so the session shows neither.
 */
export function firstWordsCards(
  words: readonly SampleWord[],
  now: Date
): StudyCardData[] {
  return words.map(({ mnemonic, ...word }) => ({
    ...word,
    progress: createProgress(word.cardId, now),
    ...(mnemonic === null
      ? {}
      : {
          mnemonics: [
            { ...mnemonic, mnemonicId: word.cardId, author: null, upvotes: 0 },
          ],
        }),
  }))
}
