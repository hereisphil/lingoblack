import type { JSX } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { ArticlePage } from "./-components/ArticlePage"
import { BRAND } from "@workspace/schemas/brand"
import { pageHead } from "@/lib/seo"

export const Route = createFileRoute("/_marketing/alternatives/memrise")({
  head: () => pageHead("/alternatives/memrise"),
  component: MemriseAlternative,
})

/** Memrise's own pages, read on the date in `updated`. Every claim about Memrise links one. */
const links = {
  memsRemoved:
    "https://memrise.zendesk.com/hc/en-us/articles/8805604634513-Mems-removal-is-scheduled-for-Monday-5-September",
  memriseChanges: "https://www.memrise.com/blog/changes-to-the-memrise-app",
  communityCourses: "https://community-courses.memrise.com/",
  communityHelp: "https://explore.memrise.com/community-courses",
  github: "https://github.com/hereisphil/lingoblack",
} as const

const messages = {
  title: "A Memrise alternative built around mnemonics",
  updated: "2026-12-24",
  intro: [
    `${BRAND.name} is a free web app that teaches vocabulary with mnemonic stories. That is the idea behind the mems on old Memrise.`,
    "It is small. It has two starter courses, French and Spanish, and {stories} of their {words} words have a story so far.",
    "You can’t write or share your own stories yet. If that is what you miss most, read the timeline below first.",
    `${BRAND.name} is not connected to Memrise in any way.`,
  ],
  sections: [
    {
      id: "what-were-mems",
      title: "What were mems on old Memrise?",
      body: [
        "A mem was a memory aid that a learner attached to a word. Some had a picture, and some were only text.",
        "Learners could view, create and edit mems. Memrise’s own notice about removing them <memsRemoved>describes all three</memsRemoved>.",
        "The same notice says mems helped learners “encode memories richly”.",
      ],
    },
    {
      id: "what-happened",
      title: "What happened to mems and community courses?",
      body: [
        "In short: mems left in 2022 and came back in a new form in 2026. Community courses moved to a site of their own in 2024.",
        {
          list: [
            "<strong>November 2021.</strong> Memrise announced that it would remove mems. <memsRemoved>Its help article</memsRemoved> tells the story.",
            "<strong>5 September 2022.</strong> Mems were retired on the website. The <memsRemoved>same article</memsRemoved> says the phone apps would follow within weeks.",
            "<strong>31 March 2024.</strong> Community courses moved to <communityCourses>a separate website</communityCourses>. <memriseChanges>Memrise’s blog</memriseChanges> says they are no longer on memrise.com or in the mobile apps.",
            "<strong>November 2025.</strong> Memrise wrote that it is <memriseChanges>not shutting community courses down</memriseChanges>.",
            "<strong>May 2026.</strong> Memrise <memriseChanges>brought Mems back</memriseChanges> in its web app. An AI can now make the picture for you.",
          ],
        },
        "So look at Memrise again before you switch. The feature you miss may be back.",
        "We read these pages on the date at the top. Memrise changes often, so check its own pages too.",
      ],
    },
    {
      id: "app-like-old-memrise",
      title: `Is ${BRAND.name} an app like old Memrise?`,
      body: [
        "In one way, yes. In two ways, not yet.",
        "<strong>Yes:</strong> many words come with a short story that makes them stick. You type your answer. Reviews come back on a schedule.",
        "<strong>Not yet:</strong> the stories are written for the courses. Learners can’t add their own.",
        "<strong>Not yet:</strong> there are two courses, and learners can’t make more.",
        `Here is what ${BRAND.name} has today:`,
        {
          list: [
            "French Starter with {frenchWords} words, and Spanish Starter with {spanishWords} words, for English speakers",
            "A memory story on {stories} of those {words} words. The plan is one on every word.",
            "Reviews scheduled with FSRS, an open algorithm. <fsrsPage>FSRS explained</fsrsPage> says how it works.",
            "Typing, listening, picture and choice exercises",
            "Every course open to browse with no account, <courses>on the courses page</courses>",
          ],
        },
      ],
    },
    {
      id: "community-courses",
      title: "Is it an alternative to Memrise community courses?",
      body: [
        `No, not today. Learners can’t make courses on ${BRAND.name}.`,
        "Memrise’s community courses are still online, on <communityCourses>their own website</communityCourses>. <communityHelp>Memrise’s guide</communityHelp> says you can still create courses there.",
        "If you need a course someone made for your textbook or exam, that is the place.",
      ],
    },
    {
      id: "compared",
      title: `How do Memrise and ${BRAND.name} compare today?`,
      body: [
        {
          table: {
            caption: `Memrise and ${BRAND.name}, side by side`,
            head: ["Topic", "Memrise", BRAND.name],
            rows: [
              [
                "Mnemonics",
                "<memriseChanges>Mems</memriseChanges>: a picture on a word, in the web app",
                "A written story on {stories} of {words} words, already in the course",
              ],
              [
                "Made by learners",
                "<memriseChanges>Community word lists</memriseChanges>, and community courses on a separate site",
                "Nothing yet",
              ],
              [
                "Reviews",
                "<memriseChanges>Spaced repetition</memriseChanges>, with classic, speed and difficult words modes",
                "Spaced repetition with FSRS",
              ],
              [
                "Where it runs",
                "<memriseChanges>A web app and mobile apps</memriseChanges>",
                "A web browser. No mobile app",
              ],
              [
                "Price",
                "<memriseChanges>A free plan</memriseChanges> with up to 50 word reviews a day, and a paid Pro plan",
                "Free. Sign-up needs an invite code during the beta",
              ],
            ],
          },
        },
        `Memrise also has videos of native speakers, which its blog calls <memriseChanges>Learn with Locals</memriseChanges>. ${BRAND.name} has no video.`,
      ],
    },
    {
      id: "not-yet",
      title: `What doesn’t ${BRAND.name} have yet?`,
      body: [
        {
          list: [
            "<strong>Community mnemonics.</strong> You can’t write or share stories.",
            "<strong>Courses made by learners.</strong> You can’t make or import a course.",
            "<strong>A mobile app.</strong> It runs in the browser on a phone, and that is all.",
            "<strong>More languages.</strong> Only French and Spanish, at beginner level.",
            "<strong>A story on every word.</strong> {stories} of {words} have one today.",
          ],
        },
        "Community mnemonics are the reason this project exists. They are planned, and they are not built.",
        "The work is public, so you can <github>follow it on GitHub</github>.",
      ],
    },
    {
      id: "who-should-try",
      title: `Who should try ${BRAND.name}?`,
      body: [
        "Try it if you are starting French or Spanish and want a story with each new word.",
        "Stay with Memrise if you want videos, a phone app, or your old community courses.",
        "You can also do both. Nothing here locks you in.",
        "Start with <spanish>Spanish Starter</spanish> or <french>French Starter</french>. You can read the first words and their stories with no account.",
      ],
    },
    {
      id: "sources",
      title: "Sources",
      body: [
        {
          list: [
            "Memrise Help: <memsRemoved>Mems removal is scheduled for Monday 5 September</memsRemoved>",
            "Memrise blog: <memriseChanges>Changes to the Memrise app</memriseChanges>, with its updates from 2024 to 2026",
            "Memrise: <communityHelp>its guide to community courses</communityHelp>",
          ],
        },
      ],
    },
  ],
} as const

function MemriseAlternative(): JSX.Element {
  // Counted from the course files at build time, so the page can't fall behind the courses.
  const { words, stories, byCourse } = import.meta.env.COURSE_STATS
  return (
    <ArticlePage
      title={messages.title}
      updated={messages.updated}
      intro={messages.intro}
      sections={messages.sections}
      links={links}
      values={{
        words,
        stories,
        frenchWords: byCourse["french-starter"]?.words ?? 0,
        spanishWords: byCourse["spanish-starter"]?.words ?? 0,
      }}
    />
  )
}
