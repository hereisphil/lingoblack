import type {
  CatalogCourseDetail,
  SampleMnemonic,
} from "@workspace/schemas/api/catalog"
import type { OverviewOutcome, OverviewViewer } from "./OverviewActions"

/** A seeded overview state for `?preview=` in development builds. */
export type OverviewPreview = {
  course: CatalogCourseDetail
  /** Who is looking: previews pick it, so either set of buttons can be seen signed in or out. */
  viewer: OverviewViewer
  /** What the last button did, to show its message. */
  outcome?: OverviewOutcome
  loadFailed?: true
  notFound?: true
  loading?: true
}

const gatoStory: SampleMnemonic = {
  contentLocale: "en",
  story: [
    { kind: "plain", text: "A cat in a giant sombrero crashes a fancy " },
    { kind: "keyword", text: "gala" },
    // U+2011, a non-breaking hyphen, keeps "Gala‑cat" on one line.
    { kind: "plain", text: ". Gala\u2011cat, " },
    { kind: "term", text: "gato" },
    { kind: "plain", text: "!" },
  ],
}

const spanish: CatalogCourseDetail = {
  courseId: "spanish-core-1000",
  title: "Spanish Core 1000",
  learningLanguage: "es",
  answerLanguage: "en",
  description:
    "Everyday Spanish words you will hear first, each with a story to help it stick.",
  wordCount: 1000,
  added: false,
  follows: null,
  publishedAt: "2026-11-17T12:26:40.000Z",
  source: "Written for LingoBlack",
  license: "All rights reserved",
  attribution: null,
  sampleWords: [
    {
      cardId: "es-gato",
      term: "gato",
      partOfSpeech: "noun",
      gender: "masculine",
      answers: ["cat"],
      phonetic: "/ˈɡato/",
      example: {
        text: "El gato duerme en el sofá.",
        translation: "The cat sleeps on the sofa.",
      },
      mnemonic: gatoStory,
    },
    {
      cardId: "es-casa",
      term: "casa",
      partOfSpeech: "noun",
      gender: "feminine",
      answers: ["house", "home"],
      phonetic: "/ˈkasa/",
      example: {
        text: "Mi casa está cerca.",
        translation: "My house is nearby.",
      },
      mnemonic: {
        contentLocale: "en",
        story: [
          { kind: "plain", text: "A " },
          { kind: "keyword", text: "castle" },
          { kind: "plain", text: " made of cardboard is still your " },
          { kind: "term", text: "casa" },
          { kind: "plain", text: "." },
        ],
      },
    },
    {
      cardId: "es-comer",
      term: "comer",
      partOfSpeech: "verb",
      answers: ["to eat"],
      phonetic: "/koˈmeɾ/",
      example: {
        text: "Quiero comer algo.",
        translation: "I want to eat something.",
      },
      mnemonic: null,
    },
    {
      cardId: "es-rapido",
      term: "rápido",
      partOfSpeech: "adjective",
      answers: ["fast", "quick"],
      phonetic: "/ˈrapiðo/",
      example: {
        text: "El tren es muy rápido.",
        translation: "The train is very fast.",
      },
      mnemonic: null,
    },
    {
      cardId: "es-que-tal",
      term: "¿qué tal?",
      partOfSpeech: "phrase",
      answers: ["how are you?", "how's it going?"],
      phonetic: "/ke ˈtal/",
      example: {
        text: "Hola, ¿qué tal?",
        translation: "Hi, how are you?",
      },
      mnemonic: null,
    },
  ],
  firstStory: { cardId: "es-gato", ...gatoStory },
}

const added = { ...spanish, added: true }

export const overviewPreviewNames = [
  "visitor",
  "learner",
  "added",
  "added-all-done",
  "just-added",
  "just-removed",
  "save-failed",
  "long-text",
  "not-found",
  "loading",
  "load-error",
] as const

export type OverviewPreviewName = (typeof overviewPreviewNames)[number]

const learner = { signedIn: true, next: null } as const

function buildPreviews(): Record<OverviewPreviewName, OverviewPreview> {
  return {
    visitor: { course: spanish, viewer: { signedIn: false } },
    learner: { course: spanish, viewer: learner },
    added: {
      course: added,
      viewer: { signedIn: true, next: { mode: "review", count: 16 } },
    },
    "added-all-done": { course: added, viewer: learner },
    "just-added": {
      course: added,
      viewer: { signedIn: true, next: { mode: "learn", count: 10 } },
      outcome: "added",
    },
    "just-removed": {
      course: spanish,
      viewer: learner,
      outcome: "removed",
    },
    "save-failed": { course: spanish, viewer: learner, outcome: "failed" },
    "long-text": {
      course: {
        ...spanish,
        courseId: "german-a1",
        title:
          "German A1 Foundations for Travelers, Students and Anyone Moving to Berlin",
        learningLanguage: "de",
        description:
          "Greetings, numbers, food and directions. Short words first, then the long compound ones Germans love, such as Donaudampfschifffahrtsgesellschaft.",
        wordCount: 12_480,
        source: "Words from the Tatoeba Project, tatoeba.org",
        license: "CC BY 2.0 FR",
        attribution:
          "Example sentences from the Tatoeba Project (tatoeba.org), used under CC BY 2.0 FR.",
        sampleWords: [
          {
            cardId: "de-1",
            term: "Donaudampfschifffahrtsgesellschaft",
            partOfSpeech: "noun",
            gender: "feminine",
            answers: ["Danube steamship company"],
            phonetic: "/ˈdoːnaʊ̯ˌdampfʃɪfˌfaːɐ̯t͡sɡəˌzɛlʃaft/",
            example: {
              text: "Die Donaudampfschifffahrtsgesellschaft war in Wien.",
              translation: "The Danube steamship company was in Vienna.",
            },
            mnemonic: null,
          },
          {
            cardId: "de-2",
            term: "Entschuldigung",
            partOfSpeech: "phrase",
            answers: ["excuse me", "sorry"],
            phonetic: "/ɛntˈʃʊldɪɡʊŋ/",
            example: {
              text: "Entschuldigung, wo ist der Bahnhof?",
              translation: "Excuse me, where is the station?",
            },
            mnemonic: null,
          },
        ],
        firstStory: {
          cardId: "de-1",
          contentLocale: "en",
          story: [
            {
              kind: "plain",
              text: "A steamship sails down the Danube while a brass band plays on the deck, and the captain shouts the company's whole name: ",
            },
            { kind: "term", text: "Donaudampfschifffahrtsgesellschaft" },
            { kind: "plain", text: "!" },
          ],
        },
      },
      viewer: { signedIn: false },
    },
    "not-found": { course: spanish, viewer: learner, notFound: true },
    loading: { course: spanish, viewer: learner, loading: true },
    "load-error": { course: spanish, viewer: learner, loadFailed: true },
  }
}

export const overviewPreviews = /* @__PURE__ */ buildPreviews()
