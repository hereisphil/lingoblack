# DX tooling

**Related:** [roadmap.md](./roadmap.md) · [mobile.md](./mobile.md) · [architecture.md](./architecture.md) · [dependencies.md](./dependencies.md)

Developer experience tools should make debugging faster **without** changing learner UX or production performance.

---

## Current baseline (web)

Already in play or available without new products:

| Tool                                            | Role                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser DevTools                                | Network, performance, DOM                                                                                                                                                                                                                                                                                                 |
| React DevTools                                  | Component tree / props                                                                                                                                                                                                                                                                                                    |
| TanStack Router Devtools                        | Route matches / debug (mounted in the web root in development only)                                                                                                                                                                                                                                                       |
| Vitest                                          | Domain tests in `packages/core` (Evaluator, FSRS helpers, session reducer); ESLint rule tests run with `node --test`                                                                                                                                                                                                      |
| Playwright + axe-core                           | WCAG 2.2 AA on `/dashboard`, each `?preview=`, a filtered course list and the open "Your progress", plus the study session, in light and dark on desktop, with one phone smoke path each (`bun run test:a11y` in `apps/web`; the `axe` job in `verify.yml`)                                                                                     |
| Playwright keyboard walk                        | `apps/web/e2e/keyboard-walk.spec.ts`: Tab through every page, signed out and signed in, and through the study prompt, a revealed card, the outcome dock and the summary. Every stop has an accessible name, is on screen, sits under no sticky bar (WCAG 2.4.11) and shows the focus outline.                             |
| Playwright design floors                        | `apps/web/e2e/floors.spec.ts`: no text under 14 px, no target under 44 px tall, no capitals, no retired words and no em dashes, on every dashboard and study `?preview=` state at desktop width and 375 px. `pseudo.spec.ts`: no sideways scroll with long, CJK and right-to-left text at 320 / 375 / 768 / 1440. Both run with `bun run test:e2e` (the sharded `e2e` job in `verify.yml`) |
| Design-floor lint                               | `lingoblack/no-restricted-classes` and `lingoblack/touch-button-size` on learner-facing screens (`.cursor/rules/ui-design.mdc`, `packages/eslint-config/README.md`)                                                                                                                                                                 |
| Token registration                              | `packages/ui/src/styles/tokens.test.ts` fails for a `--color-*` utility with no contrast pairing                                                                                                                                                                                                                          |
| TypeScript + ESLint + Prettier + Lefthook       | Quality gates                                                                                                                                                                                                                                                                                                             |
| `lingoblack/max-comment-lines` (local ESLint rule)   | Comments stay at two lines or fewer in every JS/TS file; the long version goes in a doc, an issue or a linked URL (#146)                                                                                                                                                                                                  |
| `lingoblack/no-use-state-sprawl` (local ESLint rule) | Pushes component state into `useReducer` + discriminated unions — see [state-management.md](./state-management.md)                                                                                                                                                                                                        |
| Knip                                            | Unused code/deps hygiene                                                                                                                                                                                                                                                                                                  |

These cover a large fraction of web debugging needs for Phase 1.

---

## Reactotron

[Reactotron](https://docs.infinite.red/reactotron/) (Infinite Red) is a desktop inspector for React and React Native apps. The companion package for web is `reactotron-react-js` (devDependency). Native uses the React Native variant.

### Intent for this project

| Question                                          | Answer                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Does it improve learner UX?                       | No — and it must not affect it                                                                                      |
| Production performance impact if gated correctly? | None                                                                                                                |
| When to add?                                      | **Optionally** on web; **prefer** introducing when **React Native** work begins (Phase 4/5), where payoff is higher |
| Production builds?                                | **Never** connect / ship Reactotron                                                                                 |

### Required gating pattern (web / Vite)

Reactotron must load only in development. Do not follow quickstarts that unconditionally `import "./ReactotronConfig"` in the production entry path.

Illustrative pattern:

```ts
// main.tsx (illustrative — adapt when implemented)
if (import.meta.env.DEV) {
  await import("./ReactotronConfig")
}
```

Rules:

- Add as **`-D` / devDependency** only
- No `Reactotron.log` in shared `packages/core`
- Guard any debug overlays so they cannot appear in staging/production unless explicitly intended for internal builds

### What it is good for

- Structured timeline logging beyond `console.log`
- Network inspection workflows
- React Native state/debugging when the mobile app exists
- Reducer/state plugins **if** useful once session reducers exist (see [state-management.md](./state-management.md); no global store is planned)

### What it is not

- A substitute for automated tests
- A reason to delay product features
- Something learners should ever see

---

## Other DX additions (guidelines)

Before adding a new global DX tool:

1. Does an existing tool already cover 80% of the need?
2. Can it be limited to `import.meta.env.DEV` / `__DEV__`?
3. Will it confuse Cursor agents or CI (e.g. mandatory GUI apps)?
4. Is there a clear owner doc snippet in this file?

Prefer **tests in `packages/core`** and **typed schemas** over more inspectors when the bug is domain logic.

---

## Staging vs production

| Build      | Routers Devtools         | Reactotron      | Verbose logging         |
| ---------- | ------------------------ | --------------- | ----------------------- |
| Local dev  | OK                       | OK if installed | OK                      |
| Staging    | Prefer off or flag-gated | Off by default  | Careful with PII        |
| Production | Off                      | Off             | Errors only, no secrets |

Two build-time flags, set in `apps/web/build-flags.ts`, keep developer code out of staging and production builds. `import.meta.env.PREVIEWS` gates every `?preview=` fixture and the pseudo-locale: on in the dev server and in CI's browser-test build (`VITE_A11Y_AUDIT=1`). `import.meta.env.DEV_TOOLS` gates TanStack Router Devtools and the Previews menu: on in the dev server only (`apps/web/src/routes/__root.tsx`). Write the flag out at each gate. Vite replaces the text, so the bundler drops the branch; a constant imported from another module is not folded, and the fixtures ship.

A third flag is a product switch, not a developer one: `import.meta.env.FIRST_WORDS` (#386) lets a visitor study a course's first words. It is off in every build unless `VITE_FIRST_WORDS=1` is set when building, and no workflow sets it. The app reads it through `firstWordsOpen()` (`apps/web/src/lib/first-words.ts`), which, in a build that keeps previews, also answers yes when a browser test sets `window.__FIRST_WORDS__` before the page loads (`e2e/first-words.ts`). That is how one test server covers both states. A production build has no such branch. The page's code is product code, so it may ship switched off: the address then shows the not-found page.

`apps/web/dev-only-guard.ts` keeps it that way: `vite build` fails if the router devtools, or any string from a `*-previews.ts`, `*PreviewSwitcher.tsx`, `dev-previews-menu.tsx` or `study-fixture.ts` module, is left in the final bundle (#113). It looks for each module's double-quoted strings of 12 or more characters, so a guarded module that reaches the bundler with none fails the build too: the guard can't see it otherwise (#401). Tree-shaking keeps a top-level spread (`{ ...casa }`) or function call (`course(...)`) even when nothing reads it, so build fixtures inside a function, as `catalog-previews.ts` does.

---

## Phase mapping

| Phase   | DX focus                                             |
| ------- | ---------------------------------------------------- |
| 1       | Tests, types, schemas, existing browser/router tools |
| 4–5     | Consider Reactotron with mobile; keep DEV-only       |
| Anytime | Resist production leakage of debug tooling           |

---

## Related rules

If Reactotron is added, update `.cursor/rules/` with a short “DEV-only inspectors” note or extend `architecture-guardrails.mdc` so agents never wire it into production entry points.
