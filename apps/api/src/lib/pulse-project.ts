/**
 * The analytics proxy's project check (#397). It imports nothing, so the web app's
 * browser test runs the real SDK's bodies through it (`analytics-options.spec.ts`).
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** The SDK's body as JSON: plain, or base64 from a leaving page's beacon. */
function pulseBodyJson(pathWithSearch: string, body: ArrayBuffer): unknown {
  const search = new URLSearchParams(pathWithSearch.split("?")[1] ?? "")
  const compression = search.get("compression")
  const text = new TextDecoder().decode(body)
  if (compression === null) return JSON.parse(text)
  // Anything else (gzip) can't be read here, so it is refused.
  if (compression !== "base64") throw new Error("unreadable")
  const base64 = text.startsWith("data=")
    ? decodeURIComponent(text.slice("data=".length))
    : text
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

/** One event's project: the SDK writes it into the event's properties. */
function eventProject(event: unknown): unknown {
  if (!isRecord(event)) return undefined
  const properties = event.properties
  return isRecord(properties) && properties.token !== undefined
    ? properties.token
    : (event.token ?? event.api_key)
}

/**
 * Whether every event in the body is for LingoBlack's own PostHog project
 * (#397). No key set, as locally and on staging, means nothing is forwarded.
 */
export function isOwnProject(
  pathWithSearch: string,
  body: ArrayBuffer | null,
  projectKey: string
): boolean {
  if (projectKey.length === 0 || body === null) return false
  try {
    const json = pulseBodyJson(pathWithSearch, body)
    const batch = isRecord(json) && Array.isArray(json.batch) ? json : null
    if (batch !== null && batch.api_key !== projectKey) return false
    const events: unknown[] =
      batch !== null
        ? (batch.batch as unknown[])
        : Array.isArray(json)
          ? json
          : [json]
    return (
      events.length > 0 &&
      events.every((event) => {
        const project = eventProject(event)
        // In a batch the key at the top speaks for an event that names none.
        return project === undefined ? batch !== null : project === projectKey
      })
    )
  } catch {
    return false
  }
}
