import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import { buildFlags } from "./build-flags.ts"
import { courseStatsDefine } from "./course-stats.ts"
import { devOnlyGuard } from "./dev-only-guard.ts"
import { fontPreload } from "./font-preload.ts"

// `apps/api` (Hono on a local Cloudflare Worker) listens here in dev. The port
// is pinned in apps/api/wrangler.jsonc.
const API_ORIGIN = "http://localhost:8787"

export default defineConfig(({ command }) => {
  const { auditBuild, define } = buildFlags(command)
  return {
    define: { ...define, ...courseStatsDefine() },
    plugins: [
      tailwindcss(),
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
      }),
      react(),
      fontPreload(),
      // The browser-test build keeps previews on purpose, so the guard stands down for it alone.
      devOnlyGuard({ previewsKept: auditBuild }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      // This computer only. `bun run dev:lan` in apps/web opens it to the
      // network, for a phone on the same Wi-Fi (#185).
      host: "localhost",
      fs: {
        // Vite's own list, plus local secrets and data under the repo that
        // `/@fs/` would otherwise serve: Worker vars, D1 state, invite lists.
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem,key,p12,pfx,cer,der}",
          ".npmrc",
          ".yarnrc.yml",
          "*.local",
          "**/.git/**",
          ".dev.vars",
          ".dev.vars.*",
          "**/.wrangler/**",
          "**/.cf/**",
        ],
      },
      // The browser only ever talks to this origin. Vite forwards /api/* to the
      // API, so there is no CORS to configure and cookies stay first-party.
      proxy: {
        "/api": API_ORIGIN,
      },
    },
  }
})
