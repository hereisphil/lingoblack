import type {
  Mnemonic,
  MnemonicStoryPart,
} from "@workspace/schemas/content/mnemonic"

/**
 * The homepage demo's one word (#292), kept here so the homepage needs no API call and a course edit can't break
 * it. The story and picture are the session preview's gato (`study-previews.ts`), the word with its article (#311).
 */
export const demoWord = {
  term: "el gato",
  learningLanguage: "es",
  meaning: "cat",
  answerLanguage: "en",
  /** The course's grammar line, as the study card shows it. */
  grammar: "Noun · Masculine",
  contentLocale: "en",
  story: [
    { kind: "plain", text: "A cat in a giant sombrero crashes a fancy " },
    { kind: "keyword", text: "gala" },
    { kind: "plain", text: ". Gala‑cat, " },
    { kind: "term", text: "el gato" },
    { kind: "plain", text: "!" },
  ] satisfies readonly MnemonicStoryPart[],
  image: {
    src: "/mnemonics/gato.svg",
    alt: "A ginger cat in a bow tie, wearing a giant sombrero at a gala.",
  } satisfies NonNullable<Mnemonic["image"]>,
} as const
