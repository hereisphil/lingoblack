import { readFileSync } from "node:fs"
import type { Plugin } from "vite"

/** Modules that exist for development only: `?preview=` fixtures and switchers, and the router devtools. */
const DEV_ONLY =
  /(?:-previews\.ts|PreviewSwitcher\.tsx|dev-previews-menu\.tsx|study-fixture\.ts|@tanstack\/(?:react-)?router-devtools)/

// Long enough to be distinctive, so a short word shared with real code isn't a leak.
const LITERAL = /"((?:[^"\\\n]){12,})"/g

function source(id: string): string {
  try {
    return readFileSync(id.split("?")[0] ?? id, "utf8")
  } catch {
    return ""
  }
}

/**
 * Fails a production build if a #113-guarded module left code in the bundle.
 * Skipped for a build that keeps previews on purpose (`buildFlags` in `build-flags.ts`).
 */
export function devOnlyGuard({
  previewsKept,
}: {
  previewsKept: boolean
}): Plugin {
  return {
    name: "lingoblack:dev-only-guard",
    apply: "build",
    generateBundle(_options, bundle) {
      if (previewsKept) return

      const chunks = Object.values(bundle).filter(
        (file) => file.type === "chunk"
      )
      const shipped = chunks.flatMap((chunk) => Object.keys(chunk.modules))
      const shared = (literal: string): boolean =>
        shipped.some((id) => !DEV_ONLY.test(id) && source(id).includes(literal))

      const leaks = chunks.flatMap((chunk) =>
        Object.keys(chunk.modules)
          .filter((id) => DEV_ONLY.test(id))
          .flatMap((id) => {
            const name = id.replace(/^.*\/(?:src|node_modules)\//, "")
            if (id.includes("router-devtools"))
              return [`${chunk.fileName}: ${name}`]
            const literals = [...source(id).matchAll(LITERAL)].map(
              (match) => match[1] ?? ""
            )
            // Rendered before minifying, so it may yet be dropped. With no
            // text to look for, the guard can't tell: refuse, never guess (#401).
            const rendered = chunk.modules[id]?.renderedLength ?? 0
            if (literals.length === 0 && rendered > 0) {
              return [
                `${chunk.fileName}: ${name} reached the bundle and has no text of 12 or more characters in double quotes, so this check can't see whether it shipped. Give it one, or keep the module out of the build`,
              ]
            }
            return literals
              .filter((text) => chunk.code.includes(text) && !shared(text))
              .map((text) => `${chunk.fileName}: "${text}" from ${name}`)
          })
      )

      if (leaks.length > 0) {
        this.error(
          `Dev-only code reached the production bundle:\n  ${leaks.join("\n  ")}`
        )
      }
    },
  }
}
