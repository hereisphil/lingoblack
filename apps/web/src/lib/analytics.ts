/**
 * Cookieless PostHog (#211). The only file that imports `posthog-js`.
 * Plan: `docs/analytics.md`.
 */

import type { CaptureResult, PostHog, PostHogConfig } from "posthog-js"

import { scrubCapturedUrl } from "@/lib/scrub-url"

/** Where a marketing CTA was clicked. `closing` is the homepage's last band (#292). The plan also names `footer`, which nothing sends yet. */
type CtaLocation = "hero" | "nav" | "course" | "closing"

/** Who studies a session: a visitor on a course's first words (#386), or a learner with an account. */
type StudiedAs = "visitor" | "learner"

/**
 * Named events LingoBlack sends. Pageviews are `$pageview` from PostHog's History API capture, and not listed here.
 * A property is a course id, a count or one of a few fixed words: never an id of a person, an email or typed text.
 */
export type AnalyticsEvent =
  | { name: "cta_clicked"; properties: { location: CtaLocation } }
  | { name: "invite_link_opened"; properties?: undefined }
  | {
      name: "signup_completed"
      /** `after_first_words`: the new learner studied this course's first words as a visitor just before (#388). */
      properties: { course_id: string; after_first_words: boolean }
    }
  | { name: "course_added"; properties: { course_id: string } }
  | {
      name: "session_started"
      properties: { course_id: string; studied_as: StudiedAs }
    }
  | {
      name: "session_completed"
      properties: {
        course_id: string
        cards_reviewed: number
        studied_as: StudiedAs
      }
    }

let client: PostHog | null = null
let loadStarted = false
const queue: AnalyticsEvent[] = []

function projectKey(): string | undefined {
  const value: unknown = import.meta.env.PREVIEWS
    ? (import.meta.env.VITE_POSTHOG_KEY ?? window.__analyticsTestKey)
    : import.meta.env.VITE_POSTHOG_KEY
  return typeof value === "string" && value.length > 0 ? value : undefined
}

/** Scrubs every address in a value, however deep the SDK nests it. */
function scrubValue(value: unknown): unknown {
  if (typeof value === "string") {
    return /^https?:\/\//i.test(value) ? scrubCapturedUrl(value) : value
  }
  if (Array.isArray(value)) return value.map(scrubValue)
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>
    for (const key of Object.keys(record)) record[key] = scrubValue(record[key])
  }
  return value
}

function scrubEvent(event: CaptureResult): CaptureResult | null {
  scrubValue(event.properties)
  scrubValue(event.$set)
  scrubValue(event.$set_once)

  const properties = event.properties
  if (properties && typeof properties.$pathname === "string") {
    // Path only; search params never belong on a pathname field.
    properties.$pathname = properties.$pathname.split("?")[0]
  }

  return event
}

/**
 * What LingoBlack decides here, so PostHog's project settings can't
 * (docs/analytics.md, "SDK options"). `analytics-options.spec.ts` proves it.
 */
function sdkOptions(): Partial<PostHogConfig> {
  return {
    api_host: "/api/pulse",
    ui_host: "https://eu.posthog.com",
    // defaults 2026-08-30 → capture_pageview "history_change": pathname
    // changes only, so ?invite= / ?preview= / utm-only updates are not views.
    defaults: "2026-08-30",
    cookieless_mode: "always",
    person_profiles: "never",
    before_send: scrubEvent,
    // No request for the project's settings or flags, and no script from PostHog.
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    opt_in_site_apps: false,
    // Readable bodies, so the proxy can check whose project they are for.
    disable_compression: true,
    // Each feature the settings could start is off by name too.
    autocapture: false,
    rageclick: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    capture_webmcp: false,
    enable_recording_console_log: false,
    logs: { captureConsoleLogs: false },
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
  }
}

/** Deletes the one entry the SDK may keep for its toolbar, which never loads. Sign-out calls it too. */
export function forgetToolbarEntry(): void {
  try {
    localStorage.removeItem("_postHogToolbarParams")
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}

function flushQueue(posthog: PostHog): void {
  for (const event of queue.splice(0)) {
    posthog.capture(event.name, event.properties)
  }
}

async function loadSdk(): Promise<void> {
  const key = projectKey()
  if (!key || client || loadStarted) return
  loadStarted = true

  try {
    const { default: posthog } = await import("posthog-js")
    posthog.init(key, sdkOptions())
    forgetToolbarEntry()
    client = posthog
    flushQueue(posthog)
  } catch {
    loadStarted = false
  }
}

/**
 * Starts the SDK after first paint when a project key is present. Without a
 * key this is a no-op and `posthog-js` is never downloaded.
 */
export function startAnalytics(): void {
  try {
    if (!projectKey()) return
    const schedule =
      typeof requestIdleCallback === "function"
        ? requestIdleCallback
        : (cb: () => void) => window.setTimeout(cb, 0)
    schedule(() => {
      void loadSdk()
    })
  } catch {
    // Analytics never breaks the app.
  }
}

/** Sends one named event. Safe with no key, before the SDK loads, or on failure. */
export function track(event: AnalyticsEvent): void {
  try {
    if (!projectKey()) return
    if (client) {
      client.capture(event.name, event.properties)
      return
    }
    queue.push(event)
    void loadSdk()
  } catch {
    // Analytics never breaks the app.
  }
}
