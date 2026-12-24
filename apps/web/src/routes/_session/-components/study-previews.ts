import { seededRandom } from "@workspace/core/random/seeded-random"
import { createProgress } from "@workspace/core/srs/progress"
import type { Exercise } from "@workspace/core/study/exercise"
import {
  sessionReducer,
  startLearnSession,
  startSession,
  type SessionEvent,
} from "@workspace/core/study/session-reducer"
import {
  loadedInputs,
  type LoadedSession,
  type SessionGrading,
  type SessionInputs,
  type SessionView,
} from "./session-inputs"
import {
  withExercises,
  withOptions,
  type Mnemonic,
  type ProgressCard,
  type SessionStudyCard,
  type StudyCard,
} from "./study-cards"
import { hasVoiceFor } from "./voices"

/**
 * A seeded `?preview=` session for dev builds. Events replay through the real reducer and Evaluator,
 * so a preview only shows states the app can reach.
 */
type StudyPreview = {
  group: StudyPreviewGroup
  /** One line on what to check, shown as the switcher link's tooltip. */
  description: string
  /**
   * The session's cards, given every seeded card in the open course. Leave it
   * out to use the real queue for the course and mode.
   */
  cards?: (seeded: readonly StudyCard[]) => readonly PreviewCard[]
  /** Set with `cards` that bring their own content, so `lang` stays right on any course. */
  languages?: { learning: string; answer: string }
  /** Meets the cards before testing them, as a learn session does (#241). Practice keeps their order. */
  // Without it, a preview's own cards are tested straight away.
  learn?: true
  /** How the cards are tested, in turn. Without it, as a real session picks (#245). */
  exercises?: readonly Exercise[]
  /** Replayed in order after the session starts. */
  events?: (cards: readonly StudyCard[]) => readonly SessionEvent[]
  /** Header-only overrides, for queues longer than the seeded cards. */
  view?: (derived: SessionView) => SessionView
  /** Never-studied words the session leaves out, in place of the API's. Above 0, a learn summary offers more (#258). */
  newLeft?: number
  /** Shows the notice for answers that didn't save, as after a dropped connection or a server error. */
  saveFailed?: true
  /**
   * Ends the session at the API's daily review limit (#231): `closed` with the
   * last answer still waiting, `open` once the limit resets with the page open.
   */
  limitReached?: "closed" | "open"
  /** Shows the page for a session that couldn't load, instead of the session. */
  loadFailed?: true
  /** Shows focus mode's header (#290) without going full screen, which only a click or key press can start. */
  focus?: true
  /** Grades as if the learner had chosen this (#133), over their own settings. */
  grading?: Partial<SessionGrading>
  /** A Speed Review (#134): each card has a countdown, as with `speed=true` in the address. */
  speed?: true
}

/** A fixture card, with the other words of its meaning (#247) and wrong options (#137) the API would send. */
type PreviewCard = StudyCard & Pick<ProgressCard, "sameMeaning" | "distractors">

export const studyPreviewGroups = {
  progress: "Progress",
  meet: "Meet",
  card: "Card",
  answer: "Answer",
  grading: "Grading",
  exercise: "Exercise",
  spelling: "Strict spelling",
  mnemonic: "Mnemonic",
  focus: "Focus mode",
  pause: "Pause and Speed Review",
  errors: "Errors",
} as const

type StudyPreviewGroup = keyof typeof studyPreviewGroups

// Fixture cards that every course lacks: an accent, a 4+ letter answer for a typo, long text, non-Latin script.
const spanish = { learning: "es", answer: "en" } as const

const cafe: StudyCard = {
  cardId: "preview-cafe",
  term: "café",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["café", "coffee"],
  phonetic: "/kaˈfe/",
  example: {
    text: "¿Quieres un café con leche?",
    translation: "Do you want a coffee with milk?",
  },
}

// A verb (#312): its meaning is an infinitive, "to eat".
const comer: StudyCard = {
  cardId: "preview-comer",
  term: "comer",
  partOfSpeech: "verb",
  answers: ["to eat"],
  phonetic: "/koˈmeɾ/",
  example: {
    text: "Vamos a comer a las dos.",
    translation: "We're going to eat at two.",
  },
}

const casa: StudyCard = {
  cardId: "preview-casa",
  term: "casa",
  partOfSpeech: "noun",
  gender: "feminine",
  answers: ["house", "home"],
  phonetic: "/ˈkasa/",
  example: {
    text: "Mi casa es tu casa.",
    translation: "My house is your house.",
  },
}

