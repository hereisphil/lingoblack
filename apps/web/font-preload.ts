import { createRequire } from "node:module"
import path from "node:path"
import type { Plugin } from "vite"

/** The one Inter file an English page needs. The other alphabets load when a page uses them. */
const FONT = "inter-latin-wght-normal"

/** Where the dev server serves the file from: `packages/ui` owns the dependency. */
function devHref(): string {
  const ui = createRequire(
    path.resolve(import.meta.dirname, "../../packages/ui/package.json")
  )
  const file = ui.resolve(`@fontsource-variable/inter/files/${FONT}.woff2`)
  return `/@fs${file.split(path.sep).join("/")}`
}

/**
 * Preloads Inter's Latin file from `index.html` (#330). The stylesheet names it too late:
 * the browser asks for a font only once text needs it, so the first paint was in the fallback.
 */
export function fontPreload(): Plugin {
  return {
    name: "lingoblack:font-preload",
    transformIndexHtml: {
      order: "post",
      handler(_html, context) {
        const built = Object.keys(context.bundle ?? {}).find(
          (fileName) => fileName.includes(FONT) && fileName.endsWith(".woff2")
        )
        if (context.bundle !== undefined && built === undefined) {
          throw new Error(`No ${FONT}.woff2 in the build to preload.`)
        }
        return [
          {
            tag: "link",
            attrs: {
              rel: "preload",
              as: "font",
              type: "font/woff2",
              href: built === undefined ? devHref() : `/${built}`,
              // A font is always fetched this way, so the preload has to match.
              crossorigin: "anonymous",
            },
            injectTo: "head",
          },
        ]
      },
    },
  }
}
