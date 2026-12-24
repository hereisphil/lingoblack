import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/alternatives/anki")({
  head: () => pageHead("/alternatives/anki"),
  component: AnkiAlternative,
})

/** Anki's own pages, read on the date in `updated`. Every claim about Anki links one. */
const links = {
  ankiApps: "https://apps.ankiweb.net/",
  ankiFsrs: "https://docs.ankiweb.net/deck-options.html#fsrs",
  ankiAlgorithm:
    "https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm",
  ankiShared: "https://docs.ankiweb.net/getting-started.html#shared-decks",
  ankiButtons: "https://docs.ankiweb.net/studying.html#answer-buttons",
  ankiSync: "https://docs.ankiweb.net/syncing.html",
  tsFsrs: "https://github.com/open-spaced-repetition/ts-fsrs",
} as const

// "Deck" and "card" here are Anki's own words for Anki's own things.
const messages = {
  title: "An Anki alternative for language learning",
  updated: "2026-12-24",
  intro: [
    `${BRAND.name} is a free web app that schedules reviews with FSRS, the open algorithm <ankiFsrs>Anki also offers</ankiFsrs>.`,
    "The difference is what happens before your first review. In Anki, you find or build a deck and choose its settings. Here, you pick a course and start.",
    "Each course is written for beginners, and {stories} of the {words} words come with a memory story.",
    `Anki does far more than ${BRAND.name}. If you need what is under “Who should stay on Anki?”, stay.`,
  ],
  sections: [
    {
      id: "shared",
      title: `What do Anki and ${BRAND.name} share?`,
      body: [
        "Both are spaced repetition: a word comes back for review shortly before you would forget it.",
        "Both can use FSRS to decide when. Anki’s manual calls FSRS <ankiFsrs>an alternative to its older SM-2 algorithm</ankiFsrs>.",
        `${BRAND.name} runs FSRS through <tsFsrs>ts-fsrs</tsFsrs>, an open-source library from the group that maintains FSRS.`,
        "Both aim for the same target at first. <ankiFsrs>Anki’s default</ankiFsrs> is a 90% chance of remembering a card when it comes back. Ours is too.",
        "<fsrsPage>FSRS explained</fsrsPage> goes through how it works.",
      ],
    },
    {
      id: "different",
      title: `How is ${BRAND.name} different from Anki?`,
      body: [
        {
          table: {
            caption: `Anki and ${BRAND.name}, side by side`,
            head: ["Topic", "Anki", BRAND.name],
            rows: [
              [
                "Getting started",
                "You <ankiShared>download a shared deck or make your own</ankiShared>",
                "You pick a course. The words are already in it",
              ],
              [
                "Mnemonics",
                "Whatever you, or a deck’s author, put on a card",
                "A written story on {stories} of {words} words so far",
              ],
              [
                "Scheduling",
                "<ankiAlgorithm>Two algorithms</ankiAlgorithm>: SM-2 and FSRS, with settings for each",
                "FSRS only. One setting: how much you want to remember",
              ],
              [
                "Grading",
                "You <ankiButtons>grade yourself</ankiButtons>: Again, Hard, Good or Easy",
                "It checks the answer you type or pick. You decide the close calls",
              ],
              [
                "Where it runs",
                "<ankiApps>Apps</ankiApps> for Windows, Mac, Linux, iOS and Android",
                "A web browser. No app to install",
              ],
              [
                "Price",
                "<ankiApps>Free</ankiApps> on a computer and on Android. The iOS app is paid",
                "Free. Sign-up needs an invite code during the beta",
              ],
              [
                "What you can study",
                "Anything you can put on a card",
                "French Starter and Spanish Starter, for English speakers",
              ],
            ],
          },
        },
      ],
    },
    {
      id: "stay-on-anki",
      title: "Who should stay on Anki?",
      body: [
        "Stay on Anki if any of these is true for you:",
        {
          list: [
            `<strong>You study with no connection.</strong> Anki <ankiSync>keeps your cards on your own device</ankiSync>. ${BRAND.name} needs the internet.`,
            `<strong>You use add-ons.</strong> Anki <ankiApps>can be extended with add-ons</ankiApps>. ${BRAND.name} has none.`,
            `<strong>You have your own decks.</strong> ${BRAND.name} can’t import a deck, and you can’t add your own words yet.`,
            "<strong>You study something else.</strong> Medicine, law, kanji, or any language but beginner French and Spanish.",
            `<strong>You want a phone app.</strong> ${BRAND.name} runs in the phone’s browser, and that is all.`,
            `<strong>You like to tune.</strong> Anki’s optimizer <ankiFsrs>learns from your own review history</ankiFsrs>. ${BRAND.name} uses FSRS’s standard values for everyone.`,
          ],
        },
        "Anki’s manual also makes a fair point: <ankiShared>making your own deck</ankiShared> is the best way to learn a complex subject.",
        "If you enjoy making cards, Anki is the right tool. Keep it.",
      ],
    },
    {
      id: "who-is-it-for",
      title: `Who is ${BRAND.name} for?`,
      body: [
        "It is for a learner who wants to start French or Spanish today, with nothing to set up.",
        {
          list: [
            "You tried Anki and spent more time on settings than on words.",
            "You want a memory story with a new word, not only a translation.",
            "You would rather type an answer than grade yourself.",
            "You are fine with studying in a browser.",
          ],
        },
        "You can also use both. Study a starter course here, and keep your own decks in Anki.",
      ],
    },
    {
      id: "not-yet",
      title: `What doesn’t ${BRAND.name} have yet?`,
      body: [
        {
          list: [
            "<strong>Your own words and courses.</strong> You can’t make or import any.",
            "<strong>Your own mnemonics.</strong> You can’t write or share stories yet.",
            "<strong>A mobile app</strong>, and study with no connection.",
            "<strong>A story on every word.</strong> {stories} of {words} have one today. The plan is all of them.",
          ],
        },
      ],
    },
    {
      id: "try",
      title: "How do I try it?",
      body: [
        "Open <spanish>Spanish Starter</spanish> or <french>French Starter</french>. You can read the first words and their stories with no account.",
        "Sign-up needs an invite code during the beta.",
      ],
    },
    {
      id: "sources",
      title: "Sources",
      body: [
        {
          list: [
            "Anki: <ankiApps>the download page</ankiApps>, for its apps, price and add-ons",
            "Anki Manual: <ankiFsrs>Deck Options, FSRS</ankiFsrs>",
            "Anki FAQs: <ankiAlgorithm>What spaced repetition algorithm does Anki use?</ankiAlgorithm>",
            "Anki Manual: <ankiShared>Getting Started, Shared Decks</ankiShared>",
            "Anki Manual: <ankiButtons>Studying, Answer Buttons</ankiButtons>",
            "Anki Manual: <ankiSync>Syncing with AnkiWeb</ankiSync>",
            "Open Spaced Repetition: <tsFsrs>ts-fsrs on GitHub</tsFsrs>",
          ],
        },
      ],
    },
  ],
} as const

function AnkiAlternative(): JSX.Element {
  // Counted from the course files at build time, so the page can't fall behind the courses.
  const { words, stories } = import.meta.env.COURSE_STATS
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
      values={{ words, stories }}
    />
  )
}