const longContent: StudyCard = {
  cardId: "preview-long",
  term: "¿Dónde está el baño más cercano, por favor?",
  partOfSpeech: "phrase",
  answers: [
    "where is the nearest bathroom, please",
    "where is the closest bathroom, please",
  ],
  phonetic: "/ˈdonde esˈta el ˈbaɲo mas θeɾˈkano poɾ faˈβoɾ/",
  example: {
    text: "Disculpe, ¿dónde está el baño más cercano, por favor? Llevamos dos horas en el autobús.",
    translation:
      "Excuse me, where is the nearest bathroom, please? We've been on the bus for two hours.",
  },
}

const kana: StudyCard = {
  cardId: "preview-kana",
  term: "ありがとうございます",
  partOfSpeech: "phrase",
  answers: ["thank you very much", "thank you"],
  phonetic: "arigatō gozaimasu",
  example: {
    text: "てつだってくれて ありがとうございます。",
    translation: "Thank you very much for helping me.",
  },
}

// A copy of the seeded gato card (apps/api/seed/prototype.sql), whose
// mnemonic has a picture, so the preview works on any course.
const gato: StudyCard = {
  cardId: "preview-gato",
  term: "gato",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["cat"],
  phonetic: "/ˈɡato/",
  example: {
    text: "El gato está durmiendo en el sofá.",
    translation: "The cat is sleeping on the sofa.",
  },
  mnemonics: [
    {
      mnemonicId: "mn-es-gato-1",
      contentLocale: "en",
      story: [
        {
          kind: "plain",
          text: "A cat in a giant sombrero crashes a fancy ",
        },
        { kind: "keyword", text: "gala" },
        // U+2011, a non-breaking hyphen, keeps "Gala‑cat" on one line.
        { kind: "plain", text: ". Gala\u2011cat, " },
        { kind: "term", text: "gato" },
        { kind: "plain", text: "!" },
      ],
      author: { displayName: "lucia_m" },
      upvotes: 1240,
      image: {
        src: "/mnemonics/gato.svg",
        alt: "A ginger cat in a bow tie, wearing a giant sombrero at a gala.",
      },
    },
    {
      mnemonicId: "mn-es-gato-2",
      contentLocale: "en",
      story: [
        { kind: "plain", text: "A cat knocks over your " },
        { kind: "keyword", text: "gateau" },
        { kind: "plain", text: " and licks the frosting. Bad " },
        { kind: "term", text: "gato" },
        { kind: "plain", text: "!" },
      ],
      author: { displayName: "kenji.k" },
      upvotes: 312,
    },
    {
      mnemonicId: "mn-es-gato-3",
      contentLocale: "en",
      story: [
        { kind: "plain", text: "The cat is the " },
        { kind: "keyword", text: "gatekeeper" },
        { kind: "plain", text: ": no one gets past the " },
        { kind: "term", text: "gato" },
        { kind: "plain", text: "." },
      ],
      author: { displayName: "sam_studies" },
      upvotes: 1,
    },
  ],
}

// The story every fixture mnemonic tells, so each preview only changes what it tests.
const casaStory: Omit<Mnemonic, "mnemonicId"> = {
  contentLocale: "en",
  story: [
    { kind: "plain", text: "You keep your " },
    { kind: "keyword", text: "cash" },
    { kind: "plain", text: " in your " },
    { kind: "term", text: "casa" },
    { kind: "plain", text: ", the safest place in the house." },
  ],
  author: { displayName: "dan.learns" },
  upvotes: 860,
}

// Cards built from another fixture are functions: a top-level `{ ...casa }`
// keeps `casa` in the production bundle even when nothing uses it (#113).

/** Casa with its picture of a house, as the starter courses give it (#248). */
const pictured = (): StudyCard => ({
  ...casa,
  cardId: "preview-casa-picture",
  meaningImage: { src: "/meaning-pictures/house.svg", alt: "A house" },
})

// A mnemonic whose picture never loads, so the fallback can be checked.
const brokenImage = (): StudyCard => ({
  ...casa,
  cardId: "preview-broken-image",
  mnemonics: [
    {
      ...casaStory,
      mnemonicId: "preview-broken-image-1",
      image: {
        src: "/mnemonics/missing.png",
        alt: "A picture that fails to load.",
      },
    },
  ],
})

const noImage = (): StudyCard => ({
  ...casa,
  cardId: "preview-no-image",
  mnemonics: [{ ...casaStory, mnemonicId: "preview-no-image-1" }],
})

// A story written in another language than the course's answers, with a long author name.
const otherLanguage = (): StudyCard => ({
  ...gato,
  cardId: "preview-other-language",
  mnemonics: [
    {
      mnemonicId: "preview-other-language-1",
      contentLocale: "pt-BR",
      story: [
        { kind: "plain", text: "O " },
        { kind: "term", text: "gato" },
        { kind: "plain", text: " de sombreiro vai à " },
        { kind: "keyword", text: "gala" },
        { kind: "plain", text: " e todo mundo aplaude." },
      ],
      author: { displayName: "maria.eduarda.estuda.idiomas.todos.os.dias" },
      upvotes: 1048576,
      image: {
        src: "/mnemonics/gato.svg",
        alt: "Um gato laranja de gravata-borboleta, com um sombreiro enorme numa gala.",
      },
    },
  ],
})

