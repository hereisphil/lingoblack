import { cpSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createTestHarness, type TestHarness } from "wrangler"

import {
  COURSE_NOT_FOUND_SEO,
  NOT_FOUND_SEO,
  SEO_PAGES,
  SITE_ORIGIN,
  courseSeo,
} from "../../web/src/lib/seo"
import wranglerConfig from "../wrangler.jsonc?raw"
import { headTags } from "./pages"
import { SECURITY_HEADERS } from "./security-headers"

// Pages as the gate sends them (#212), run for real in the local Workers
// runtime: HTMLRewriter, the cache and a service binding exist only there.
// The files are apps/web/public plus the app's own index.html, so no build is
// needed. The API is src/fixtures/catalog-api.ts.

const production = JSON.parse(wranglerConfig.replace(/^\s*\/\/.*$/gm, "")) as {
  compatibility_date: string
  assets: {
    run_worker_first: string[]
    not_found_handling: "single-page-application"
  }
}

const site = mkdtempSync(join(tmpdir(), "lingoblack-gate-pages-"))
cpSync("../web/public", site, { recursive: true })
cpSync("../web/index.html", join(site, "index.html"))
// What a search engine's ownership file is: a small HTML file of its own.
cpSync("./src/fixtures/ownership.html", join(site, "ownership-check.html"))

function gate(name: string, environment: string): TestHarness {
  return createTestHarness({
    workers: [
      {
        config: {
          name,
          main: "./src/index.ts",
          compatibility_date: production.compatibility_date,
          vars: { ENVIRONMENT: environment },
          services: [{ binding: "API", service: `${name}-api` }],
          assets: {
            directory: site,
            binding: "ASSETS",
            not_found_handling: production.assets.not_found_handling,
            run_worker_first: production.assets.run_worker_first,
          },
        },
      },
      {
        config: {
          name: `${name}-api`,
          main: "./src/fixtures/catalog-api.ts",
          compatibility_date: production.compatibility_date,
        },
      },
    ],
  })
}

type Answer = {
  status: number
  headers: { get(name: string): string | null }
  body: string
}

/** The answer for `path`, with its body read, so closing the server never waits on it. */
async function get(
  from: TestHarness,
  path: string,
  init?: { method?: string; headers?: Record<string, string> }
): Promise<Answer> {
  const res = await from.fetch(path, init)
  return { status: res.status, headers: res.headers, body: await res.text() }
}

function tag(html: string, pattern: RegExp): string[] {
  return [...html.matchAll(pattern)].map((match) => match[1] ?? "")
}

/** What a reader without JavaScript finds in a page's `<head>`. */
function read(html: string): {
  titles: string[]
  descriptions: string[]
  canonicals: string[]
  robots: string[]
  ogTitles: string[]
  ogDescriptions: string[]
  ogUrls: string[]
  jsonLd: unknown[]
} {
  const unescaped = (text: string): string =>
    text
      .replaceAll("&quot;", '"')
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&")
  const meta = (attribute: string, name: string): string[] =>
    tag(
      html,
      new RegExp(`<meta ${attribute}="${name}" content="([^"]*)"`, "g")
    ).map(unescaped)
  return {
    titles: tag(html, /<title>([^<]*)<\/title>/g).map((title) =>
      unescaped(title.trim())
    ),
    descriptions: meta("name", "description"),
    canonicals: tag(html, /<link rel="canonical" href="([^"]*)"/g),
    robots: meta("name", "robots"),
    ogTitles: meta("property", "og:title"),
    ogDescriptions: meta("property", "og:description"),
    ogUrls: meta("property", "og:url"),
    jsonLd: tag(
      html,
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
    ).map((json) => JSON.parse(json) as unknown),
  }
}

function expectSecured(answer: Answer): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(answer.headers.get(name), name).toBe(value)
  }
}

