import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { BRAND } from "@workspace/schemas/brand"
import { BRAND_DESCRIPTION, pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/about")({
  head: () => pageHead("/about"),
  component: About,
})

const links = {
  github: "https://github.com/hereisphil/lingoblack",
  memsRemoved:
    "https://memrise.zendesk.com/hc/en-us/articles/8805604634513-Mems-removal-is-scheduled-for-Monday-5-September",
  license: "https://github.com/hereisphil/lingoblack/blob/main/LICENSE",
  notice: "https://github.com/hereisphil/lingoblack/blob/main/NOTICE.md",
  ccBy: "https://creativecommons.org/licenses/by/4.0/",
  email: "mailto:phil@lingoblack.com",
} as const

/** The facts here are the "One set of facts" table in docs/aeo.md. Change both together. */
const messages = {
  title: `About ${BRAND.name}`,
  updated: "2026-12-24",
  intro: [
    // The one description, pasted unchanged (docs/aeo.md, "One description, everywhere").
    BRAND_DESCRIPTION.long,
    "One developer builds it, in public. This page says who, why, and what is not built yet.",
  ],
  sections: [
    {
      id: "who",
      title: `Who builds ${BRAND.name}?`,
      body: [
        `Phillip Cantu builds ${BRAND.name}, alone, in Arizona, USA.`,
        "The work happens in public. The code, the plans and the decisions are all on <github>GitHub</github>.",
        "Anyone can read how a choice was made, and what was turned down.",
      ],
    },
    {
      id: "why",
      title: "Why does it exist?",
      body: [
        "It started with one learner’s problem: new words would not stay.",
        "Old Memrise had an answer. Learners shared short memory aids for each word, called mems. <memsRemoved>Memrise removed them in September 2022</memsRemoved>.",
        "Anki has excellent scheduling. But you build or find your own material, and choose your own settings.",
        `${BRAND.name} sits between the two. The course is ready, the word comes with a story, and the schedule needs no setup.`,
        "The two comparisons say more, and say who should not switch: <memrisePage>Memrise</memrisePage> and <ankiPage>Anki</ankiPage>.",
      ],
    },
    {
      id: "how",
      title: "How does it work?",
      body: [
        "<strong>A memory story.</strong> A story ties a new word to a sound or a picture you already know. It is a mnemonic.",
        "Today {stories} of the {words} words have a story. The plan is one on every word.",
        "<strong>Spaced repetition.</strong> Each word comes back for review shortly before you would forget it.",
        "FSRS decides when. It is an open algorithm that Anki also ships. <fsrsPage>FSRS explained</fsrsPage> says how it works.",
        "<strong>See before you sign up.</strong> You can <courses>browse every course</courses> and read its first words with no account.",
      ],
    },
    {
      id: "not-built",
      title: "What is not built yet?",
      body: [
        {
          list: [
            "<strong>Community mnemonics.</strong> You can’t write or share your own stories yet.",
            "<strong>Courses made by learners.</strong> The two courses are French Starter and Spanish Starter, for English speakers.",
            `<strong>A mobile app.</strong> ${BRAND.name} runs in a web browser, on a phone too.`,
          ],
        },
        "Sign-up needs an invite code during the beta.",
      ],
    },
    {
      id: "cost",
      title: "What does it cost?",
      body: [
        `${BRAND.name} is free. It shows no ads, and uses no cookies from other companies.`,
        "The <privacy>Privacy Policy</privacy> lists what is stored, and for how long.",
      ],
    },
    {
      id: "reuse",
      title: "What can be reused?",
      body: [
        {
          list: [
            "<strong>The code:</strong> open, under the <license>MIT license</license>.",
            "<strong>The two starter courses:</strong> free to reuse with credit, under <ccBy>CC BY 4.0</ccBy>.",
            `<strong>The name, the mark and Klopo:</strong> not open for reuse. The <notice>notice</notice> has the details.`,
          ],
        },
        `Klopo is ${BRAND.name}’s mascot, a blacksmith. His full name is Klopodo.`,
      ],
    },
    {
      id: "name",
      title: "Where does the name come from?",
      body: [
        "On North American ski trails, a black diamond marks the expert run.",
        `${BRAND.name} asks for real effort, and gives more back. The name says so.`,
      ],
    },
    {
      id: "contact",
      title: "How do I get in touch?",
      body: ["Email <email>phil@lingoblack.com</email>. One person reads it."],
    },
  ],
} as const

function About(): JSX.Element {
  // Counted from the course files at build time, so the page can't fall behind the courses.
  const { words, stories } = import.meta.env.COURSE_STATS
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      // The "At a glance" facts table (#214) goes here: afterIntro={<AtAGlance />}.
      afterIntro={null}
      sections={messages.sections}
      links={links}
      values={{ words, stories }}
    />
  )
}
