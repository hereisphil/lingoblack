// The one metadata table (#212, docs/seo.md): each page's title, description and whether search may list it.
// No React and no `@/` import, so code outside the web app can read the same table.

import { BRAND } from "@workspace/schemas/brand"

/** The one address that serves pages. `http://` and `www.` redirect to it. */
export const SITE_ORIGIN = "https://lingoblack.com"

/**
 * The one description (docs/aeo.md, "One description, everywhere"), pasted
 * unchanged wherever LingoBlack is described. seo.test.ts holds the README to it.
 */
export const BRAND_DESCRIPTION = {
  short: `${BRAND.name} is a free web app for learning vocabulary with mnemonics and spaced repetition.`,
  long: `${BRAND.name} is a free web app for learning vocabulary. Its courses teach words with short memory stories, and reviews are scheduled with FSRS, the open algorithm that Anki also ships. It is in an invite-only beta with two courses, French Starter and Spanish Starter, and runs in the browser.`,
} as const

/**
 * Marks a tag the gate Worker wrote into the first response (apps/gate/src/pages.ts).
 * The app removes those as it starts: each route's `head` writes the same ones.
 */
export const FIRST_RESPONSE_ATTRIBUTE = "data-first-response"

/** How much of each a search result shows. Rules of thumb, not limits. */
export const TITLE_MAX = 60
export const DESCRIPTION_MAX = 155

export type SeoEntry = {
  /** The page's own path, with no query string. Empty for a screen with no address. */
  path: string
  title: string
  description: string
  /** `false` adds `noindex`. */
  indexable: boolean
  /** JSON-LD for search engines, one object per script. docs/seo.md, "Structured data". */
  structuredData?: readonly StructuredData[]
}

type StructuredData = Readonly<Record<string, unknown>>

/** What a TanStack Router route's `head` returns. */
type SeoHead = {
  meta: Array<
    | { title: string }
    | { name: string; content: string }
    | { property: string; content: string }
  >
  links?: Array<{ rel: string; href: string }>
  /** JSON-LD, one script for each thing the page describes. */
  scripts?: Array<{ type: "application/ld+json"; children: string }>
}

const comingSoon = "This page is coming soon."

const SCHEMA_ORG = "https://schema.org"

/**
 * Every page with a fixed address. A course's pages come from the functions
 * below. A page that isn't built yet has no entry: it gets one when it ships.
 */