const french = courseSeo({
  courseId: "french-starter",
  title: "French Starter",
  learningLanguage: "fr",
  description:
    "Your first French words: people, food, home, getting around, and the verbs to use them.",
  wordCount: 128,
  sampleWords: [
    { term: "bonjour", answers: ["hello", "good morning"] },
    { term: "</script><b>merci", answers: ["thank you"] },
  ],
})

const server = gate("lingoblack-gate-pages-test", "production")

beforeAll(async () => {
  await server.listen()
}, 60_000)

afterAll(async () => {
  await server.close()
  rmSync(site, { recursive: true, force: true })
})

describe("a page's tags, in the HTML itself", () => {
  const pages = Object.values(SEO_PAGES)

  it.each(pages.map((entry) => [entry.path, entry] as const))(
    "%s carries its own title, description and link preview",
    async (path, entry) => {
      const answer = await get(server, path)
      const head = read(answer.body)

      expect(answer.status).toBe(200)
      expect(head.titles).toEqual([entry.title])
      expect(head.descriptions).toEqual([entry.description])
      expect(head.canonicals).toEqual([SITE_ORIGIN + path])
      expect(head.ogTitles).toEqual([entry.title])
      expect(head.ogDescriptions).toEqual([entry.description])
      expect(head.ogUrls).toEqual([SITE_ORIGIN + path])
      expect(head.robots).toEqual(entry.indexable ? [] : ["noindex"])
      expectSecured(answer)
    }
  )

  it("gives every page a different title and description", async () => {
    const heads = await Promise.all(
      pages.map(async (entry) => read((await get(server, entry.path)).body))
    )

    expect(new Set(heads.map((head) => head.titles[0])).size).toBe(pages.length)
    expect(new Set(heads.map((head) => head.descriptions[0])).size).toBe(
      pages.length
    )
  })

  it("still sends the app: its root, its theme script and the site-wide tags", async () => {
    const { body } = await get(server, "/courses")

    expect(body).toContain('<div id="root"></div>')
    expect(body).toContain('localStorage.getItem("theme")')
    expect(body).toContain('<meta property="og:site_name" content="LingoBlack"')
    expect(body).toContain('<meta name="twitter:card"')
  })

  it("keeps a query string out of the canonical", async () => {
    const head = read(
      (await get(server, "/courses?language=fr&utm_source=x&invite=abc")).body
    )

    expect(head.canonicals).toEqual([`${SITE_ORIGIN}/courses`])
    expect(head.ogUrls).toEqual([`${SITE_ORIGIN}/courses`])
  })

  it("names the site and the organization on the home page only", async () => {
    const home = read((await get(server, "/")).body)
    const courses = read((await get(server, "/courses")).body)

    expect(home.jsonLd).toEqual(SEO_PAGES["/"].structuredData)
    expect(courses.jsonLd).toEqual([])
  })

  it("marks every tag it writes, so the app can take them out as it starts", async () => {
    const { body } = await get(server, "/")
    const written = tag(body, /<(meta|link|script)[^>]*data-first-response/g)

    // Description, three link preview tags, the canonical and two JSON-LD scripts.
    expect(written).toHaveLength(7)
  })

  it("writes no executable script: only the theme script and the JSON-LD data", async () => {
    const { body } = await get(server, "/courses/french-starter")
    const inline = tag(body, /<script(?![^>]*\bsrc=)([^>]*)>/g)

    expect(
      inline.filter((attributes) => !attributes.includes("ld+json"))
    ).toHaveLength(1)
  })
})

