import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { frenchExamples } from "./-components/guide-examples"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute(
  "/_marketing/blog_/how-to-remember-french-words"
)({
  head: () => pageHead("/blog/how-to-remember-french-words"),
  component: RememberFrenchWords,
})

/** Read on the date in `updated`. Every claim about memory research links one. */
const links = {
  raugh: "https://eric.ed.gov/?id=ED096816",
  russian: "https://doi.org/10.1037/0278-7393.1.2.126",
  dunlosky: "https://doi.org/10.1177/1529100612453266",
} as const

const messages = {
  title: "How to remember French words",
  updated: "2026-12-24",
  intro: [
    "Start from the sound, not the spelling. Find an English word the French word sounds like, and picture the two together. Then review the word shortly before you would forget it.",
    "French makes the first step matter more than usual. The letters on the page often don’t match what you hear.",
    "Below are five worked examples from the <french>French Starter course</french>. Each one teaches something different.",
  ],
  sections: [
    {
      id: "why-french-is-hard",
      title: "Why are French words hard to remember?",
      body: [
        "Because you meet each word twice: once as letters, and once as a sound. They often disagree.",
        "<fr>L’eau</fr>, water, is written with three vowels and said as one: “oh”. <fr>Le chat</fr>, cat, ends in a t that nobody says.",
        "If you learn from the page alone, you store a sound that isn’t French. Then the real word goes past you in speech.",
        "So hear the word first. Build the memory on what you hear, and let the spelling come second.",
      ],
    },
    {
      id: "keyword-method",
      title: "How does a mnemonic help?",
      body: [
        "A mnemonic gives the sound something to hold on to. The best-known kind for vocabulary is the keyword method.",
        "You find an English word that sounds like the new word. Then you picture that keyword and the meaning in one scene. <raugh>Raugh and Atkinson set out both steps in 1974</raugh>.",
        "Their tests used Spanish words, and <russian>a second study in 1975</russian> used Russian. The two steps are the same for French.",
        "For French, the rule to add is this: the keyword must match what you hear.",
      ],
    },
    {
      id: "five-words",
      title: "Five French words, worked",
      body: [
        "Each story is from French Starter, word for word. The marked words are the keywords.",
        {
          example: frenchExamples.eau,
          note: "<strong>Three letters, one sound.</strong> Nothing in “eau” looks like “oh”. The story never tries to explain the spelling. It hooks the sound.",
        },
        {
          example: frenchExamples.chat,
          note: "<strong>A silent last letter.</strong> The English word “chat” would teach the wrong sound. “Shah” teaches the right one.",
        },
        {
          example: frenchExamples.poisson,
          note: "<strong>A near twin.</strong> <fr>Poisson</fr> is fish. With one s, <fr>poison</fr> is poison in French too. The story uses the lookalike, and warns you about it.",
        },
        {
          example: frenchExamples.fenetre,
          note: "<strong>A relative you already know.</strong> “Defenestrate” and <fr>fenêtre</fr> come from the same Latin word. A shared root is a hook that is already built.",
        },
        {
          example: frenchExamples.sIlVousPlait,
          note: "<strong>A phrase as one piece.</strong> Don’t learn three words. Learn one run of sound, the way you will hear it.",
        },
      ],
    },
    {
      id: "words-that-look-english",
      title: "What about words that look English?",
      body: [
        "French Starter has many: <fr>la table</fr>, <fr>la soupe</fr>, <fr>le fruit</fr>. The meaning is free. You have it at first sight.",
        "The sound is not free. <fr>Le fruit</fr> is said close to “free”, which is the keyword its story uses.",
        "So change what the hook is for. With these words, spend it on the sound and on <fr>le</fr> or <fr>la</fr>.",
        "Always learn the noun with its article: <fr>la table</fr>, never just <fr>table</fr>. The course teaches every noun that way.",
      ],
    },
    {
      id: "make-your-own",
      title: "How do I make my own?",
      body: [
        {
          list: [
            "<strong>Listen, then say it.</strong> Do this before you look hard at the spelling.",
            "<strong>Write the sound your own way.</strong> “Pwa-son” is fine. It is a note to yourself.",
            "<strong>Find English in that sound.</strong> One word, or a short phrase like “seal, will you play”.",
            "<strong>Put the meaning in the scene.</strong> The seal is being asked: please.",
            "<strong>Check it against the real word.</strong> Say your keyword, then hear the French again. Fix the story if they drift apart.",
          ],
        },
      ],
    },
    {
      id: "is-a-mnemonic-enough",
      title: "Will the story keep the word for good?",
      body: [
        "Not alone. <dunlosky>A 2013 review of ten study techniques</dunlosky> rated the keyword method as low utility.",
        "One reason it gives is that the gain was found mostly over short periods.",
        "The same review rated two techniques as high utility: testing yourself, and spreading practice over time.",
        "So treat the story as the way in. Reviews, spread out, are what make the word last.",
        `${BRAND.name} plans those reviews with an open algorithm called FSRS. <fsrsPage>FSRS explained</fsrsPage> shows how it picks the day.`,
      ],
    },
    {
      id: "start",
      title: "Where do I start?",
      body: [
        "<french>French Starter</french> has {words} first words: people, food, home, getting around, and the verbs to use them.",
        "{stories} of them have a story like the five above. The plan is one on every word.",
        `You can read the first words with no account. ${BRAND.name} is free, and sign-up needs an invite code during the beta.`,
        "Spanish has its own traps, and its own guide: <spanishGuide>how to remember Spanish words</spanishGuide>.",
      ],
    },
    {
      id: "sources",
      title: "Sources",
      body: [
        {
          list: [
            "Raugh and Atkinson (1974): <raugh>A Mnemonic Method for the Acquisition of a Second-Language Vocabulary</raugh>",
            "Atkinson and Raugh (1975): <russian>An application of the mnemonic keyword method to the acquisition of a Russian vocabulary</russian>, Journal of Experimental Psychology: Human Learning and Memory",
            "Dunlosky, Rawson, Marsh, Nathan and Willingham (2013): <dunlosky>Improving Students’ Learning With Effective Learning Techniques</dunlosky>, Psychological Science in the Public Interest",
          ],
        },
      ],
    },
  ],
} as const

function RememberFrenchWords(): JSX.Element {
  // Counted from the course file at build time, so the page can't fall behind the course.
  const counts = import.meta.env.COURSE_STATS.byCourse["french-starter"]
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
      values={{ words: counts?.words ?? 0, stories: counts?.stories ?? 0 }}
      learningLanguage="fr"
    />
  )
}