export const SEO_PAGES = {
  "/": {
    path: "/",
    title: `Learn Vocab with Mnemonics & Spaced Repetition · ${BRAND.name}`,
    description: `${BRAND.name} ties new words to memory hooks, then brings them back with spaced repetition before you forget. Browse courses, no account needed.`,
    indexable: true,
    structuredData: [
      // Tells a search engine the site's name, so results don't show the hostname.
      {
        "@context": SCHEMA_ORG,
        "@type": "WebSite",
        name: BRAND.name,
        url: `${SITE_ORIGIN}/`,
      },
      {
        "@context": SCHEMA_ORG,
        "@type": "Organization",
        name: BRAND.name,
        url: `${SITE_ORIGIN}/`,
        // 180 by 180. Google asks for 112 or more.
        logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
      },
    ],
  },
  "/courses": {
    path: "/courses",
    title: `Vocabulary Courses with Mnemonics · ${BRAND.name}`,
    description:
      "Pick a vocabulary course and see its first words before you sign up. Learn with mnemonic stories and spaced repetition reviews.",
    indexable: true,
  },
  "/signin": {
    path: "/signin",
    title: `Sign In · ${BRAND.name}`,
    description: `Sign in to ${BRAND.name} to pick up your reviews where you left off.`,
    indexable: true,
  },
  "/privacy": {
    path: "/privacy",
    title: `Privacy Policy · ${BRAND.name}`,
    description: `What ${BRAND.name} collects, why, who else sees it, and how to delete it. Written in plain language.`,
    indexable: true,
  },
  "/terms": {
    path: "/terms",
    title: `Terms of Service · ${BRAND.name}`,
    description: `The rules for using ${BRAND.name}, in plain language.`,
    indexable: true,
  },
  "/code-of-conduct": {
    path: "/code-of-conduct",
    title: `Community Code of Conduct · ${BRAND.name}`,
    description: `What kind of mnemonics are welcome on ${BRAND.name}, where the line is, and how to report one.`,
    indexable: true,
  },
  // The only way in is a course's Start learning (#198).
  "/signup": {
    path: "/signup",
    title: `Create Your Account · ${BRAND.name}`,
    description: `Create a ${BRAND.name} account. Sign-up needs an invite during the beta.`,
    indexable: false,
  },
  // Steps of an email link. Nobody should land on one from a search.
  "/check-inbox": {
    path: "/check-inbox",
    title: `Check Your Inbox · ${BRAND.name}`,
    description: `Confirm your email address to finish your ${BRAND.name} account.`,
    indexable: false,
  },
  "/email-confirmed": {
    path: "/email-confirmed",
    title: `Email Confirmed · ${BRAND.name}`,
    description: `Your email address is confirmed. Your ${BRAND.name} courses are ready.`,
    indexable: false,
  },
  "/forgot-password": {
    path: "/forgot-password",
    title: `Forgot Your Password? · ${BRAND.name}`,
    description: `Ask for a link to choose a new ${BRAND.name} password.`,
    indexable: false,
  },
  "/reset-password": {
    path: "/reset-password",
    title: `Choose a New Password · ${BRAND.name}`,
    description: `Choose a new password for your ${BRAND.name} account.`,
    indexable: false,
  },
  // Signed-in pages. A crawler only ever sees the sign-in redirect.
  "/dashboard": {
    path: "/dashboard",
    title: `Dashboard · ${BRAND.name}`,
    description: `Your ${BRAND.name} courses and the words to review today.`,
    indexable: false,
  },
  "/profile": {
    path: "/profile",
    title: `Profile · ${BRAND.name}`,
    description: `Your ${BRAND.name} name, email address and ways to sign in.`,
    indexable: false,
  },
  "/settings": {
    path: "/settings",
    title: `Learning Settings · ${BRAND.name}`,
    description: `How ${BRAND.name} teaches and reviews your words.`,
    indexable: false,
  },
  // The written pages (#212). Each owns the keywords docs/seo.md gives it.
  "/about": {
    path: "/about",
    title: `About: Who Builds It and Why · ${BRAND.name}`,
    description: `Who builds ${BRAND.name}, why, what it has today and what is not built yet: a free web app for learning vocabulary with mnemonics.`,
    indexable: true,
  },
  "/contact": {
    path: "/contact",
    title: `Contact: Email the Person Who Builds It · ${BRAND.name}`,
    description: `How to reach ${BRAND.name}: one email address for questions, account help, course mistakes, bug reports, privacy requests and press. One person answers.`,
    indexable: true,
  },
  "/alternatives/memrise": {
    path: "/alternatives/memrise",
    title: `A Memrise Alternative Built Around Mnemonics · ${BRAND.name}`,
    description: `Miss the mems from old Memrise? ${BRAND.name} teaches words with mnemonic stories and FSRS reviews. See what it has today and what is still coming.`,
    indexable: true,
  },
  "/alternatives/anki": {
    path: "/alternatives/anki",
    title: `An Anki Alternative for Language Learners · ${BRAND.name}`,
    description: `${BRAND.name} uses FSRS, the scheduler Anki users know, with courses and mnemonics ready to study in the browser. No decks to build, no settings to tune.`,
    indexable: true,
  },
  "/blog": {
    path: "/blog",
    title: `Blog: Mnemonics and Spaced Repetition · ${BRAND.name}`,
    description: `Guides from ${BRAND.name} on remembering Spanish and French words with mnemonics, and on how FSRS decides when a word comes back.`,
    indexable: true,
  },
  "/blog/how-to-remember-spanish-words": {
    path: "/blog/how-to-remember-spanish-words",
    title: `How to Remember Spanish Words with Mnemonics · ${BRAND.name}`,
    description:
      "Why Spanish words slip away, and how a mnemonic story plus spaced repetition makes them stay. With worked examples from the Spanish Starter course.",
    indexable: true,
  },
  "/blog/how-to-remember-french-words": {
    path: "/blog/how-to-remember-french-words",
    title: `How to Remember French Words with Mnemonics · ${BRAND.name}`,
    description:
      "Why French words slip away, and how a mnemonic story plus spaced repetition makes them stay. With worked examples from the French Starter course.",
    indexable: true,
  },
  "/blog/fsrs-explained": {
    path: "/blog/fsrs-explained",
    title: `FSRS Algorithm Explained in Plain Language · ${BRAND.name}`,
    description: `What the FSRS algorithm is, how it decides when a word comes back, and why ${BRAND.name} uses it instead of a fixed review schedule.`,
    indexable: true,
  },
  // One-line placeholders, out of the index until each is written.
  "/pricing": {
    path: "/pricing",
    title: `Pricing · ${BRAND.name}`,
    description: `What ${BRAND.name} costs. ${comingSoon}`,
    indexable: false,
  },
  "/community": {
    path: "/community",
    title: `Community · ${BRAND.name}`,
    description: `Where ${BRAND.name} learners meet. ${comingSoon}`,
    indexable: false,
  },
} as const satisfies Record<string, SeoEntry>

