import { describe, expect, it } from "vitest"
import { BRAND } from "@workspace/schemas/brand"

import indexHtml from "../../index.html?raw"
import agentsGuide from "../../../../AGENTS.md?raw"
import readme from "../../../../README.md?raw"
import aeoPlan from "../../../../docs/aeo.md?raw"
import {
  BRAND_DESCRIPTION,
  COURSE_FALLBACK_SEO,
  COURSE_NOT_FOUND_SEO,
  DESCRIPTION_MAX,
  NOT_FOUND_SEO,
  SEO_PAGES,
  SITE_ORIGIN,
  TITLE_MAX,
  canonicalUrl,
  courseSeo,
  courseSettingsSeo,
  pageHead,
  seoForPath,
  seoHead,
  studySeo,
  firstWordsSeo,
  type SeoEntry,
} from "./seo"

/** Every route file's source, by path. Layouts and component folders have no page. */
const routeFiles = Object.entries(
  import.meta.glob<string>("../routes/**/*.tsx", {
    query: "?raw",
    import: "default",
    eager: true,
  })
).filter(
  ([file]) =>
    !file.includes("/-components/") && !/\/_{1,2}[a-z]+\.tsx$/.test(file)
)

/** A route file's address: "../routes/_marketing/about.tsx" is "/about". */
function addressOf(file: string): string {
  const path = file
    .replace("../routes", "")
    .replace(/\.tsx$/, "")
    .replace(/\/_[a-z]+(?=\/)/g, "")
    .replace(/_(?=[/.])/g, "")
    .replaceAll(".", "/")
    .replace(/\/index$/, "")
  return path === "" ? "/" : path
}

const french = {
  courseId: "french-starter",
  title: "French Starter",
  learningLanguage: "fr",
  description:
    "Your first French words: people, food, home, getting around, and the verbs to use them.",
  wordCount: 128,
}
const spanish = {
  courseId: "spanish-starter",
  title: "Spanish Starter",
  learningLanguage: "es",
  description:
    "Your first Spanish words: people, food, home, getting around, and the verbs to use them.",
  wordCount: 130,
}

/** Every entry a visitor can be shown, the two starter courses included. */
const entries: SeoEntry[] = [
  ...Object.values(SEO_PAGES),
  NOT_FOUND_SEO,
  COURSE_NOT_FOUND_SEO,
  COURSE_FALLBACK_SEO,
  courseSeo(french),
  courseSeo(spanish),
  studySeo("french-starter"),
  firstWordsSeo("french-starter"),
  courseSettingsSeo("french-starter", "French Starter"),
]

describe("the routes", () => {
  it("finds the route files", () => {
    expect(routeFiles.length).toBeGreaterThan(20)
  })

  it.each(routeFiles)("%s takes its head from the table", (_file, source) => {
    expect(source).toMatch(/^ {2}head: /m)
    expect(source).toContain('from "@/lib/seo"')
    // A title typed into a route would be a second place to keep one.
    expect(source).not.toContain("· ${BRAND.name}")
  })

  it("has an entry for every page with a fixed address, and no entry for a page that isn't built", () => {
    const fixed = routeFiles
      .map(([file]) => addressOf(file))
      .filter((address) => !address.includes("$"))
      .sort()

    expect(Object.keys(SEO_PAGES).sort()).toEqual(fixed)
  })

  it("finds every route file's page by its address, so the gate never answers 404 for one", () => {
    for (const [file] of routeFiles) {
      const address = addressOf(file).replace("/$courseId", "/french-starter")
      const found = seoForPath(address).kind !== "notFound"

      // `$.tsx` is the not-found screen itself.
      expect(found, file).toBe(address !== "/$")
    }
  })

  it("matches an address as the router does: any case, with or without a last slash", () => {
    expect(seoForPath("/Courses/")).toEqual({
      kind: "page",
      entry: SEO_PAGES["/courses"],
    })
    expect(seoForPath("/courses/French-Starter")).toEqual({
      kind: "course",
      courseId: "French-Starter",
    })
    expect(seoForPath("/study/french-starter")).toMatchObject({
      kind: "page",
      entry: { path: "/study/french-starter", indexable: false },
    })
    expect(seoForPath("/settings/french-starter")).toMatchObject({
      kind: "page",
      entry: { path: "/settings/french-starter", indexable: false },
    })
    // A visitor's first words (#386): a session, never a page to find in a search.
    expect(seoForPath("/first-words/french-starter")).toMatchObject({
      kind: "page",
      entry: { path: "/first-words/french-starter", indexable: false },
    })
  })

  it.each([
    "/nothing/here",
    "/courses/french-starter/extra",
    "/blog/no-such-guide",
    "/alternatives",
    "/wp-login.php",
  ])("finds no page at %s", (path) => {
    expect(seoForPath(path)).toEqual({ kind: "notFound" })
  })

  it("keys every entry by its own path", () => {
    for (const [key, entry] of Object.entries(SEO_PAGES)) {
      expect(entry.path).toBe(key)
    }
  })
})

