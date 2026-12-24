import {
  COURSE_FALLBACK_SEO,
  COURSE_NOT_FOUND_SEO,
  FIRST_RESPONSE_ATTRIBUTE,
  NOT_FOUND_SEO,
  SEO_PAGES,
  SITE_ORIGIN,
  courseSeo,
  seoForPath,
  seoHead,
  type CourseSeoInput,
  type SeoEntry,
} from "../../web/src/lib/seo"

/**
 * Pages, as the gate serves them (#212, docs/seo.md "Stage 2"). The body is
 * always the web app. What changes per address is the status, and the tags in
 * `<head>` that a reader without JavaScript needs: a link preview, Bing, an
 * AI crawler. They come from the web app's own table, so the two can't differ.
 */

/** How long the gate reuses a course's answer. An import shows within this. */
const COURSE_FOUND_SECONDS = 300
/** Shorter for "no such course": one may be published at any moment. */
const COURSE_MISSING_SECONDS = 60

type CourseLookup =
  | { status: "found"; course: CourseSeoInput }
  | { status: "missing" }
  /** The API failed or refused. Nothing is known about the course. */
  | { status: "unavailable" }

type Page = {
  status: 200 | 404 | 503
  entry: SeoEntry
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

/** JSON that can sit in a `<script>`: no `<`, so nothing in it can close the tag. */
/** An entry's tags as HTML, the same ones `seoHead` gives the page's route. */
export function headTags(entry: SeoEntry): { title: string; html: string } {
  const head = seoHead(entry)
  const mark = FIRST_RESPONSE_ATTRIBUTE
  let title = entry.title
  const tags: string[] = []
  for (const tag of head.meta) {
    if ("title" in tag) title = tag.title
    else if ("name" in tag) {
      tags.push(
        `<meta name="${escapeHtml(tag.name)}" content="${escapeHtml(tag.content)}" ${mark}>`
      )
    } else {
      tags.push(
        `<meta property="${escapeHtml(tag.property)}" content="${escapeHtml(tag.content)}" ${mark}>`
      )
    }
  }
  for (const link of head.links ?? []) {
    tags.push(
      `<link rel="${escapeHtml(link.rel)}" href="${escapeHtml(link.href)}" ${mark}>`
    )
  }
  for (const script of head.scripts ?? []) {
    tags.push(
      `<script type="${script.type}" ${mark}>${script.children}</script>`
    )
  }
  return { title, html: tags.join("") }
}

function isHtml(response: Response): boolean {
  return (response.headers.get("Content-Type") ?? "").startsWith("text/html")
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

/** What the template needs from `GET /api/catalog/:courseId`, or `null` if the answer isn't one. */
function courseFrom(body: unknown): CourseSeoInput | null {
  if (!isRecord(body)) return null
  const { courseId, title, learningLanguage, description, wordCount } = body
  if (
    typeof courseId !== "string" ||
    typeof title !== "string" ||
    typeof learningLanguage !== "string" ||
    typeof description !== "string" ||
    typeof wordCount !== "number"
  ) {
    return null
  }
  const words = Array.isArray(body.sampleWords) ? body.sampleWords : []
  const sampleWords = words.flatMap((word: unknown) => {
    if (!isRecord(word) || typeof word.term !== "string") return []
    const answers = Array.isArray(word.answers)
      ? word.answers.filter((answer) => typeof answer === "string")
      : []
    return [{ term: word.term, answers }]
  })
  return {
    courseId,
    title,
    learningLanguage,
    description,
    wordCount,
    sampleWords,
  }
}

/** Cloudflare's cache where this Worker runs. `null` in a runtime without one, such as a unit test. */
function edgeCache(): Cache | null {
  return typeof caches === "undefined" ? null : caches.default
}

/**
 * What the gate sends when it asks the public catalog itself: no cookie, and
 * the visitor's address, or every visitor would share one count in the API.
 */
function apiHeaders(request: Request): Headers {
  const headers = new Headers({ Accept: "application/json" })
  const address = request.headers.get("CF-Connecting-IP")
  if (address !== null) headers.set("CF-Connecting-IP", address)
  return headers
}

/**
 * The public catalog's answer for one course, asked as a visitor: no cookie,
 * so the answer is the same for everyone and safe to keep.
 */
async function lookUpCourse(
  request: Request,
  env: Env,
  courseId: string
): Promise<CourseLookup> {
  const api = env.API as Fetcher | undefined
  if (api === undefined) return { status: "unavailable" }

  const url = new URL(
    `/api/catalog/${encodeURIComponent(courseId)}`,
    request.url
  )
  // Its own address, so it never meets a browser's request or the API's `no-store`.
  const cacheKey = new Request(
    new URL(`/__gate/course/${encodeURIComponent(courseId)}`, request.url)
  )
  const cache = edgeCache()
  const kept = await cache?.match(cacheKey)
  if (kept !== undefined) return (await kept.json()) as CourseLookup

  const headers = apiHeaders(request)

  let lookup: CourseLookup
  try {
    const answer = await api.fetch(new Request(url, { headers }))
    if (answer.status === 404 || answer.status === 400) {
      lookup = { status: "missing" }
    } else {
      const course = answer.ok ? courseFrom(await answer.json()) : null
      lookup =
        course === null
          ? { status: "unavailable" }
          : { status: "found", course }
    }
  } catch {
    lookup = { status: "unavailable" }
  }

  if (lookup.status !== "unavailable") {
    const seconds =
      lookup.status === "found" ? COURSE_FOUND_SECONDS : COURSE_MISSING_SECONDS
    await cache?.put(
      cacheKey,
      Response.json(lookup, {
        headers: { "Cache-Control": `public, max-age=${seconds}` },
      })
    )
  }
  return lookup
}

async function pageFor(request: Request, env: Env): Promise<Page> {
  const match = seoForPath(new URL(request.url).pathname)
  if (match.kind === "notFound") return { status: 404, entry: NOT_FOUND_SEO }
  if (match.kind === "page") return { status: 200, entry: match.entry }

  const lookup = await lookUpCourse(request, env, match.courseId)
  switch (lookup.status) {
    case "found":
      return { status: 200, entry: courseSeo(lookup.course) }
    case "missing":
      return { status: 404, entry: COURSE_NOT_FOUND_SEO }
    case "unavailable":
      // "Try again later": a crawler keeps what it had, and the app still loads.
      return { status: 503, entry: COURSE_FALLBACK_SEO }
  }
}

/** The app's shell with one page's tags and status. */
function rewritten(shell: Response, page: Page): Response {
  const { title, html } = headTags(page.entry)
  const response = new HTMLRewriter()
    .on("title", {
      element(element) {
        element.setInnerContent(title)
      },
    })
    .on("head", {
      element(element) {
        element.append(html, { html: true })
      },
    })
    .transform(
      new Response(shell.body, { status: page.status, headers: shell.headers })
    )
  // The shell's validators describe index.html, not this page's tags.
  response.headers.delete("ETag")
  response.headers.delete("Last-Modified")
  if (page.status !== 200) {
    response.headers.set("Cache-Control", "no-store")
    response.headers.set("X-Robots-Tag", "noindex")
  }
  if (page.status === 503) response.headers.set("Retry-After", "60")
  return response
}

/** The app's shell, asked for fresh so it always comes with a body. */
function fetchShell(request: Request, env: Env): Promise<Response> {
  return env.ASSETS.fetch(new Request(new URL("/", request.url)))
}

function escapeXml(text: string): string {
  return escapeHtml(text).replaceAll("'", "&apos;")
}

/**
 * Every page search may list, and every published course. No `lastmod`: the
 * catalog doesn't say when a course was last imported (docs/seo.md, "sitemap.xml").
 */
async function sitemap(request: Request, env: Env): Promise<Response> {
  const paths: string[] = Object.values(SEO_PAGES)
    .filter((entry) => entry.indexable)
    .map((entry) => entry.path)

  const api = env.API as Fetcher | undefined
  let courses: unknown
  try {
    const answer = await api?.fetch(
      new Request(new URL("/api/catalog", request.url), {
        headers: apiHeaders(request),
      })
    )
    courses = answer?.ok === true ? await answer.json() : undefined
  } catch {
    courses = undefined
  }
  // Without the courses the sitemap would tell a crawler they are gone.
  if (!isRecord(courses) || !Array.isArray(courses.courses)) {
    return new Response(null, {
      status: 503,
      headers: { "Retry-After": "60", "Cache-Control": "no-store" },
    })
  }
  for (const course of courses.courses as unknown[]) {
    if (isRecord(course) && typeof course.courseId === "string") {
      paths.push(`/courses/${encodeURIComponent(course.courseId)}`)
    }
  }

  const urls = paths
    .map((path) => `  <url><loc>${escapeXml(SITE_ORIGIN + path)}</loc></url>`)
    .join("\n")
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    }
  )
}