/** Answers the first `count` cards correctly, moving the session on that many. */
function finish(cards: readonly StudyCard[], count: number): SessionEvent[] {
  return cards.slice(0, count).flatMap((card): SessionEvent[] => [
    { type: "SUBMIT", answer: card.answers[0], elapsedMs: null },
    { type: "RESOLVE", outcome: "got_it", now: new Date() },
  ])
}

// Wrong options for a choice card (#137), as the API sends them.
// Functions: a production build can't drop a card spread into another at module level.
const casaChoice = (): PreviewCard => ({
  ...casa,
  distractors: {
    meanings: ["dog", "water", "book", "coffee", "bread", "cat"],
    terms: ["perro", "agua", "libro", "café", "pan", "gato"],
  },
})

const longChoice = (): PreviewCard => ({
  ...longContent,
  distractors: {
    meanings: [
      "excuse me, how much does the bus ticket to the airport cost",
      "could you please tell me what time the museum closes today",
      "I would like a table for two near the window, please",
    ],
    terms: [
      "Disculpe, ¿cuánto cuesta el billete de autobús al aeropuerto?",
      "¿Podría decirme a qué hora cierra hoy el museo, por favor?",
      "Quisiera una mesa para dos cerca de la ventana, por favor.",
    ],
  },
})

// Production cards (#247): ser shares "to be" with estar, so it gets a hint; fenêtre is French.
const ser: PreviewCard = {
  cardId: "preview-ser",
  term: "ser",
  partOfSpeech: "verb",
  answers: ["to be"],
  phonetic: "/seɾ/",
  example: { text: "Soy de México.", translation: "I'm from Mexico." },
  sameMeaning: ["estar"],
}

const fenetre: PreviewCard = {
  cardId: "preview-fenetre",
  term: "fenêtre",
  partOfSpeech: "noun",
  gender: "feminine",
  answers: ["window"],
  phonetic: "/fə.nɛtʁ/",
  example: { text: "Ouvre la fenêtre.", translation: "Open the window." },
}

const oeuf: PreviewCard = {
  cardId: "preview-oeuf",
  term: "œuf",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["egg"],
  phonetic: "/œf/",
  example: {
    text: "Je voudrais deux œufs.",
    translation: "I'd like two eggs.",
  },
}

// Nouns with their article (#311), as the French Starter course writes them.
const fromage: PreviewCard = {
  cardId: "preview-fromage",
  term: "le fromage",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["cheese"],
  phonetic: "/lə fʁɔ.maʒ/",
  example: { text: "J'aime le fromage.", translation: "I like cheese." },
}

const ami: PreviewCard = {
  cardId: "preview-ami",
  term: "l'ami",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["friend"],
  phonetic: "/la.mi/",
  example: {
    text: "Mon ami habite à Paris.",
    translation: "My friend lives in Paris.",
  },
  sameMeaning: ["l'amie"],
}

const french = { learning: "fr", answer: "en" } as const

const coracao: PreviewCard = {
  cardId: "preview-coracao",
  term: "coração",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["heart"],
  phonetic: "/ko.ɾaˈsɐ̃w̃/",
  example: {
    text: "Meu coração bate rápido.",
    translation: "My heart beats fast.",
  },
}

const strasse: PreviewCard = {
  cardId: "preview-strasse",
  term: "Straße",
  partOfSpeech: "noun",
  gender: "feminine",
  answers: ["street"],
  phonetic: "/ˈʃtʁaːsə/",
  example: { text: "Die Straße ist lang.", translation: "The street is long." },
}

// Strict spelling (#147): a capital, and punctuation that a forgiving check ignores.
const espana: PreviewCard = {
  cardId: "preview-espana",
  term: "España",
  partOfSpeech: "noun",
  answers: ["Spain"],
  phonetic: "/esˈpaɲa/",
  example: { text: "Vivo en España.", translation: "I live in Spain." },
}

const queTal: PreviewCard = {
  cardId: "preview-que-tal",
  term: "¿Qué tal?",
  partOfSpeech: "phrase",
  answers: ["how are you", "how's it going"],
  phonetic: "/ke ˈtal/",
  example: { text: "Hola, ¿qué tal?", translation: "Hi, how are you?" },
}

const strict = { strictness: "strict" } as const