export type SeoPath = keyof typeof SEO_PAGES

/** Any address the app doesn't know. No path: it has no page of its own. */
export const NOT_FOUND_SEO: SeoEntry = {
  path: "",
  title: `Page Not Found · ${BRAND.name}`,
  description: "Nothing here. Your words are waiting.",
  indexable: false,
}

/** A course that doesn't exist, or isn't published. */
export const COURSE_NOT_FOUND_SEO: SeoEntry = {
  path: "",
  title: `Course Not Found · ${BRAND.name}`,
  description: "That course may have been removed, or the link is out of date.",
  indexable: false,
}

/** A course page with no course to name: one that failed to load, or a preview. */
export const COURSE_FALLBACK_SEO: SeoEntry = {
  path: "",
  title: `Course · ${BRAND.name}`,
  description: `A vocabulary course on ${BRAND.name}.`,
  indexable: false,
}

const messages = {
  courseTitle: `{course}: {language} Vocab with Mnemonics · ${BRAND.name}`,
  courseWords: "{count} words, with mnemonics and spaced repetition reviews.",
  studyTitle: `Study · ${BRAND.name}`,
  studyDescription: `A ${BRAND.name} study session.`,
  firstWordsTitle: `First Words · ${BRAND.name}`,
  firstWordsDescription: `Study a course's first words on ${BRAND.name}, with no account.`,
  courseSettingsTitle: `Course settings: {course} · ${BRAND.name}`,
  courseSettingsDescription: `How ${BRAND.name} teaches and reviews one course.`,
  coursesCrumb: "Courses",
  courseSubject: "{language} vocabulary",
} as const

function fill(template: string, values: Record<string, string>): string {
  return template.replace(
    /\{(\w+)\}/g,
    (match, key: string) => values[key] ?? match
  )
}

/** What the course page template needs. The catalog's answers carry all of it. */
export type CourseSeoInput = {
  courseId: string
  title: string
  /** BCP 47 tag of the language the course teaches. */
  learningLanguage: string
  description: string
  wordCount: number
  /** The public "First words" sample. Each becomes a flashcard in the page's JSON-LD. */
  sampleWords?: readonly { term: string; answers: readonly string[] }[]
}

/**
 * A language's English name. Metadata is English until the site has a second
 * UI language (docs/i18n.md), so this never follows the viewer's locale.
 */
function languageLabel(tag: string): string {
  return new Intl.DisplayNames("en", { type: "language" }).of(tag) ?? tag
}

/** Cuts at a word, so a long description never ends mid-word. */
function shortened(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(" ")
  return lastSpace > 0 ? cut.slice(0, lastSpace) : cut
}

/**
 * A published course's page. The description is the course's own, then how
 * many words it has. A long one drops that second sentence before it is cut.
 */
export function courseSeo(course: CourseSeoInput): SeoEntry {
  const words = fill(messages.courseWords, { count: String(course.wordCount) })
  const full = `${course.description} ${words}`
  const path = `/courses/${course.courseId}`
  const language = languageLabel(course.learningLanguage)
  return {
    path,
    title: fill(messages.courseTitle, { course: course.title, language }),
    description:
      full.length <= DESCRIPTION_MAX
        ? full
        : shortened(course.description, DESCRIPTION_MAX),
    indexable: true,
    structuredData: [
      {
        "@context": SCHEMA_ORG,
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: messages.coursesCrumb,
            item: `${SITE_ORIGIN}/courses`,
          },
          // The last crumb is the page itself, so it carries no address.
          { "@type": "ListItem", position: 2, name: course.title },
        ],
      },
      ...flashcards(course.sampleWords ?? [], language),
    ],
  }
}

