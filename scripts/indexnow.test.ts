// indexnow.ts: which deploys it speaks up for, and what it sends (#212). Run
// with `bun run test:workflows` at the repository root.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  changesPages,
  KEY_FORMAT,
  KEY_PATH,
  ORIGIN,
  pageUrl,
  requestBody,
  sitemapUrls,
} from "./indexnow"

const root = join(import.meta.dir, "..")
const script = join(import.meta.dir, "indexnow.ts")

test.each([
  ["a page's route", "apps/web/src/routes/about.tsx"],
  ["the metadata table", "apps/web/src/lib/seo.ts"],
  ["the link preview picture", "apps/web/public/og/default.png"],
  ["the tags the gate writes", "apps/gate/src/pages.ts"],
  ["a shared component", "packages/ui/src/components/button.tsx"],
  ["the brand name", "packages/schemas/src/brand.ts"],
])("a deploy that changes %s is sent", (_label, file) => {
  expect(changesPages(["bun.lock", file])).toBe(true)
})

test.each([
  ["nothing", []],
  [
    "the weekly dependency update",
    [
      "bun.lock",
      "apps/api/worker-configuration.d.ts",
      "apps/gate/worker-configuration.d.ts",
    ],
  ],
  ["the API only", ["apps/api/src/routes/courses.ts"]],
  [
    "a workflow and a script",
    [".github/workflows/verify.yml", "scripts/audit.ts"],
  ],
  [
    "tests only",
    [
      "apps/web/e2e/home.spec.ts",
      "apps/web/src/lib/seo.test.ts",
      "apps/gate/src/pages.test.ts",
      "packages/ui/src/tokens.test.ts",
    ],
  ],
  ["a package's README", ["packages/ui/README.md"]],
  // Deploys don't import courses: the owner sends those pages by hand.
  ["a course file", ["apps/api/courses/spanish-starter.json"]],
])("a deploy that changes %s is not", (_label, files) => {
  expect(changesPages(files)).toBe(false)
})

test("the sitemap's pages are read in order", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>https://lingoblack.com/</loc></url>
<url><loc>https://lingoblack.com/courses</loc><lastmod>2026-12-24</lastmod></url>
<url><loc> https://lingoblack.com/a?b=1&amp;c=2 </loc></url>
</urlset>`

  expect(sitemapUrls(xml)).toEqual([
    "https://lingoblack.com/",
    "https://lingoblack.com/courses",
    "https://lingoblack.com/a?b=1&c=2",
  ])
  expect(sitemapUrls("<html><title>Not a sitemap</title></html>")).toEqual([])
})

test("a path given by hand becomes an address on the site, and nothing else does", () => {
  expect(pageUrl("/courses/french-starter")).toBe(
    "https://lingoblack.com/courses/french-starter"
  )
  expect(() => pageUrl("https://example.com/")).toThrow()
  expect(() => pageUrl("//example.com/")).toThrow()
  expect(() => pageUrl("courses")).toThrow()
})

test("the request names the host, the key and where the key is", () => {
  expect(requestBody("0123abcd", ["https://lingoblack.com/"])).toEqual({
    host: "lingoblack.com",
    key: "0123abcd",
    keyLocation: "https://lingoblack.com/indexnow-key.txt",
    urlList: ["https://lingoblack.com/"],
  })
})

test("the key file the site serves holds a key and nothing else", () => {
  const file = readFileSync(join(root, "apps/web/public", KEY_PATH), "utf8")

  expect(file.trim()).toMatch(KEY_FORMAT)
  expect(file).toBe(`${file.trim()}\n`)
})

test("the origin is the one the web app's metadata uses", () => {
  const seo = readFileSync(join(root, "apps/web/src/lib/seo.ts"), "utf8")

  expect(seo).toContain(`export const SITE_ORIGIN = "${ORIGIN}"`)
})

test("a path that isn't on the site stops the run before anything is fetched", () => {
  const result = Bun.spawnSync(["bun", script, "https://example.com/"], {
    env: { ...process.env, INDEXNOW_DRY_RUN: "1", GITHUB_ACTIONS: "" },
  })

  expect(result.exitCode).toBe(1)
  expect(result.stdout.toString()).toContain("is not a path on")
})