// Alphabets an English keyboard lacks (#147): each gets the full keyboard on screen.
const koshka: PreviewCard = {
  cardId: "preview-koshka",
  term: "кошка",
  partOfSpeech: "noun",
  gender: "feminine",
  answers: ["cat"],
  phonetic: "/ˈkoʂkə/",
  example: { text: "Кошка спит.", translation: "The cat is sleeping." },
}

const yizhak: PreviewCard = {
  cardId: "preview-yizhak",
  term: "їжак",
  partOfSpeech: "noun",
  gender: "masculine",
  answers: ["hedgehog"],
  phonetic: "/jiˈʒɑk/",
  example: { text: "Їжак спить.", translation: "The hedgehog is sleeping." },
}

const goyangi: PreviewCard = {
  cardId: "preview-goyangi",
  term: "고양이",
  partOfSpeech: "noun",
  answers: ["cat"],
  phonetic: "/ko.jaŋ.i/",
  example: { text: "고양이가 자요.", translation: "The cat is sleeping." },
}

const gata: PreviewCard = {
  cardId: "preview-gata",
  term: "γάτα",
  partOfSpeech: "noun",
  gender: "feminine",
  answers: ["cat"],
  phonetic: "/ˈɣata/",
  example: { text: "Η γάτα κοιμάται.", translation: "The cat is sleeping." },
}

function submit(answer: string): SessionEvent[] {
  return [{ type: "SUBMIT", answer, elapsedMs: null }]
}

