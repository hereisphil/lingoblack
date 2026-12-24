import type { Page, Request } from "@playwright/test"
import { isOwnProject } from "../../api/src/lib/pulse-project"
import { expect } from "./api"

/**
 * What the browser tests of analytics share (#397, #388): the SDK turned on with a dummy key, and a
 * stand-in that answers `/api/pulse/*` and records it. Nothing reaches PostHog.
 */

/** A dummy key. The build under test has none, so the SDK loads only here. */
export const KEY = "phc_browserTestOnly"

/** The events in `docs/analytics.md`, "Events". */
export const OWN_EVENTS = [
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
export const EVENT_PATHS = ["/e/", "/i/v0/e/"]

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

export type Sent = {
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
export async function recordAnalytics(page: Page): Promise<Sent[]> {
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

export function eventNames(sent: Sent[]): string[] {
  return sent.flatMap(({ body }) =>
    [...body.matchAll(/"event":"([^"]+)"/g)].map((match) => match[1] ?? "")
  )
}

/** Waits for an event. The SDK sends in batches, a few seconds apart. */
export async function sees(sent: Sent[], event: string): Promise<void> {
  await expect
    .poll(() => eventNames(sent), { timeout: 15_000 })
    .toContain(event)
}

/**
 * A page being left: the SDK sends what it still holds by `sendBeacon`. Playwright
 * reports no request from an unloading page, so the page is told it is leaving and stays.
 */
export async function leave(page: Page, sent: Sent[]): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
  await sees(sent, "$pageleave")
}

/** One event the SDK sent: its name and everything it carries. */
export type SentEvent = { event: string; properties: Record<string, unknown> }

/** Every event in what was sent, in order, whatever shape the SDK batched it in. */
export function sentEvents(sent: Sent[]): SentEvent[] {
  const found: SentEvent[] = []
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk)
      return
    }
    if (typeof value !== "object" || value === null) return
    const record = value as Record<string, unknown>
    if (typeof record.event === "string") {
      found.push({
        event: record.event,
        properties: (record.properties ?? {}) as Record<string, unknown>,
      })
      return
    }
    Object.values(record).forEach(walk)
  }
  for (const { body } of sent) {
    try {
      walk(JSON.parse(body))
    } catch {
      // Not JSON: no event to read. `eventNames` still sees it.
    }
  }
  return found
}
