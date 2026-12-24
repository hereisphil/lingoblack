import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/blog_/fsrs-explained")({
  head: () => pageHead("/blog/fsrs-explained"),
  component: FsrsExplained,
})

/** Read on the date in `updated`. Every claim about FSRS, Anki or research links one. */
const links = {
  abc: "https://github.com/open-spaced-repetition/awesome-fsrs/wiki/ABC-of-FSRS",
  ankiFsrs: "https://docs.ankiweb.net/deck-options.html#fsrs",
  ankiRetention: "https://docs.ankiweb.net/deck-options.html#desired-retention",
  ankiAlgorithm:
    "https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm",
  dunlosky: "https://doi.org/10.1177/1529100612453266",
  ebbinghaus: "https://psychclassics.yorku.ca/Ebbinghaus/index.htm",
  tsFsrs: "https://github.com/open-spaced-repetition/ts-fsrs",
  core: "https://github.com/hereisphil/lingoblack/blob/main/packages/core/README.md",
} as const

// "Card" and "desired retention" here are FSRS's and Anki's own terms.
const messages = {
  title: "FSRS explained: when to review a word so it sticks",
  updated: "2026-12-24",
  intro: [
    "FSRS is an open algorithm that decides when you should review something. The name stands for Free Spaced Repetition Scheduler.",
    "After each review, it estimates how likely you are to remember the item later. It sets the next review for when that chance drops to a target, <ankiRetention>90% by default</ankiRetention>.",
    `Anki offers it, and ${BRAND.name} uses it for every review.`,
  ],
  sections: [
    {
      id: "what-is-fsrs",
      title: "What is the FSRS algorithm?",
      body: [
        "FSRS is a way to plan reviews, so you see each item shortly before you would forget it.",
        "<abc>Its own guide</abc> says Jarrett Ye developed it, as a researcher at MaiMemo. The guide lists the two research papers behind it.",
        "It is open source. Anyone can read it, check it and use it.",
        "Anki’s manual calls FSRS <ankiFsrs>an alternative to its older SM-2 algorithm</ankiFsrs>.",
      ],
    },
    {
      id: "what-it-tracks",
      title: "What does FSRS track?",
      body: [
        "FSRS keeps three numbers for every item. <abc>Its guide</abc> defines them:",
        {
          list: [
            "<strong>Retrievability.</strong> The chance that you can recall the item right now. It falls as time passes.",
            "<strong>Stability.</strong> How long the memory lasts. A stable memory fades slowly.",
            "<strong>Difficulty.</strong> How hard it is to make this memory more stable with a review.",
          ],
        },
        "Each item has its own three numbers. An easy word and a hard word get different schedules.",
      ],
    },
    {
      id: "when-a-word-comes-back",
      title: "How does FSRS decide when a word comes back?",
      body: [
        "You choose a target, called desired retention. It is the chance of remembering an item when its review comes.",
        "FSRS then waits until your chance of recall has dropped to that target. That moment is the next review.",
        "A good review makes the memory more stable, so the next wait is longer. A missed review shortens it.",
        "A higher target costs more work. Anki’s manual says <ankiRetention>higher retention means shorter intervals and more reviews</ankiRetention>.",
        `Here is what that looks like in ${BRAND.name}, from <core>our own tests</core>:`,
        {
          table: {
            caption:
              "When a word comes back after three good reviews in a row, by target",
            head: [
              "Target",
              "Chance to remember",
              "Third good review, next one in",
            ],
            rows: [
              ["Casual", "85%", "About 481 days"],
              ["Balanced", "90%", "About 100 days"],
              ["Exam prep", "95%", "About 10 days"],
            ],
          },
        },
        "From 90% to 95%, the wait is ten times shorter. So pick the lowest target you are happy with.",
      ],
    },
    {
      id: "fixed-schedule",
      title: "How is FSRS different from a fixed schedule?",
      body: [
        "A fixed schedule treats every word the same: for example, after 1 day, then 3, then 7.",
        "FSRS gives each word its own wait, from how your reviews of that word went.",
        "Anki’s FAQ puts the aim this way: FSRS tries to <ankiAlgorithm>schedule reviews more efficiently than SM-2</ankiAlgorithm>.",
        "Its manual says FSRS does that by <ankiFsrs>judging more exactly how much you are likely to forget</ankiFsrs>.",
      ],
    },
    {
      id: "why-spacing-works",
      title: "Why does spacing reviews work at all?",
      body: [
        "Forgetting follows a pattern. Hermann Ebbinghaus measured how memory fades over time <ebbinghaus>in 1885</ebbinghaus>.",
        "Spreading practice over time is one of the best-supported ways to learn. <dunlosky>A 2013 review of ten study techniques</dunlosky> rated only two as high utility: practice testing and distributed practice.",
        "A review in a spaced repetition app is both. You recall the word, and you do it on a spread-out schedule.",
      ],
    },
    {
      id: "in-lingoblack",
      title: `How does ${BRAND.name} use FSRS?`,
      body: [
        {
          list: [
            "<strong>The version.</strong> FSRS-7, through <tsFsrs>ts-fsrs</tsFsrs>, an open-source library.",
            "<strong>The target.</strong> Balanced, 90%, unless you change it. Casual is 85% and Exam prep is 95%. A course can have its own.",
            `<strong>The grade.</strong> You type or pick an answer, and ${BRAND.name} checks it. That result is what FSRS gets.`,
            "<strong>The values.</strong> Everyone starts from FSRS’s standard values. There is no optimizer that learns from your own history, as <ankiFsrs>Anki has</ankiFsrs>.",
          ],
        },
      ],
    },
    {
      id: "need-to-understand",
      title: "Do I need to understand FSRS to use it?",
      body: [
        "No. Answer honestly, and come back when words are ready to review. The schedule does the rest.",
        "One choice is worth a minute: the target. Balanced suits most learners. Exam prep means many more reviews.",
        "FSRS only decides when. It does not help a new word go in. For that, see how to remember <spanishGuide>Spanish words</spanishGuide> or <frenchGuide>French words</frenchGuide>.",
      ],
    },
    {
      id: "sources",
      title: "Sources",
      body: [
        {
          list: [
            "Open Spaced Repetition: <abc>ABC of FSRS</abc>",
            "Anki Manual: <ankiFsrs>Deck Options, FSRS</ankiFsrs> and <ankiRetention>desired retention</ankiRetention>",
            "Anki FAQs: <ankiAlgorithm>What spaced repetition algorithm does Anki use?</ankiAlgorithm>",
            "Dunlosky, Rawson, Marsh, Nathan and Willingham (2013): <dunlosky>Improving Students’ Learning With Effective Learning Techniques</dunlosky>, Psychological Science in the Public Interest",
            "Hermann Ebbinghaus (1885): <ebbinghaus>Memory: A Contribution to Experimental Psychology</ebbinghaus>",
            "Open Spaced Repetition: <tsFsrs>ts-fsrs on GitHub</tsFsrs>",
            `${BRAND.name}: <core>how its scheduler is set up</core>`,
          ],
        },
      ],
    },
  ],
} as const

function FsrsExplained(): JSX.Element {
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
    />
  )
}