describe("the copy", () => {
  it("gives every page its own title and description", () => {
    const titles = entries.map((entry) => entry.title)
    const descriptions = entries.map((entry) => entry.description)

    expect(new Set(titles).size).toBe(titles.length)
    expect(new Set(descriptions).size).toBe(descriptions.length)
  })

  it.each(entries.map((entry) => [entry.title, entry] as const))(
    "%s fits a search result",
    (_title, entry) => {
      expect(entry.title.length).toBeLessThanOrEqual(TITLE_MAX)
      expect(entry.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
    }
  )

  it("ends every title with the brand, and uses no em dash", () => {
    const emDash = String.fromCharCode(0x2014)
    for (const entry of entries) {
      expect(entry.title.endsWith(` · ${BRAND.name}`), entry.title).toBe(true)
      expect(entry.title + entry.description).not.toContain(emDash)
    }
  })

  it("lists only the pages meant for search", () => {
    const indexable = Object.values(SEO_PAGES)
      .filter((entry) => entry.indexable)
      .map((entry) => entry.path)

    expect(indexable).toEqual([
      "/",
      "/courses",
      "/signin",
      "/privacy",
      "/terms",
      "/code-of-conduct",
      "/about",
      "/contact",
      "/alternatives/memrise",
      "/alternatives/anki",
      "/blog",
      "/blog/how-to-remember-spanish-words",
      "/blog/how-to-remember-french-words",
      "/blog/fsrs-explained",
    ])
  })

  it("is the title index.html ships, so a page reads right before its route loads", () => {
    const shipped = /<title>([^<]*)<\/title>/.exec(indexHtml)?.[1]

    expect(shipped?.trim().replaceAll("&amp;", "&")).toBe(SEO_PAGES["/"].title)
  })

  it("never puts noindex in index.html, where no route could take it back", () => {
    expect(indexHtml).not.toContain("noindex")
  })
})

describe("a course page", () => {
  it("fills the template with the course's language and word count", () => {
    expect(courseSeo(french)).toMatchObject({
      path: "/courses/french-starter",
      title: `French Starter: French Vocab with Mnemonics · ${BRAND.name}`,
      description:
        "Your first French words: people, food, home, getting around, and the verbs to use them. 128 words, with mnemonics and spaced repetition reviews.",
      indexable: true,
    })
  })

  it("says where the page sits, and offers its sample words as flashcards", () => {
    const { structuredData } = courseSeo({
      ...french,
      sampleWords: [
        { term: "bonjour", answers: ["hello", "good morning"] },
        { term: "merci", answers: ["thank you"] },
      ],
    })

    expect(structuredData).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Courses",
            item: `${SITE_ORIGIN}/courses`,
          },
          { "@type": "ListItem", position: 2, name: "French Starter" },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "Quiz",
        about: { "@type": "Thing", name: "French vocabulary" },
        hasPart: [
          {
            "@type": "Question",
            eduQuestionType: "Flashcard",
            text: "bonjour",
            acceptedAnswer: { "@type": "Answer", text: "hello" },
          },
          {
            "@type": "Question",
            eduQuestionType: "Flashcard",
            text: "merci",
            acceptedAnswer: { "@type": "Answer", text: "thank you" },
          },
        ],
      },
    ])
  })

  it("offers no flashcards for a course with no sample words", () => {
    const types = courseSeo(french).structuredData?.map((data) => data["@type"])

    expect(types).toEqual(["BreadcrumbList"])
  })

  it("drops the word count before it cuts a long description, and cuts at a word", () => {
    const long = `${"A long course description that runs on. ".repeat(4)}It ends here.`
    const { description } = courseSeo({ ...french, description: long })

    expect(description).not.toContain("128 words")
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
    expect(long.startsWith(`${description} `)).toBe(true)
  })

  it("keeps a learner's own pages out of the index", () => {
    expect(studySeo("french-starter")).toMatchObject({
      path: "/study/french-starter",
      indexable: false,
    })
    expect(courseSettingsSeo("french-starter", "French Starter")).toMatchObject(
      {
        path: "/settings/french-starter",
        title: `Course settings: French Starter · ${BRAND.name}`,
        indexable: false,
      }
    )
  })
})