export const studyPreviews = {
  default: {
    group: "progress",
    description: "The real session for this course and mode",
  },
  midway: {
    group: "progress",
    description: "Half the words answered",
    cards: (cards) => cards,
    events: (cards) => finish(cards, Math.floor(cards.length / 2)),
  },
  "last-card": {
    group: "progress",
    description: "Every card but the last answered",
    cards: (cards) => cards,
    events: (cards) => finish(cards, cards.length - 1),
  },
  complete: {
    group: "progress",
    description: "Every card answered",
    cards: (cards) => cards,
    events: (cards) => finish(cards, cards.length),
  },
  "complete-learn-more": {
    group: "progress",
    description:
      "A learn session that used up today's new words, with more to learn (open with mode=learn)",
    cards: (cards) => cards,
    events: (cards) => finish(cards, cards.length),
    newLeft: 40,
  },
  "complete-mixed": {
    group: "progress",
    description: "Every card answered; the first was missed once",
    cards: (cards) => cards,
    events: (cards) => {
      const [first, ...rest] = cards
      if (first === undefined) return []
      // A miss sends the first card to the back of the queue, so it is answered last.
      return [
        ...submit("banana"),
        { type: "RESOLVE", outcome: "missed", now: new Date() },
        ...finish([...rest, first], cards.length),
      ]
    },
  },
  "complete-known": {
    group: "progress",
    description: 'Every word marked "I already know it"',
    cards: (cards) => cards,
    events: (cards) =>
      cards.map((): SessionEvent => ({
        type: "KNOW",
        elapsedMs: null,
        now: new Date(),
      })),
  },
  "one-card": {
    group: "progress",
    description: "A one-card session",
    cards: (cards) => cards.slice(0, 1),
  },
  empty: {
    group: "progress",
    description: "Nothing to study",
    cards: () => [],
  },
  "long-title": {
    group: "progress",
    description: "A course title too long for the header",
    view: (derived) => ({
      ...derived,
      title:
        "Japanese Hiragana & Katakana: Everyday Words, Place Names, and Restaurant Menus",
    }),
  },
  "large-queue": {
    group: "progress",
    description: "Four-digit counts in the header",
    view: (derived) => ({ ...derived, total: 1250, completed: 312 }),
  },

  // A learn session meets a batch of new words, then practices them (#241).
  meet: {
    group: "meet",
    description:
      'Meeting a new word: meaning, example, mnemonic, Next and "I already know it"',
    cards: () => [gato, cafe, casa],
    languages: spanish,
    learn: true,
  },
  "meet-last": {
    group: "meet",
    description:
      "The last word in a batch, with no mnemonic yet: the placeholders",
    cards: () => [gato, cafe, casa],
    languages: spanish,
    learn: true,
    events: () => [{ type: "NEXT" }, { type: "NEXT" }],
  },
  "practice-first": {
    group: "meet",
    description: "The first practice card of a round, after meeting its words",
    cards: () => [gato, cafe, casa],
    languages: spanish,
    learn: true,
    events: () => [{ type: "NEXT" }, { type: "NEXT" }, { type: "NEXT" }],
  },

  // Prompt content the seeded courses don't cover.
  "long-text": {
    group: "card",
    description: "A long phrase, answer and example",
    cards: () => [longContent],
    languages: spanish,
  },
  "non-latin": {
    group: "card",
    description: "Japanese kana, no grammatical gender",
    cards: () => [kana],
    languages: { learning: "ja", answer: "en" },
  },
  "missed-word": {
    group: "card",
    description: "Missed earlier this session: back to type again",
    cards: () => [casa],
    languages: spanish,
    events: () => [
      ...submit("banana"),
      { type: "RESOLVE", outcome: "missed", now: new Date() },
    ],
  },

  revealed: {
    group: "answer",
    description: "Revealed without typing: no verdict",
    cards: (cards) => cards,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  correct: {
    group: "answer",
    description: "Typed the answer exactly",
    cards: (cards) => cards,
    events: (cards) => submit(cards[0]?.answers[0] ?? ""),
  },
  typo: {
    group: "answer",
    description: "One typo in a 4+ letter answer (hous)",
    cards: () => [casa],
    languages: spanish,
    events: () => submit("hous"),
  },
  // `suggestOutcome` calls "hous" quick under 3.5 s and slow from 7 s.
  "typo-quick": {
    group: "answer",
    description: "A quick typo: the dock suggests it was just a typo",
    cards: () => [casa],
    languages: spanish,
    events: () => [{ type: "SUBMIT", answer: "hous", elapsedMs: 2_000 }],
  },
  "typo-slow": {
    group: "answer",
    description: "A slow typo: the dock suggests it was hard",
    cards: () => [casa],
    languages: spanish,
    events: () => [{ type: "SUBMIT", answer: "hous", elapsedMs: 9_000 }],
  },
  accent: {
    group: "answer",
    description: "Right apart from accents (cafe)",
    cards: () => [cafe],
    languages: spanish,
    events: () => submit("cafe"),
  },
  infinitive: {
    group: "answer",
    description:
      'A verb without "to" (eat for comer): near, with the infinitive',
    cards: () => [comer],
    languages: spanish,
    events: () => submit("eat"),
  },
  wrong: {
    group: "answer",
    description: "A wrong answer",
    cards: (cards) => cards,
    events: () => submit("banana"),
  },
  // Grading modes (#133): the same answers in another mode, and FSRS's own names.
  "simple-revealed": {
    group: "grading",
    description: "Simple grading after a reveal: Missed it or Got it",
    cards: (cards) => cards,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
    grading: { mode: "simple" },
  },
  "simple-correct": {
    group: "grading",
    description: "Simple grading after an exact answer: one button",
    cards: (cards) => cards,
    events: (cards) => submit(cards[0]?.answers[0] ?? ""),
    grading: { mode: "simple" },
  },
  "simple-typo": {
    group: "grading",
    description: "Simple grading after a typo: the learner says which",
    cards: () => [casa],
    languages: spanish,
    events: () => submit("hous"),
    grading: { mode: "simple" },
  },
  "detailed-correct": {
    group: "grading",
    description: "Detailed grading after an exact answer: all four",
    cards: (cards) => cards,
    events: (cards) => submit(cards[0]?.answers[0] ?? ""),
    grading: { mode: "full" },
  },
  "detailed-wrong": {
    group: "grading",
    description: "Detailed grading after a wrong answer: still all four",
    cards: (cards) => cards,
    events: () => submit("banana"),
    grading: { mode: "full" },
  },
  "fsrs-names": {
    group: "grading",
    description: "Detailed grading with FSRS names: Again, Hard, Good, Easy",
    cards: (cards) => cards,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
    grading: { mode: "full", showFsrsNames: true },
  },
  "exam-retention": {
    group: "grading",
    description: "The 95% review goal: due times come sooner",
    cards: (cards) => cards,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
    grading: { desiredRetention: 0.95 },
  },
  "long-revealed": {
    group: "answer",
    description: "Long text after a typed answer",
    cards: () => [longContent],
    languages: spanish,
    events: () => submit("where is the nearest bathroom please"),
  },

  // One per exercise (#245): the front, then the answer side with the dock.
  listening: {
    group: "exercise",
    description: "Listening card: hear the word, think of the meaning, flip",
    cards: () => [casa],
    languages: spanish,
    exercises: ["listening-flip"],
  },
  "listening-flipped": {
    group: "exercise",
    description: "A quick flip: the dock's default is Yes, I knew it",
    cards: () => [casa],
    languages: spanish,
    exercises: ["listening-flip"],
    events: () => [{ type: "FLIP", elapsedMs: 2_000 }],
  },
  // `suggestFlipOutcome` calls a "house" flip slow from 7 s, very slow from 14 s.
  "listening-slow": {
    group: "exercise",
    description: "A slow flip: the dock's default moves to I think so",
    cards: () => [casa],
    languages: spanish,
    exercises: ["listening-flip"],
    events: () => [{ type: "FLIP", elapsedMs: 9_000 }],
  },
  production: {
    group: "exercise",
    description: "Production card: see the meaning, type the word in Spanish",
    cards: () => [casa],
    languages: spanish,
    exercises: ["term-typed"],
  },
  "production-typo": {
    group: "exercise",
    description: "A typo in the Spanish word (csa)",
    cards: () => [casa],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("csa"),
  },
  "production-hint": {
    group: "exercise",
    description: "ser and estar both mean to be: the example is a hint",
    cards: () => [ser],
    languages: spanish,
    exercises: ["term-typed"],
  },
  "production-french": {
    group: "exercise",
    description: "A French word, with the French accent bar",
    cards: () => [fenetre],
    languages: french,
    exercises: ["term-typed"],
  },
  "production-german": {
    group: "exercise",
    description: "A German word, with the German accent bar and ß",
    cards: () => [strasse],
    languages: { learning: "de", answer: "en" },
    exercises: ["term-typed"],
  },
  "production-portuguese": {
    group: "exercise",
    description: "A Brazilian Portuguese word, with the Portuguese accent bar",
    cards: () => [coracao],
    languages: { learning: "pt-BR", answer: "en" },
    exercises: ["term-typed"],
  },
  "production-ligature": {
    group: "exercise",
    description: "œuf, ready to type: oeuf counts like a missing accent",
    cards: () => [oeuf],
    languages: french,
    exercises: ["term-typed"],
  },
  "production-correct": {
    group: "exercise",
    description: "Typed the word: the card shows and plays it",
    cards: () => [casa],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("casa"),
  },
  "production-accent": {
    group: "exercise",
    description: "The word without its accent (cafe)",
    cards: () => [cafe],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("cafe"),
  },
  "production-article": {
    group: "exercise",
    description: "A noun without its article (fromage): near, with the article",
    cards: () => [fromage],
    languages: french,
    exercises: ["term-typed"],
    events: () => submit("fromage"),
  },
  "production-gender": {
    group: "exercise",
    description: "Friend is l'ami or l'amie, so the front shows the gender",
    cards: () => [ami],
    languages: french,
    exercises: ["term-typed"],
  },
  "production-other-word": {
    group: "exercise",
    description: "estar on ser's card: near, never wrong",
    cards: () => [ser],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("estar"),
  },
  "production-russian": {
    group: "exercise",
    description: "A Russian word, typed on the on-screen Russian keyboard",
    cards: () => [koshka],
    languages: { learning: "ru", answer: "en" },
    exercises: ["term-typed"],
  },
  "production-ukrainian": {
    group: "exercise",
    description:
      "A Ukrainian word, with ї, є, і and ґ on the Ukrainian keyboard",
    cards: () => [yizhak],
    languages: { learning: "uk", answer: "en" },
    exercises: ["term-typed"],
  },
  "production-korean": {
    group: "exercise",
    description: "A Korean word: jamo join into syllables as they are typed",
    cards: () => [goyangi],
    languages: { learning: "ko", answer: "en" },
    exercises: ["term-typed"],
  },
  "production-greek": {
    group: "exercise",
    description: "A Greek word, with its accented vowels on their own row",
    cards: () => [gata],
    languages: { learning: "el", answer: "en" },
    exercises: ["term-typed"],
  },
  "strict-correct": {
    group: "spelling",
    description: "Strict spelling: written exactly, so it counts",
    cards: () => [cafe],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("café"),
    grading: strict,
  },
  "strict-accent": {
    group: "spelling",
    description: "Strict spelling: cafe, with the missing accent highlighted",
    cards: () => [cafe],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("cafe"),
    grading: strict,
  },
  "strict-case": {
    group: "spelling",
    description: "Strict spelling: españa needs a capital, still recalled",
    cards: () => [espana],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("españa"),
    grading: strict,
  },
  "strict-punctuation": {
    group: "spelling",
    description: "Strict spelling: que tal, missing ¿ ? and an accent",
    cards: () => [queTal],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("que tal"),
    grading: strict,
  },
  "strict-extra": {
    group: "spelling",
    description: "Strict spelling: Café. with a capital and a full stop added",
    cards: () => [cafe],
    languages: spanish,
    exercises: ["term-typed"],
    events: () => submit("Café."),
    grading: strict,
  },
  "strict-article": {
    group: "spelling",
    description: "Strict spelling: la fromage is a miss, and comes back",
    cards: () => [fromage],
    languages: french,
    exercises: ["term-typed"],
    events: () => submit("la fromage"),
    grading: strict,
  },
  // Multiple choice (#137): pick the meaning, or the word, from four.
  choice: {
    group: "exercise",
    description: "Choice card: see the word, pick its meaning from four",
    cards: () => [casaChoice()],
    languages: spanish,
    exercises: ["meaning-choice"],
  },
  "choice-right": {
    group: "exercise",
    description: "A quick right pick: knew it or guessed, Yes is the default",
    cards: () => [casaChoice()],
    languages: spanish,
    exercises: ["meaning-choice"],
    events: () => [{ type: "CHOOSE", option: "house", elapsedMs: 2_000 }],
  },
  // `suggestChoiceOutcome` calls a pick slow from twice 2 s plus 0.1 s a letter of every option.
  "choice-slow": {
    group: "exercise",
    description: "A slow right pick: the default moves to No, I guessed",
    cards: () => [casaChoice()],
    languages: spanish,
    exercises: ["meaning-choice"],
    events: () => [{ type: "CHOOSE", option: "house", elapsedMs: 15_000 }],
  },
  "choice-wrong": {
    group: "exercise",
    description: "A wrong pick: says what was picked, and the word comes back",
    cards: () => [casaChoice()],
    languages: spanish,
    exercises: ["meaning-choice"],
    events: () => [{ type: "CHOOSE", option: "water", elapsedMs: 3_000 }],
  },
  "choice-term": {
    group: "exercise",
    description: "Choice card the other way: see the meaning, pick the word",
    cards: () => [casaChoice()],
    languages: spanish,
    exercises: ["term-choice"],
  },
  "choice-long": {
    group: "exercise",
    description: "Four long phrases to pick from: each wraps in its button",
    cards: () => [longChoice()],
    languages: spanish,
    exercises: ["meaning-choice"],
  },
  picture: {
    group: "exercise",
    description: "Picture card: see the meaning, think of the word, flip",
    cards: () => [pictured()],
    languages: spanish,
    exercises: ["picture-flip"],
  },
  "picture-flipped": {
    group: "exercise",
    description: "The picture card flipped: the word, its sound and meaning",
    cards: () => [pictured()],
    languages: spanish,
    exercises: ["picture-flip"],
    events: () => [{ type: "FLIP", elapsedMs: 2_000 }],
  },

  "mnemonic-image": {
    group: "mnemonic",
    description: "Three mnemonics to cycle through; the first has a picture",
    cards: () => [gato],
    languages: spanish,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  "mnemonic-no-image": {
    group: "mnemonic",
    description: "One mnemonic, no picture yet: says one is coming, no arrows",
    cards: () => [noImage()],
    languages: spanish,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  "mnemonic-none": {
    group: "mnemonic",
    description: "No mnemonic yet: a placeholder says a story is coming",
    cards: () => [casa],
    languages: spanish,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  "mnemonic-broken-image": {
    group: "mnemonic",
    description: "A picture that fails to load falls back to the term",
    cards: () => [brokenImage()],
    languages: spanish,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  "mnemonic-other-language": {
    group: "mnemonic",
    description: "A story in Brazilian Portuguese with a long author name",
    cards: () => [otherLanguage()],
    languages: spanish,
    events: () => [{ type: "REVEAL", elapsedMs: null }],
  },
  // Focus mode (#290): the header keeps progress, Sound and Leave focus. Its button does nothing here.
  "focus-mode": {
    group: "focus",
    description:
      "Focus mode's header, meeting a word: progress, Sound and Leave focus",
    cards: () => [gato, cafe, casa],
    languages: spanish,
    learn: true,
    focus: true,
  },
  "focus-mode-complete": {
    group: "focus",
    description: "The summary stays in focus mode",
    cards: (cards) => cards,
    events: (cards) => finish(cards, cards.length),
    focus: true,
  },
  // Pause and Speed Review (#134). Paused, the card is blurred under the panel; Resume brings it back.
  paused: {
    group: "pause",
    description: "Paused on a card waiting for its answer: hidden, with Resume",
    cards: (cards) => cards,
    events: () => [{ type: "PAUSE" }],
  },
  "paused-answered": {
    group: "pause",
    description: "Paused on a turned-over card: no dock until it resumes",
    cards: (cards) => cards,
    events: () => [{ type: "REVEAL", elapsedMs: null }, { type: "PAUSE" }],
  },
  "paused-meet": {
    group: "pause",
    description: "Paused while meeting a new word, beside its mnemonic",
    cards: () => [gato, cafe, casa],
    languages: spanish,
    learn: true,
    events: () => [{ type: "PAUSE" }],
  },
  "speed-review": {
    group: "pause",
    description: "Speed Review: a countdown on every card, and time runs out",
    cards: (cards) => cards,
    speed: true,
  },
  "speed-time-up": {
    group: "pause",
    description: "Speed Review: the time ran out, so the card is missed",
    cards: (cards) => cards,
    events: () => [{ type: "TIME_UP", elapsedMs: null }],
    speed: true,
  },
  "speed-paused": {
    group: "pause",
    description: "Speed Review, paused: the countdown waits under the panel",
    cards: (cards) => cards,
    events: () => [{ type: "PAUSE" }],
    speed: true,
  },
  "save-failed": {
    group: "errors",
    description:
      "Half done, and some answers didn't save (offline, or a server error)",
    cards: (cards) => cards,
    events: (cards) => finish(cards, Math.floor(cards.length / 2)),
    saveFailed: true,
  },
  "save-failed-complete": {
    group: "errors",
    description: "The summary, with answers still waiting to save",
    cards: (cards) => cards,
    events: (cards) => finish(cards, cards.length),
    saveFailed: true,
  },
  "limit-reached": {
    group: "errors",
    description:
      "The daily review limit ends the session mid-way: what saved, and when it opens",
    cards: (cards) => cards,
    events: (cards) => finish(cards, Math.floor(cards.length / 2)),
    limitReached: "closed",
  },
  "limit-open": {
    group: "errors",
    description:
      "The daily limit reset with the page open: all saved, keep studying",
    cards: (cards) => cards,
    events: (cards) => finish(cards, Math.floor(cards.length / 2)),
    limitReached: "open",
  },
  "load-error": {
    group: "errors",
    description:
      "The session couldn't load: try again, or back to the dashboard",
    loadFailed: true,
  },
} as const satisfies Record<string, StudyPreview>

export type StudyPreviewName = keyof typeof studyPreviews

export const studyPreviewNames = Object.keys(
  studyPreviews
) as StudyPreviewName[]

// Nine hours after the page loads: the limit's reset, as a learner at it would see it.
export const PREVIEW_LIMIT_OPENS_AT =
  /* @__PURE__ */ Date.now() + 9 * 60 * 60 * 1000

/** Whether the preview shows the page for a session that couldn't load. */
export function previewLoadFails(name: StudyPreviewName): boolean {
  const preview: StudyPreview = studyPreviews[name]
  return preview.loadFailed === true
}

/** Fixture cards are not in the database, so the API never sent them: each starts as a new word. */
function withNewProgress(
  cards: readonly PreviewCard[],
  now: Date
): ProgressCard[] {
  return cards.map((card) => ({
    ...card,
    progress: createProgress(card.cardId, now),
  }))
}

/** Fisher–Yates (core's `shuffled`) keeps the order when every pick is the last item. */
const keepOrder = (): number => 1 - Number.EPSILON

/** A session's inputs with the preview's swapped in. Its reviews are made up, so none is ever sent. */
export function previewInputs(
  name: StudyPreviewName,
  loaded: LoadedSession,
  grading: SessionGrading
): SessionInputs {
  const preview: StudyPreview = studyPreviews[name]
  const real = loadedInputs(loaded, { ...grading, ...preview.grading })
  const learningLanguage = preview.languages?.learning ?? real.learningLanguage
  const answerLanguage = preview.languages?.answer ?? real.answerLanguage
  // Scripted answers are checked with the preview's language rules (#135), as typed ones are.
  const languages = { learning: learningLanguage, answer: answerLanguage }
  return {
    start: () => {
      const own = preview.cards?.(loaded.cards)
      const picked = withExercises(
        own === undefined ? loaded.cards : withNewProgress(own, new Date()),
        // Seeded, so a preview draws the same exercises every time.
        {
          random: seededRandom("preview"),
          audio: hasVoiceFor(learningLanguage),
        }
      )
      const forced = preview.exercises
      // Seeded too, so a choice card's options keep their places.
      const options = seededRandom("preview-options")
      const cards =
        forced === undefined
          ? picked
          : picked.map((card, i) =>
              withOptions(
                {
                  ...card,
                  exercise: forced[i % forced.length] ?? card.exercise,
                },
                options
              )
            )
      // A preview's own cards are met only when it says so, and practiced in their order.
      const learn =
        preview.learn === true || (loaded.mode === "learn" && own === undefined)
      const first = learn
        ? startLearnSession(cards, { random: keepOrder })
        : startSession(cards)
      // Each answer is checked as the session's grading says, strictly or not (#147).
      const { strictness } = real.grading
      return (preview.events?.(cards) ?? [])
        .map((event) =>
          event.type === "SUBMIT" ? { strictness, ...event, languages } : event
        )
        .reduce(sessionReducer<SessionStudyCard>, first)
    },
    learningLanguage,
    answerLanguage,
    newLeft: preview.newLeft ?? real.newLeft,
    reviews:
      preview.saveFailed === true
        ? "failed"
        : preview.limitReached === "closed"
          ? "limit-reached"
          : preview.limitReached === "open"
            ? "limit-open"
            : "kept",
    view: preview.view ?? real.view,
    focus: preview.focus === true ? "shown" : real.focus,
    grading: real.grading,
    speed: preview.speed === true || real.speed,
  }
}
