import type { Page, Request } from "@playwright/test"
import { isOwnProject } from "../../api/src/lib/pulse-project"
import { expect, test } from "./api"

/**
 * #397: `src/lib/analytics.ts` decides what analytics sends, whatever PostHog's project
 * settings say. The stand-in below answers `/api/pulse/*`, so nothing reaches PostHog.
 */

/** A dummy key. The build under test has none, so the SDK loads only here. */
const KEY = "phc_browserTestOnly"
const INVITE = "DUMMYINVITE397"

/** The events in `docs/analytics.md`, "Events". */
const OWN_EVENTS = [
  "$pageview",
  "$pageleave",
  "cta_clicked",
  "invite_link_opened",
  "signup_completed",
  "course_added",
  "session_started",
  "session_completed",
]

/** Where the SDK posts events, under `/api/pulse`. The settings below name the second. */
const EVENT_PATHS = ["/e/", "/i/v0/e/"]

/** A project with every feature the SDK can start from its settings turned on. */
const EVERY_FEATURE_ON = {
  token: KEY,
  supportedCompression: ["gzip", "gzip-js"],
  hasFeatureFlags: true,
  captureDeadClicks: true,
  capturePerformance: { network_timing: true, web_vitals: true },
  autocapture_opt_out: false,
  autocaptureExceptions: true,
  heatmaps: true,
  surveys: true,
  productTours: true,
  conversations: { enabled: true },
  logs: { captureConsoleLogs: true },
  elementsChainAsString: true,
  errorTracking: { autocaptureExceptions: true, suppressionRules: [] },
  sessionRecording: {
    endpoint: "/s/",
    consoleLogRecordingEnabled: true,
    recorderVersion: "v2",
    sampleRate: null,
    minimumDurationMilliseconds: null,
    networkPayloadCapture: { recordBody: true, recordHeaders: true },
    canvasRecording: { enabled: true, fps: 4, quality: "0.4" },
  },
  toolbarParams: {},
  isAuthenticated: false,
  siteApps: [{ id: 1, url: "/api/pulse/static/site-app.js" }],
  analytics: { endpoint: "/i/v0/e/" },
  defaultIdentifiedOnly: false,
}

type Sent = {
  path: string
  url: string
  /** The body, decoded when the SDK encoded it. */
  body: string
  /** Whether the proxy's own check would forward it for `KEY`. */
  forwarded: boolean
}

function decoded(request: Request): string {
  const raw = request.postData() ?? ""
  if (!request.url().includes("compression=base64")) return raw
  // A leaving page's beacon: base64, bare or as a form field.
  const base64 = decodeURIComponent(raw.replace(/^data=/, ""))
  return Buffer.from(base64, "base64").toString("utf8")
}

/**
 * Turns the SDK on with the dummy key, hands it the settings above the two
 * ways it accepts them, and records what it asks LingoBlack's origin for.
 */
async function recordAnalytics(page: Page): Promise<Sent[]> {
  const sent: Sent[] = []
  await page.addInitScript(
    ({ key, config }) => {
      window.__analyticsTestKey = key
      // The SDK drops events from a browser that says it is automated.
      for (const [sign, value] of [
        ["webdriver", false],
        ["userAgentData", undefined],
      ] as const) {
        Object.defineProperty(Navigator.prototype, sign, { get: () => value })
      }
      Object.assign(window, {
        _POSTHOG_REMOTE_CONFIG: { [key]: { config, siteApps: [] } },
      })
    },
    { key: KEY, config: EVERY_FEATURE_ON }
  )
  // Every request the page makes, a leaving page's beacon included.
  page.context().on("request", (request) => {
    const url = new URL(request.url())
    if (!url.pathname.startsWith("/api/pulse")) return
    const path = url.pathname.replace(/^\/api\/pulse/, "")
    const raw = request.postDataBuffer()
    sent.push({
      path,
      url: request.url(),
      body: decoded(request),
      forwarded: isOwnProject(
        path + url.search,
        raw === null ? null : new Uint8Array(raw).buffer,
        KEY
      ),
    })
  })
  await page.context().route(
    (url) => url.pathname.startsWith("/api/pulse/"),
    (route) => {
      const { pathname } = new URL(route.request().url())
      if (pathname.endsWith("/config")) {
        return route.fulfill({ json: EVERY_FEATURE_ON })
      }
      if (pathname.includes("/static/") || pathname.endsWith(".js")) {
        // Would show that a script from PostHog ran on the page.
        return route.fulfill({
          contentType: "text/javascript",
          body: "window.__extraScriptRan = true",
        })
      }
      if (/\/(flags|decide)\/?$/.test(pathname)) {
        return route.fulfill({
          json: { featureFlags: {}, ...EVERY_FEATURE_ON },
        })
      }
      return route.fulfill({ json: { status: 1 } })
    }
  )
  return sent
}

function eventNames(sent: Sent[]): string[] {
  return sent.flatMap(({ body }) =>
    [...body.matchAll(/"event":"([^"]+)"/g)].map((match) => match[1] ?? "")
  )
}