describe("a course page", () => {
  it("takes its tags from the course, through the API", async () => {
    const answer = await get(server, "/courses/french-starter")
    const head = read(answer.body)

    expect(answer.status).toBe(200)
    expect(head.titles).toEqual([french.title])
    expect(head.descriptions).toEqual([french.description])
    expect(head.canonicals).toEqual([`${SITE_ORIGIN}/courses/french-starter`])
    expect(head.robots).toEqual([])
  })

  it("says where it sits and offers its sample words as flashcards, even when a word holds markup", async () => {
    const { body } = await get(server, "/courses/french-starter")

    expect(read(body).jsonLd).toEqual(french.structuredData)
    expect(body).not.toContain("<b>merci")
  })

  it("answers 404 for a course that doesn't exist, and still sends the app", async () => {
    const answer = await get(server, "/courses/no-such-course")
    const head = read(answer.body)

    expect(answer.status).toBe(404)
    expect(head.titles).toEqual([COURSE_NOT_FOUND_SEO.title])
    expect(head.robots).toEqual(["noindex"])
    expect(head.canonicals).toEqual([])
    expect(answer.body).toContain('<div id="root"></div>')
    expect(answer.headers.get("Cache-Control")).toBe("no-store")
    expectSecured(answer)
  })

  it("answers 503, try again later, when the API can't say", async () => {
    const answer = await get(server, "/courses/broken")

    expect(answer.status).toBe(503)
    expect(answer.headers.get("Retry-After")).toBe("60")
    expect(answer.body).toContain('<div id="root"></div>')
    expect(read(answer.body).robots).toEqual(["noindex"])
  })

  it("asks the API once for a course, however many visitors open it", async () => {
    await get(server, "/courses/spanish-starter")
    await get(server, "/courses/spanish-starter")
    await get(server, "/courses/spanish-starter/")
    await get(server, "/courses/asked-twice")
    await get(server, "/courses/asked-twice")
    // An answer that failed is never kept.
    await get(server, "/courses/broken")
    await get(server, "/courses/broken")

    const lookups = JSON.parse(
      (await get(server, "/api/test/lookups")).body
    ) as Record<string, number>

    expect(lookups["spanish-starter"]).toBe(1)
    expect(lookups["asked-twice"]).toBe(1)
    expect(lookups.broken).toBeGreaterThan(1)
  })

  it("asks as a visitor: the address for the rate limit, and no cookie or password", async () => {
    await get(server, "/courses/asked-as-a-visitor", {
      headers: {
        Cookie: "session=abc",
        Authorization: "Basic abc",
        "CF-Connecting-IP": "203.0.113.7",
      },
    })
    const sent = JSON.parse(
      (await get(server, "/api/test/last-lookup")).body
    ) as Record<string, string>

    expect(sent["cf-connecting-ip"]).toBe("203.0.113.7")
    expect(sent.cookie).toBeUndefined()
    expect(sent.authorization).toBeUndefined()
  })
})

describe("an address with no page", () => {
  it.each(["/this-page-does-not-exist", "/courses/a/b", "/wp-login.php"])(
    "answers 404 for %s, and still sends the app",
    async (path) => {
      const answer = await get(server, path)
      const head = read(answer.body)

      expect(answer.status).toBe(404)
      expect(head.titles).toEqual([NOT_FOUND_SEO.title])
      expect(head.robots).toEqual(["noindex"])
      expect(head.canonicals).toEqual([])
      expect(answer.body).toContain('<div id="root"></div>')
      expect(answer.headers.get("X-Robots-Tag")).toBe("noindex")
      expectSecured(answer)
    }
  )

  it("answers 200 for a page whatever its case or last slash, as the router does", async () => {
    expect((await get(server, "/Courses/")).status).toBe(200)
    expect((await get(server, "/privacy/")).status).toBe(200)
  })

  it("sends an HTML file of its own as it is, at its exact address", async () => {
    const answer = await get(server, "/ownership-check.html")

    expect(answer.status).toBe(200)
    expect(answer.body).toBe("ownership-check: a file of its own\n")
    expectSecured(answer)
  })

  it("answers 404 for an HTML file that isn't there", async () => {
    expect((await get(server, "/no-such-file.html")).status).toBe(404)
  })

  it("answers a HEAD like a GET, with no body", async () => {
    const found = await get(server, "/courses", { method: "HEAD" })
    const missing = await get(server, "/nope", { method: "HEAD" })

    expect([found.status, found.body]).toEqual([200, ""])
    expect([missing.status, missing.body]).toEqual([404, ""])
  })
})

