/**
 * The build-time flags behind `import.meta.env.PREVIEWS`, `DEV_TOOLS` (#113) and `FIRST_WORDS` (#386). Vite replaces
 * the text at each gate, so the bundler drops the branch. Shared by `vite.config.ts` and `vitest.config.ts`.
 */
export function buildFlags(command: "serve" | "build"): {
  /** CI's browser-test build: production code, previews kept for Playwright and axe. */
  auditBuild: boolean
  define: Record<string, string>
} {
  const auditBuild = process.env.VITE_A11Y_AUDIT === "1"
  return {
    auditBuild,
    define: {
      // `?preview=` snapshots and the pseudo-locale: the dev server and CI's browser-test build.
      "import.meta.env.PREVIEWS": JSON.stringify(
        command === "serve" || auditBuild
      ),
      // Floating developer tools. Off in the browser-test build, so axe only judges product UI.
      "import.meta.env.DEV_TOOLS": JSON.stringify(
        command === "serve" && !auditBuild
      ),
      // A visitor studies a course's first words (#386). Off unless the build asks, and it goes on only
      // together with open sign-up: docs/product-ux.md, "The first words, before an account".
      "import.meta.env.FIRST_WORDS": JSON.stringify(
        process.env.VITE_FIRST_WORDS === "1"
      ),
    },
  }
}