/** Waits for an event. The SDK sends in batches, a few seconds apart. */
async function sees(sent: Sent[], event: string): Promise<void> {
  await expect
    .poll(() => eventNames(sent), { timeout: 15_000 })
    .toContain(event)
}

/**
 * A page being left: the SDK sends what it still holds by `sendBeacon`. Playwright
 * reports no request from an unloading page, so the page is told it is leaving and stays.
 */
async function leave(page: Page, sent: Sent[]): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
  await sees(sent, "$pageleave")
}

test.use({ api: { signedOut: true } })
test.skip(
  ({ isMobile }) => isMobile,
  "The SDK's options don't change by width."
)

test("with every project feature on, only the app's own events go out, and no extra script", async ({
  page,
}) => {
  const sent = await recordAnalytics(page)
  const outside: string[] = []
  page.on("request", (request) => {
    if (/posthog/i.test(new URL(request.url()).hostname)) {
      outside.push(request.url())
    }
  })

  await page.goto("/?utm_source=e2e", { waitUntil: "networkidle" })
  await sees(sent, "$pageview")

  // What the features above would capture: a click on plain text, a burst of
  // clicks, a console line, an error nothing catches.
  const heading = page.getByRole("heading", { level: 1 })
  await heading.click()
  for (let click = 0; click < 4; click += 1) await heading.click()
  await page.evaluate(() => {
    console.error("e2e console line")
    window.setTimeout(() => {
      throw new Error("e2e uncaught error")
    }, 0)
  })

  await page
    .getByRole("link", { name: "Pick your first course" })
    .first()
    .click()
  await expect(page).toHaveURL(/\/courses$/)
  // Longer than the SDK waits before it reports a dead click or web vitals.
  await page.waitForTimeout(4_000)

  const onPage = await page.evaluate(() => ({
    scripts: [...document.scripts].map((script) => script.src),
    ran: "__extraScriptRan" in window,
    kept: [
      ...Object.keys(window.localStorage),
      ...Object.keys(window.sessionStorage),
    ],
    cookies: document.cookie,
  }))
  await leave(page, sent)

  const names = eventNames(sent)
  expect(names).toContain("cta_clicked")
  expect(names.filter((name) => !OWN_EVENTS.includes(name))).toEqual([])

  // Events only: no settings, flags, recording or script request.
  expect(sent.filter(({ path }) => !EVENT_PATHS.includes(path))).toEqual([])
  // The proxy reads each body the SDK sent, the beacon's too, as this project's.
  expect(sent.filter(({ forwarded }) => !forwarded)).toEqual([])
  expect(sent.some(({ url }) => url.includes("compression=base64"))).toBe(true)
  expect(onPage.scripts.filter((src) => /pulse|posthog/i.test(src))).toEqual([])
  expect(onPage.ran).toBe(false)
  expect(outside).toEqual([])

  // Privacy rule 1: nothing on the device.
  expect(onPage.kept.filter((key) => /posthog|^ph_/i.test(key))).toEqual([])
  expect(onPage.cookies).toBe("")
})

test("the toolbar loads no script, and its entry in storage is deleted", async ({
  page,
}) => {
  const sent = await recordAnalytics(page)
  // What the SDK keeps for its toolbar, as an earlier visit could have left it.
  await page.addInitScript((key) => {
    window.localStorage.setItem(
      "_postHogToolbarParams",
      JSON.stringify({ token: key })
    )
  }, KEY)

  await page.goto("/", { waitUntil: "networkidle" })
  await sees(sent, "$pageview")

  expect(sent.filter(({ path }) => !EVENT_PATHS.includes(path))).toEqual([])
  expect(
    await page.evaluate(() => ({
      ran: "__extraScriptRan" in window,
      kept: Object.keys(window.localStorage).filter((key) =>
        /posthog/i.test(key)
      ),
    }))
  ).toEqual({ ran: false, kept: [] })
})

for (const path of ["/signup", "/courses/spanish-starter", "/"]) {
  test(`no request holds the invite code of a link to ${path}`, async ({
    page,
  }) => {
    const sent = await recordAnalytics(page)

    await page.goto(`${path}?invite=${INVITE}&utm_source=e2e`, {
      waitUntil: "networkidle",
    })
    await sees(sent, "invite_link_opened")
    await sees(sent, "$pageview")
    await page.waitForTimeout(1_000)
    await leave(page, sent)

    // The address and the body. The proxy's own test covers the headers
    // (`apps/api/src/routes/pulse.test.ts`).
    for (const { url, body } of sent) {
      expect(url).not.toContain(INVITE)
      expect(body).not.toContain(INVITE)
    }
    // The campaign tag is kept, so the scrubber ran on a real address.
    // `/signup` sends a visitor on to the catalog, and that address has no tag.
    expect(sent.some(({ body }) => body.includes("utm_source=e2e"))).toBe(
      path !== "/signup"
    )
  })
}