describe("the head", () => {
  it("builds the canonical from the path alone, so a query string can't reach it", () => {
    expect(canonicalUrl("/")).toBe(`${SITE_ORIGIN}/`)
    expect(canonicalUrl("/courses")).toBe(`${SITE_ORIGIN}/courses`)
    expect(canonicalUrl("")).toBeUndefined()
  })

  it("names the page, its canonical and its link preview", () => {
    const { title, description } = SEO_PAGES["/courses"]

    expect(pageHead("/courses")).toEqual({
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: `${SITE_ORIGIN}/courses` },
      ],
      links: [{ rel: "canonical", href: `${SITE_ORIGIN}/courses` }],
    })
  })

  it("adds noindex to a page that stays out of search", () => {
    expect(pageHead("/dashboard").meta).toContainEqual({
      name: "robots",
      content: "noindex",
    })
    expect(pageHead("/").meta).not.toContainEqual({
      name: "robots",
      content: "noindex",
    })
  })

  it("carries the home page's site name and organization as JSON-LD, and no other page's", () => {
    const scripts = (path: "/" | "/courses"): unknown[] =>
      (pageHead(path).scripts ?? []).map(
        (script) => JSON.parse(script.children) as unknown
      )

    expect(scripts("/")).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: BRAND.name,
        url: `${SITE_ORIGIN}/`,
      },
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: BRAND.name,
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
      },
    ])
    expect(scripts("/courses")).toEqual([])
  })

  it("gives a screen with no address no canonical", () => {
    const head = seoHead(NOT_FOUND_SEO)

    expect(head.links).toBeUndefined()
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex" })
    expect(JSON.stringify(head)).not.toContain("og:url")
  })
})

/** Markdown as a reader sees it: no bold marks, a link as its text, one space between words. */
function plainText(markdown: string): string {
  return markdown
    .replaceAll("**", "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
}

describe("the one description (docs/aeo.md)", () => {
  // The long one opens by saying the short one again, so a page that has both says it once.
  const [, ...restOfLong] = BRAND_DESCRIPTION.long.split(/(?<=\.) /)

  it("is written the same in the plan", () => {
    const plan = plainText(aeoPlan)
    expect(plan).toContain(BRAND_DESCRIPTION.short)
    expect(plan).toContain(BRAND_DESCRIPTION.long)
  })

  it("opens the README: the short one, then the rest of the long one", () => {
    const opening = plainText(readme.split("\n\n")[1] ?? "")
    expect(
      opening.startsWith(`${BRAND_DESCRIPTION.short} ${restOfLong.join(" ")}`),
      opening
    ).toBe(true)
  })

  it("is what AGENTS.md tells an agent to say", () => {
    expect(plainText(agentsGuide)).toContain(
      BRAND_DESCRIPTION.short.replace(/\.$/, "")
    )
  })

  it("promises nothing that isn't built (#187)", () => {
    const opening = plainText(readme.split("## Status")[0] ?? "")
    for (const text of [opening, ...Object.values(BRAND_DESCRIPTION)]) {
      expect(text).not.toMatch(/community mnemonic/i)
      expect(text).not.toMatch(/write and share/i)
    }
  })
})
