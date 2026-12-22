// The one metadata table (#212, docs/seo.md): each page's title, description and whether search may list it.
// No React and no `@/` import, so code outside the web app can read the same table.

import { BRAND } from "@workspace/schemas/brand"

/** The one address that serves pages. `http://` and `www.` redirect to it. */
export const SITE_ORIGIN = "https://lingoblack.com"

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
}

/** What a TanStack Router route's `head` returns. */
type SeoHead = {
  meta: Array<
    | { title: string }
    | { name: string; content: string }
    | { property: string; content: string }
  >
  links?: Array<{ rel: string; href: string }>
}

const comingSoon = "This page is coming soon."

/**
 * Every page with a fixed address. A course's pages come from the functions
 * below. A page that isn't built yet has no entry: it gets one when it ships.
 */
export const SEO_PAGES = {
  "/": {
    path: "/",
    title: `Learn Vocab with Mnemonics & Spaced Repetition · ${BRAND.name}`,
    description: `${BRAND.name} pairs every new word with a memory hook, then brings it back with spaced repetition before you forget. Browse courses, no account needed.`,
    indexable: true,
  },
  "/courses": {
    path: "/courses",
    title: `Vocabulary Courses with Mnemonics · ${BRAND.name}`,
    description:
      "Pick a vocabulary course and see its first words before you sign up. Every word comes with a mnemonic story and spaced repetition reviews.",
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
  // One-line placeholders, out of the index until each is written.
  "/about": {
    path: "/about",
    title: `About · ${BRAND.name}`,
    description: `Who builds ${BRAND.name} and why. ${comingSoon}`,
    indexable: false,
  },
  "/pricing": {
    path: "/pricing",
    title: `Pricing · ${BRAND.name}`,
    description: `What ${BRAND.name} costs. ${comingSoon}`,
    indexable: false,
  },
  "/blog": {
    path: "/blog",
    title: `Blog · ${BRAND.name}`,
    description: `Guides on mnemonics and spaced repetition from ${BRAND.name}. ${comingSoon}`,
    indexable: false,
  },
  "/community": {
    path: "/community",
    title: `Community · ${BRAND.name}`,
    description: `Where ${BRAND.name} learners meet. ${comingSoon}`,
    indexable: false,
  },
  "/contact": {
    path: "/contact",
    title: `Contact · ${BRAND.name}`,
    description: `How to reach the person who builds ${BRAND.name}. ${comingSoon}`,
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
  courseWords:
    "{count} words, each with a mnemonic and spaced repetition reviews.",
  studyTitle: `Study · ${BRAND.name}`,
  studyDescription: `A ${BRAND.name} study session.`,
  courseSettingsTitle: `Course settings: {course} · ${BRAND.name}`,
  courseSettingsDescription: `How ${BRAND.name} teaches and reviews one course.`,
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
  return {
    path: `/courses/${course.courseId}`,
    title: fill(messages.courseTitle, {
      course: course.title,
      language: languageLabel(course.learningLanguage),
    }),
    description:
      full.length <= DESCRIPTION_MAX
        ? full
        : shortened(course.description, DESCRIPTION_MAX),
    indexable: true,
  }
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
  return canonical === undefined
    ? { meta }
    : { meta, links: [{ rel: "canonical", href: canonical }] }
}

/** The `head` of a page with a fixed address. */
export function pageHead(path: SeoPath): SeoHead {
  return seoHead(SEO_PAGES[path])
}