describe("/sitemap.xml", () => {
  it("lists the pages search may show and every published course, and nothing else", async () => {
    const answer = await get(server, "/sitemap.xml")

    expect(answer.status).toBe(200)
    expect(answer.headers.get("Content-Type")).toBe(
      "application/xml; charset=utf-8"
    )
    expect(tag(answer.body, /<loc>([^<]*)<\/loc>/g)).toEqual([
      `${SITE_ORIGIN}/`,
      `${SITE_ORIGIN}/courses`,
      `${SITE_ORIGIN}/signin`,
      `${SITE_ORIGIN}/privacy`,
      `${SITE_ORIGIN}/terms`,
      `${SITE_ORIGIN}/code-of-conduct`,
      `${SITE_ORIGIN}/about`,
      `${SITE_ORIGIN}/contact`,
      `${SITE_ORIGIN}/alternatives/memrise`,
      `${SITE_ORIGIN}/alternatives/anki`,
      `${SITE_ORIGIN}/blog`,
      `${SITE_ORIGIN}/blog/how-to-remember-spanish-words`,
      `${SITE_ORIGIN}/blog/how-to-remember-french-words`,
      `${SITE_ORIGIN}/blog/fsrs-explained`,
      `${SITE_ORIGIN}/courses/french-starter`,
      `${SITE_ORIGIN}/courses/spanish-starter`,
    ])
    expectSecured(answer)
  })

  it("tells the API who is asking, so each visitor has a limit of their own", async () => {
    await get(server, "/sitemap.xml", {
      headers: { Cookie: "session=abc", "CF-Connecting-IP": "203.0.113.9" },
    })
    const sent = JSON.parse(
      (await get(server, "/api/test/last-lookup")).body
    ) as Record<string, string>

    expect(sent["cf-connecting-ip"]).toBe("203.0.113.9")
    expect(sent.cookie).toBeUndefined()
  })

  it("has no priority or changefreq, and no lastmod it can't stand behind", async () => {
    const { body } = await get(server, "/sitemap.xml")

    expect(body).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset /)
    expect(body).not.toMatch(/<(priority|changefreq|lastmod)>/)
  })
})

describe("/api/*", () => {
  it("is marked noindex, whatever the API answers", async () => {
    const found = await get(server, "/api/catalog")
    const missing = await get(server, "/api/nothing")

    expect(found.headers.get("X-Robots-Tag")).toBe("noindex")
    expect(missing.headers.get("X-Robots-Tag")).toBe("noindex")
    expect(found.headers.get("Cache-Control")).toBe("no-store")
    expectSecured(found)
  })
})

// Staging runs the gate for every path, and its password comes first.
describe("staging, without its password", () => {
  const closed = gate("lingoblack-gate-pages-closed-test", "staging")

  beforeAll(async () => {
    await closed.listen()
  }, 60_000)

  afterAll(async () => {
    await closed.close()
  })

  it.each([
    "/",
    "/courses/french-starter",
    "/sitemap.xml",
    "/this-page-does-not-exist",
    "/ownership-check.html",
    "/api/catalog",
  ])("answers 401 for %s, and writes no page", async (path) => {
    const answer = await get(closed, path)

    expect(answer.status).toBe(401)
    expect(answer.body).not.toContain("<title>")
    expectSecured(answer)
  })
})

describe("the tags, as text", () => {
  it("escapes what a course's own words could break", () => {
    const { title, html } = headTags({
      path: "/courses/x",
      title: 'Tom & "Jerry" <b>',
      description: 'A "quoted" <description> & more',
      indexable: true,
      structuredData: [{ name: "</script><script>alert(1)</script>" }],
    })

    expect(title).toBe('Tom & "Jerry" <b>')
    expect(html).toContain(
      'content="A &quot;quoted&quot; &lt;description&gt; &amp; more"'
    )
    expect(html).not.toContain("</script><script>")
    expect(html).toContain("\\u003c/script>")
  })
})
