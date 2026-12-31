// Tells the IndexNow search engines (Bing, and the engines it shares with)
// which pages to crawl again (#212, docs/seo.md, Stage 4). production.yml runs
// it after a deploy, with the commits before and after: it sends the sitemap's
// pages only when the deploy changed a file a public page is made from, because
// IndexNow asks not to be sent pages that didn't change. By hand,
// `bun run indexnow` sends every page in the sitemap, and
// `bun run indexnow /courses/french-starter` sends the pages named.
// INDEXNOW_DRY_RUN=1 prints what would be sent and sends nothing.
// It needs no secret and no dependencies: the key is a public file on the site.
import { execFileSync } from "node:child_process"

/** The same origin as `SITE_ORIGIN` in apps/web/src/lib/seo.ts. indexnow.test.ts compares the two. */
export const ORIGIN = "https://lingoblack.com"
/** Served from apps/web/public. At the site's root, so it covers every page. */
export const KEY_PATH = "/indexnow-key.txt"
const ENDPOINT = "https://api.indexnow.org/indexnow"

/** IndexNow's rule for a key: 8 to 128 letters, digits and dashes. */
export const KEY_FORMAT = /^[A-Za-z0-9-]{8,128}$/

/** Folders whose files decide what a public page says, in its tags or on the screen. */
const PAGE_SOURCES = [
  "apps/web/",
  "apps/gate/src/",
  "packages/core/",
  "packages/schemas/",
  "packages/ui/",
]
/** Inside those folders, but never part of a page. */
const NOT_A_PAGE = [
  /^apps\/web\/e2e\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /\.md$/,
]

/** Whether any of these changed files can change what a public page shows. */
export function changesPages(files: readonly string[]): boolean {
  return files.some(
    (file) =>
      PAGE_SOURCES.some((folder) => file.startsWith(folder)) &&
      !NOT_A_PAGE.some((pattern) => pattern.test(file))
  )
}

/** Every `<loc>` in a sitemap, in order. */
export function sitemapUrls(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) =>
    match[1]!.replaceAll("&amp;", "&")
  )
}

/** A path given by hand, as an address on the site. Anything else is refused. */
export function pageUrl(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error(`"${path}" is not a path on ${ORIGIN}. Start it with "/".`)
  }
  return new URL(path, ORIGIN).href
}

/** The body IndexNow takes for a set of pages on one host. */
export function requestBody(
  key: string,
  urls: readonly string[]
): { host: string; key: string; keyLocation: string; urlList: string[] } {
  return {
    host: new URL(ORIGIN).host,
    key,
    keyLocation: `${ORIGIN}${KEY_PATH}`,
    urlList: [...urls],
  }
}

/** A full commit id, and not the row of zeros GitHub sends for a new branch. */
function isCommit(id: string): boolean {
  return /^[0-9a-f]{40}$/.test(id) && !/^0+$/.test(id)
}

/** The files that differ between two commits. The checkout is shallow, so the older one is fetched first. */
function changedFiles(before: string, after: string): string[] {
  execFileSync("git", ["fetch", "--quiet", "--depth=1", "origin", before])
  return execFileSync("git", ["diff", "--name-only", before, after], {
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => file !== "")
}

async function read(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`)
  return response.text()
}

async function main(): Promise<void> {
  // Checked before anything is fetched.
  const given = process.argv.slice(2).map(pageUrl)
  const before = process.env.INDEXNOW_BEFORE ?? ""
  const after = process.env.INDEXNOW_AFTER ?? "HEAD"

  if (given.length === 0 && isCommit(before)) {
    let files: string[] | null = null
    try {
      files = changedFiles(before, after)
    } catch {
      console.log(
        "The deploy's changed files could not be read, so every page is sent."
      )
    }
    if (files !== null && !changesPages(files)) {
      console.log(
        `None of the ${files.length} changed files is part of a public page, so nothing was sent to IndexNow.`
      )
      return
    }
  }

  const key = (await read(`${ORIGIN}${KEY_PATH}`)).trim()
  if (!KEY_FORMAT.test(key)) {
    throw new Error(`${ORIGIN}${KEY_PATH} does not hold an IndexNow key.`)
  }
  const urls =
    given.length > 0 ? given : sitemapUrls(await read(`${ORIGIN}/sitemap.xml`))
  if (urls.length === 0) throw new Error("The sitemap lists no pages.")
  const body = requestBody(key, urls)

  if (process.env.INDEXNOW_DRY_RUN === "1") {
    console.log(`Dry run. This would be sent to ${ENDPOINT}:`)
    console.log(JSON.stringify(body, null, 2))
    return
  }

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  // 200 is received. 202 is received, with the key still to be checked.
  if (response.status !== 200 && response.status !== 202) {
    throw new Error(
      `IndexNow answered ${response.status} for ${urls.length} pages. 403 means the key file was not accepted, 422 that a page is not on this host or was sent unchanged, 429 that it was asked too often.`
    )
  }
  console.log(
    `IndexNow answered ${response.status} for ${urls.length} pages:\n${urls.join("\n")}`
  )
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    // An annotation on the workflow run. The deploy itself is already done.
    console.log(
      process.env.GITHUB_ACTIONS === "true" ? `::warning::${message}` : message
    )
    process.exit(1)
  })
}
