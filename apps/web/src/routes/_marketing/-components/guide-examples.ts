import type { ArticleExample } from "./ArticlePage"

// Worked examples for the two guides (#212), word for word from apps/api/courses.
// guide-examples.test.ts fails when a course file and this file stop agreeing.

export const spanishExamples = {
  comer: {
    cardId: "es-starter-comer",
    term: "comer",
    phonetic: "/koˈmeɾ/",
    meaning: "to eat",
    story: [
      { kind: "plain", text: "Eat too much and you fall into a food " },
      { kind: "keyword", text: "coma" },
      { kind: "plain", text: ": " },
      { kind: "term", text: "comer" },
      { kind: "plain", text: ", to eat." },
    ],
  },
  manzana: {
    cardId: "es-starter-manzana",
    term: "la manzana",
    phonetic: "/la manˈsa.na/",
    meaning: "apple",
    story: [
      { kind: "plain", text: "A " },
      { kind: "keyword", text: "man" },
      { kind: "plain", text: " in a " },
      { kind: "keyword", text: "sauna" },
      { kind: "plain", text: " munches an apple: " },
      { kind: "term", text: "la manzana" },
      { kind: "plain", text: ", apple." },
    ],
  },
  pescado: {
    cardId: "es-starter-pescado",
    term: "el pescado",
    phonetic: "/el pesˈka.ðo/",
    meaning: "fish",
    story: [
      { kind: "plain", text: "A " },
      { kind: "keyword", text: "pesky cod" },
      { kind: "plain", text: ", oh no, steals your bait: " },
      { kind: "term", text: "el pescado" },
      { kind: "plain", text: ", fish." },
    ],
  },
  ser: {
    cardId: "es-starter-ser",
    term: "ser",
    phonetic: "/seɾ/",
    meaning: "to be",
    story: [
      {
        kind: "plain",
        text: "Once the queen knights you, you will always be a ",
      },
      { kind: "keyword", text: "sir" },
      { kind: "plain", text: ": " },
      { kind: "term", text: "ser" },
      { kind: "plain", text: ", to be." },
    ],
  },
  estar: {
    cardId: "es-starter-estar",
    term: "estar",
    phonetic: "/esˈtaɾ/",
    meaning: "to be",
    story: [
      { kind: "plain", text: "Tonight you get to be " },
      { kind: "keyword", text: "a star" },
      { kind: "plain", text: ": " },
      { kind: "term", text: "estar" },
      { kind: "plain", text: ", to be." },
    ],
  },
} as const satisfies Record<string, ArticleExample>

export const frenchExamples = {
  eau: {
    cardId: "fr-starter-eau",
    term: "l'eau",
    phonetic: "/lo/",
    meaning: "water",
    story: [
      { kind: "keyword", text: "Oh" },
      { kind: "plain", text: ", water! you gasp in the desert: " },
      { kind: "term", text: "l'eau" },
      { kind: "plain", text: "." },
    ],
  },
  chat: {
    cardId: "fr-starter-chat",
    term: "le chat",
    phonetic: "/lə ʃa/",
    meaning: "cat",
    story: [
      { kind: "plain", text: "The cat sits on the sofa like a " },
      { kind: "keyword", text: "shah" },
      { kind: "plain", text: " on a throne: " },
      { kind: "term", text: "le chat" },
      { kind: "plain", text: ", cat." },
    ],
  },
  poisson: {
    cardId: "fr-starter-poisson",
    term: "le poisson",
    phonetic: "/lə pwa.sɔ̃/",
    meaning: "fish",
    story: [
      { kind: "plain", text: "Don't eat that " },
      { kind: "keyword", text: "poison" },
      { kind: "plain", text: " fish! " },
      { kind: "term", text: "le poisson" },
      { kind: "plain", text: ", fish." },
    ],
  },
  fenetre: {
    cardId: "fr-starter-fenetre",
    term: "la fenêtre",
    phonetic: "/la fə.nɛtʁ/",
    meaning: "window",
    story: [
      { kind: "plain", text: "To " },
      { kind: "keyword", text: "defenestrate" },
      { kind: "plain", text: " is to throw something out of a window: " },
      { kind: "term", text: "la fenêtre" },
      { kind: "plain", text: ", window." },
    ],
  },
  sIlVousPlait: {
    cardId: "fr-starter-s-il-vous-plait",
    term: "s'il vous plaît",
    phonetic: "/sil vu plɛ/",
    meaning: "please",
    story: [
      { kind: "plain", text: "Please, " },
      { kind: "keyword", text: "seal, will you play" },
      { kind: "plain", text: "? " },
      { kind: "term", text: "s'il vous plaît" },
      { kind: "plain", text: ", please." },
    ],
  },
} as const satisfies Record<string, ArticleExample>