/**
 * An address the app has no page for. It may still be a file: staging runs the
 * Worker for every path, and an HTML file of its own, such as a search
 * engine's ownership check, looks like a page until it is asked for.
 */
async function fileOrNotFound(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url)
  let file = await env.ASSETS.fetch(request)
  // Cloudflare sends /name.html on to /name. An ownership check asks for the exact address.
  const location = file.headers.get("Location")
  if (
    pathname.endsWith(".html") &&
    file.status >= 300 &&
    file.status < 400 &&
    location !== null
  ) {
    file = await env.ASSETS.fetch(new Request(new URL(location, request.url)))
  }
  if (!file.ok || !isHtml(file)) return file

  // HTML is either a file of its own or the app, sent for whatever isn't there.
  const shell = await fetchShell(request, env)
  if (file.headers.get("ETag") !== shell.headers.get("ETag")) return file
  return rewritten(shell, { status: 404, entry: NOT_FOUND_SEO })
}

/** Everything that isn't `/api/*`: a page, the sitemap, or a file the Worker was run for. */
export async function servePage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return env.ASSETS.fetch(request)
  }
  const { pathname } = new URL(request.url)
  if (pathname === "/sitemap.xml") return sitemap(request, env)
  if (seoForPath(pathname).kind === "notFound") {
    return fileOrNotFound(request, env)
  }

  const [shell, page] = await Promise.all([
    fetchShell(request, env),
    pageFor(request, env),
  ])
  // Anything but the app (an error from the assets side) passes as it is.
  if (!shell.ok || !isHtml(shell)) return shell
  return rewritten(shell, page)
}
