import { describe, expect, it } from "vitest"
import {
  startLearnSession,
  sessionReducer,
} from "@workspace/core/study/session-reducer"
import type { SampleWord } from "@workspace/schemas/api/catalog"
import { studyCardSchema } from "@workspace/schemas/api/study"
import { withExercises } from "@/routes/_session/-components/study-cards"
import { firstWordsCards } from "./first-words"

const now = new Date("2026-12-24T12:00:00.000Z")

const gato: SampleWord = {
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
  sameMeaning: ["gata"],
  mnemonic: {
    contentLocale: "en",
    story: [
      { kind: "plain", text: "Gala cat, " },
      { kind: "term", text: "gato" },
    ],
  },
}
const comer: SampleWord = {
  cardId: "es-comer",
  term: "comer",
  partOfSpeech: "verb",
  answers: ["to eat"],
  phonetic: "/koˈmeɾ/",
  example: { text: "Quiero comer algo.", translation: "I want to eat." },
  mnemonic: null,
}

describe("the switch (#386)", () => {
  it("is off unless the build asks for it", () => {
    // The flags here are the dev server's (`vitest.config.ts`). Vitest hands a flag over as text.
    expect(String(import.meta.env.FIRST_WORDS)).toBe("false")
  })
})

describe("firstWordsCards", () => {
  const cards = firstWordsCards([gato, comer], now)

  it("makes each sample word a study card the API could have sent, new to the visitor", () => {
    for (const card of cards) {
      expect(studyCardSchema.parse(card)).toEqual(card)
      expect(card.progress.state).toBe("new")
    }
    expect(cards.map((card) => card.term)).toEqual(["gato", "comer"])
    expect(cards[0]?.sameMeaning).toEqual(["gata"])
  })

  it("gives a word its one story, with no author and no votes to show", () => {
    expect(cards[0]?.mnemonics).toEqual([
      { ...gato.mnemonic, mnemonicId: "es-gato", author: null, upvotes: 0 },
    ])
    // A word with no story yet has no mnemonic at all, so the session shows its placeholder.
    expect(cards[1]).not.toHaveProperty("mnemonics")
  })

  it("starts the learn session a learner gets: every word met, then practiced", () => {
    const picked = withExercises(cards, { random: () => 0, audio: false })
    let state = startLearnSession(picked, { random: () => 0 })
    expect(state.status).toBe("meet")
    state = sessionReducer(state, { type: "NEXT" })
    state = sessionReducer(state, { type: "NEXT" })
    expect(state.status).toBe("prompt")
  })
})
