import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { spanishExamples } from "./-components/guide-examples"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute(
  "/_marketing/blog_/how-to-remember-spanish-words"
)({
  head: () => pageHead("/blog/how-to-remember-spanish-words"),
  component: RememberSpanishWords,
})

/** Read on the date in `updated`. Every claim about memory research links one. */
const links = {
  raugh: "https://eric.ed.gov/?id=ED096816",
  dunlosky: "https://doi.org/10.1177/1529100612453266",
  ebbinghaus: "https://psychclassics.yorku.ca/Ebbinghaus/index.htm",
} as const

const messages = {
  title: "How to remember Spanish words",
  updated: "2026-12-24",
  intro: [
    "Tie each new Spanish word to an English word it sounds like. Picture the two together in one scene. Then review the word shortly before you would forget it.",
    "The first part is a mnemonic, and this kind is called the keyword method. The second part is spaced repetition.",
    "Below are five worked examples from the <spanish>Spanish Starter course</spanish>, and how to write your own.",
  ],
  sections: [
    {
      id: "why-words-slip",
      title: "Why do Spanish words slip away?",
      body: [
        "A new word is only a sound at first. Nothing holds it in place.",
        "Reading it again is not enough. <dunlosky>A 2013 review of ten study techniques</dunlosky> rated rereading as low utility.",
        "Time works against you as well. Hermann Ebbinghaus measured how fast new material fades <ebbinghaus>in 1885</ebbinghaus>.",
        "So you need two things: a hook for the sound, and reviews at the right time.",
      ],
    },
    {
      id: "keyword-method",
      title: "What is the keyword method?",
      body: [
        "It has two steps. <raugh>Raugh and Atkinson described them in 1974</raugh>, in a study of Spanish words.",
        {
          list: [
            "<strong>Sound.</strong> Find an English word that sounds like the Spanish one. That is the keyword.",
            "<strong>Picture.</strong> Imagine the keyword and the meaning doing something together.",
          ],
        },
        "Later, the Spanish word brings back the keyword. The keyword brings back the picture. The picture holds the meaning.",
        "It worked well in their tests. In <raugh>one of the four experiments</raugh>, the keyword group scored 88% on the final test. The control group scored 28%.",
      ],
    },
    {
      id: "five-words",
      title: "Five Spanish words, worked",
      body: [
        "Each story is from Spanish Starter, word for word. The marked words are the keywords.",
        {
          example: spanishExamples.comer,
          note: "<strong>One scene does both jobs.</strong> “Coma” sounds like <es>comer</es>, and a food coma is already about eating.",
        },
        {
          example: spanishExamples.manzana,
          note: "<strong>Split a long word.</strong> <es>Manzana</es> is three beats, so it gets two keywords: “man” and “sauna”. The apple is in his hand.",
        },
        {
          example: spanishExamples.pescado,
          note: "<strong>Close is enough.</strong> “Pesky cod, oh” is not exact. It only has to bring the sound back. A cod is a fish, so the meaning is in the scene.",
        },
        {
          example: spanishExamples.ser,
          note: "<strong>Two words, one meaning.</strong> Spanish has two verbs for “to be”. This one is for what you are. Once a sir, always a sir.",
        },
        {
          example: spanishExamples.estar,
          note: "<strong>The story carries the difference.</strong> <es>Estar</es> is for how or where you are right now. You are a star tonight, not for good.",
        },
      ],
    },
    {
      id: "write-your-own",
      title: "How do I write my own?",
      body: [
        {
          list: [
            "<strong>Say the word aloud first.</strong> The keyword must match the sound, not the letters. The h in <es>hola</es> is silent, so its keyword is “oh-la”.",
            "<strong>Take the first English word that comes.</strong> A rough match is fine. You only need the sound to come back.",
            "<strong>Put the meaning in the picture.</strong> A keyword alone gives you a sound and nothing else.",
            "<strong>Keep the article.</strong> Learn <es>la manzana</es> and <es>el pescado</es>, not the bare noun. Then the gender comes with the word.",
            "<strong>End on the word and its meaning.</strong> Every story above does. It is the part you will be asked for.",
          ],
        },
        "Not every word needs one. <es>No</es> means no, and <es>el café</es> is coffee. Save the effort for words that give you nothing.",
      ],
    },
    {
      id: "is-a-mnemonic-enough",
      title: "Is a mnemonic enough?",
      body: [
        "No. A mnemonic gets a word in. It does not keep it there.",
        "The same 2013 review <dunlosky>rated the keyword method as low utility</dunlosky> when used alone. One reason it gives: the gain shows mostly over short periods.",
        "That is fair, and it is why the second half matters. The review rated two techniques as high utility: testing yourself, and spreading practice over time.",
        "So use the story to learn the word today. Then let reviews carry it from there.",
      ],
    },
    {
      id: "when-to-review",
      title: "When should I review?",
      body: [
        "Shortly before you would forget. That is the whole idea of spaced repetition.",
        "Nobody can work that out by hand for hundreds of words. A spaced repetition app does it for you.",
        `${BRAND.name} uses an open algorithm called FSRS. <fsrsPage>FSRS explained</fsrsPage> shows how it picks the day.`,
        "When a review comes, try to recall the word before you look. Recalling is the practice.",
      ],
    },
    {
      id: "start",
      title: "Where do I start?",
      body: [
        "<spanish>Spanish Starter</spanish> has {words} first words: people, food, home, getting around, and the verbs to use them.",
        "{stories} of them have a story like the five above. The plan is one on every word.",
        `You can read the first words with no account. ${BRAND.name} is free, and sign-up needs an invite code during the beta.`,
        "Learning French too? The French guide is not a copy of this one: <frenchGuide>how to remember French words</frenchGuide>.",
      ],
    },
    {
      id: "sources",
      title: "Sources",
      body: [
        {
          list: [
            "Raugh and Atkinson (1974): <raugh>A Mnemonic Method for the Acquisition of a Second-Language Vocabulary</raugh>",
            "Dunlosky, Rawson, Marsh, Nathan and Willingham (2013): <dunlosky>Improving Students’ Learning With Effective Learning Techniques</dunlosky>, Psychological Science in the Public Interest",
            "Hermann Ebbinghaus (1885): <ebbinghaus>Memory: A Contribution to Experimental Psychology</ebbinghaus>",
          ],
        },
      ],
    },
  ],
} as const

function RememberSpanishWords(): JSX.Element {
  // Counted from the course file at build time, so the page can't fall behind the course.
  const counts = import.meta.env.COURSE_STATS.byCourse["spanish-starter"]
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
      values={{ words: counts?.words ?? 0, stories: counts?.stories ?? 0 }}
      learningLanguage="es"
    />
  )
}
