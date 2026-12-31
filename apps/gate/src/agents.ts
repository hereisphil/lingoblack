/**
 * Which AI agents ask for a page (#214, docs/aeo.md "Counting AI agents").
 * One log line a request, with no address and no user agent string in it.
 * A user agent can be faked: these are counts to watch a trend, not proof.
 */

/** Training builds a model, search builds an index, a user request fetches one page for a person. */
type AgentKind = "training" | "search" | "user-request"

type Agent = {
  /** The token the vendor's own page gives. Matched anywhere in the user agent, in any case. */
  name: string
  kind: AgentKind
  /** The vendor's page the token was read from, on 2026-12-23. */
  source: string
}

const OPENAI = "https://developers.openai.com/api/docs/bots"
const ANTHROPIC =
  "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler"
const PERPLEXITY = "https://docs.perplexity.ai/guides/bots"
const GOOGLE_CRAWLERS =
  "https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers"
const GOOGLE_FETCHERS =
  "https://developers.google.com/search/docs/crawling-indexing/google-user-triggered-fetchers"
const BING =
  "https://blogs.bing.com/webmaster/april-2022/Announcing-user-agent-change-for-Bing-crawler-bingbot"

/** Add a name only from its vendor's own page, never from a list someone else keeps. */
export const AI_AGENTS: readonly Agent[] = [
  { name: "GPTBot", kind: "training", source: OPENAI },
  { name: "OAI-SearchBot", kind: "search", source: OPENAI },
  { name: "ChatGPT-User", kind: "user-request", source: OPENAI },
  { name: "ClaudeBot", kind: "training", source: ANTHROPIC },
  { name: "Claude-SearchBot", kind: "search", source: ANTHROPIC },
  { name: "Claude-User", kind: "user-request", source: ANTHROPIC },
  { name: "PerplexityBot", kind: "search", source: PERPLEXITY },
  { name: "Perplexity-User", kind: "user-request", source: PERPLEXITY },
  // Gemini and Google's AI answers read Google's index. Google-Extended is no user agent.
  { name: "Googlebot", kind: "search", source: GOOGLE_CRAWLERS },
  { name: "Google-Agent", kind: "user-request", source: GOOGLE_FETCHERS },
  // Copilot reads Bing's index.
  { name: "bingbot", kind: "search", source: BING },
]

/** Counted for any caller: evidence of whether anything looks for them (docs/aeo.md). */
const WATCHED_PATHS: readonly string[] = ["/llms.txt", "/.well-known/search"]

const PATH_MAX = 200

/** The listed agent a user agent string names, or `null`. */
export function agentFor(userAgent: string | null): Agent | null {
  if (userAgent === null) return null
  const lower = userAgent.toLowerCase()
  return (
    AI_AGENTS.find((agent) => lower.includes(agent.name.toLowerCase())) ?? null
  )
}

/**
 * Every API route but the public catalog. Its path may hold a token, as a
 * password reset link does, and Cloudflare stores the full path beside any
 * line the gate writes. So these requests get no line at all.
 */
function isPrivateApi(pathname: string): boolean {
  const isApi = pathname === "/api" || pathname.startsWith("/api/")
  const isCatalog =
    pathname === "/api/catalog" || pathname.startsWith("/api/catalog/")
  return isApi && !isCatalog
}

/**
 * Writes the one line, if the caller is a listed agent or the path is watched.
 * It reads two values and calls nothing, so it can't change the answer.
 */
export function countRequest(request: Request, status: number): void {
  try {
    const { pathname } = new URL(request.url)
    if (isPrivateApi(pathname)) return
    const agent = agentFor(request.headers.get("User-Agent"))
    if (agent === null && !WATCHED_PATHS.includes(pathname)) return
    console.log({
      event: "aeo_request",
      ...(agent === null ? {} : { agent: agent.name, kind: agent.kind }),
      // Never the query string, which may hold a token.
      path: pathname.slice(0, PATH_MAX),
      status,
    })
  } catch {
    // A count is never worth a failed request.
  }
}
