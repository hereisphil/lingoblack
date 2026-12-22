import { describe, expect, it } from "vitest"
import { BRAND } from "@workspace/schemas/brand"

import indexHtml from "../../index.html?raw"
import {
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
  seoHead,
  studySeo,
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
    expect(courseSeo(french)).toEqual({
      path: "/courses/french-starter",
      title: `French Starter: French Vocab with Mnemonics · ${BRAND.name}`,
      description:
        "Your first French words: people, food, home, getting around, and the verbs to use them. 128 words, each with a mnemonic and spaced repetition reviews.",
      indexable: true,
    })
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

  it("gives a screen with no address no canonical", () => {
    const head = seoHead(NOT_FOUND_SEO)

    expect(head.links).toBeUndefined()
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex" })
    expect(JSON.stringify(head)).not.toContain("og:url")
  })
})
