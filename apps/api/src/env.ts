/**
 * `Bindings` is the global `Env` that `wrangler types` writes from
 * wrangler.jsonc. `Variables` is what middleware hands the routes.
 */
export type AppEnv = {
  Bindings: ApiBindings
  Variables: {
    /** The signed-in learner, set by `requireViewer` or `optionalViewer`. */
    viewerId?: string
  }
}

/** `Env`, plus the one secret no environment needs to have (docs/analytics.md, "Deploy"). */
export type ApiBindings = Env & {
  /** The PostHog project `/api/pulse` forwards for. Unset: any project's events pass (#397). */
  POSTHOG_PROJECT_KEY?: string
}

/** The visitor's address. Cloudflare sets this header itself, so no client can forge it. */
export const CLIENT_ADDRESS_HEADER = "cf-connecting-ip"