/** Google's "Education Q&A" markup for the sample words: one flashcard each. None for no words. */
function flashcards(
  words: NonNullable<CourseSeoInput["sampleWords"]>,
  language: string
): StructuredData[] {
  const cards = words.flatMap((word) => {
    const [answer] = word.answers
    return answer === undefined ? [] : [{ term: word.term, answer }]
  })
  if (cards.length === 0) return []
  return [
    {
      "@context": SCHEMA_ORG,
      "@type": "Quiz",
      about: {
        "@type": "Thing",
        name: fill(messages.courseSubject, { language }),
      },
      hasPart: cards.map(({ term, answer }) => ({
        "@type": "Question",
        eduQuestionType: "Flashcard",
        text: term,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ]
}

/** A study session. Signed-in, so never indexed. */
export function studySeo(courseId: string): SeoEntry {
  return {
    path: `/study/${courseId}`,
    title: messages.studyTitle,
    description: messages.studyDescription,
    indexable: false,
  }
}

/** A visitor's first words (#386). A session, not a page to land on from a search: never indexed, never prerendered. */
export function firstWordsSeo(courseId: string): SeoEntry {
  return {
    path: `/first-words/${courseId}`,
    title: messages.firstWordsTitle,
    description: messages.firstWordsDescription,
    indexable: false,
  }
}

/** One course's settings. Signed-in, so never indexed. */
export function courseSettingsSeo(
  courseId: string,
  courseTitle: string
): SeoEntry {
  return {
    path: `/settings/${courseId}`,
    title: fill(messages.courseSettingsTitle, { course: courseTitle }),
    description: messages.courseSettingsDescription,
    indexable: false,
  }
}

/**
 * A page's canonical address: absolute, and built from the path alone, so
 * `?invite=`, `?welcome`, `?language=` and `utm_*` can never be part of it.
 */
export function canonicalUrl(path: string): string | undefined {
  if (path === "") return undefined
  return `${SITE_ORIGIN}${path}`
}

/** An entry as the `head` of a TanStack Router route. */
export function seoHead(entry: SeoEntry): SeoHead {
  const canonical = canonicalUrl(entry.path)
  const meta: SeoHead["meta"] = [
    { title: entry.title },
    { name: "description", content: entry.description },
    { property: "og:title", content: entry.title },
    { property: "og:description", content: entry.description },
  ]
  if (canonical !== undefined) {
    meta.push({ property: "og:url", content: canonical })
  }
  if (!entry.indexable) meta.push({ name: "robots", content: "noindex" })
  const head: SeoHead = { meta }
  if (canonical !== undefined) {
    head.links = [{ rel: "canonical", href: canonical }]
  }
  if (entry.structuredData !== undefined) {
    head.scripts = entry.structuredData.map((data) => ({
      type: "application/ld+json",
      // A "<" written as it is could end the script early. The gate's `headTags`
      // writes this text as it is, so the escape stays here.
      children: JSON.stringify(data).replaceAll("<", "\\u003c"),
    }))
  }
  return head
}

/** The `head` of a page with a fixed address. */
export function pageHead(path: SeoPath): SeoHead {
  return seoHead(SEO_PAGES[path])
}

/** What an address is, as far as its metadata goes. */
export type SeoMatch =
  | { kind: "page"; entry: SeoEntry }
  /** A course's public page. Its entry needs the course: `courseSeo`. */
  | { kind: "course"; courseId: string }
  | { kind: "notFound" }

/**
 * The page at a path, the way the router matches one: any letter case, with or
 * without a slash at the end. `seo.test.ts` checks it against the route files.
 */
export function seoForPath(pathname: string): SeoMatch {
  const path = pathname.replace(/\/+$/, "") || "/"
  const fixed = Object.values(SEO_PAGES).find(
    (entry) => entry.path === path.toLowerCase()
  )
  if (fixed !== undefined) return { kind: "page", entry: fixed }

  const [, section, id, ...rest] = path.split("/")
  if (id === undefined || id === "" || rest.length > 0) {
    return { kind: "notFound" }
  }
  switch (section?.toLowerCase()) {
    case "courses":
      return { kind: "course", courseId: id }
    case "study":
      return { kind: "page", entry: studySeo(id) }
    case "first-words":
      return { kind: "page", entry: firstWordsSeo(id) }
    case "settings":
      // The course's name needs a session to read, so the page's own head adds it.
      return {
        kind: "page",
        entry: { ...SEO_PAGES["/settings"], path: `/settings/${id}` },
      }
    default:
      return { kind: "notFound" }
  }
}
