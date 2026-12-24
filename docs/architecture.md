# Architecture

**Related:** [roadmap.md](./roadmap.md) · [product-ux.md](./product-ux.md) · [mobile.md](./mobile.md) · [i18n.md](./i18n.md)

This document describes the **target system shape** and the rules for evolving toward it. It is deliberately stricter about *user-facing* topology than about *internal* package layout.

---

## Goals

1. **One mental model for learners:** “I go to LingoBlack on the web.”
2. **Separate deployables when they earn their keep** (SEO/perf, release cadence, native runtimes) — not for subdomain theater.
3. **One backend** for web and mobile.
4. **Share TypeScript domain and contracts** across clients; do not share web DOM UI with native.

---

## The stack, and why

Chosen in June 2026, and each choice has held. The versions live in the `package.json` files; this is the reasoning.

| Layer | Choice | Why |
| --- | --- | --- |
| Runtime and packages | [Bun](https://bun.com/) | Fast installs, TypeScript without a build step, one tool for scripts and packages. Tests run on Vitest, not Bun's runner, so the API can test against a local D1 |
| Monorepo | [Turborepo](https://turborepo.dev/) | The web app and the API live apart but share types, Zod schemas and the domain package, with cached tasks across workspaces |
| Web app | [React](https://react.dev/) and [Vite](https://vite.dev/) | Full control of client state and a lean build, without an opinionated meta-framework. Phase 3 may add TanStack Start for static public pages only ([below](#what-gets-server-rendered-decided-178)) |
| Routing | [TanStack Router](https://tanstack.com/router/latest) | Type-safe routes and validated search params, so state such as a course id can live in the URL |
| Server state | [TanStack Query](https://tanstack.com/query/latest) | Caching, background refetching and mutations, in place of a global store such as Redux. Everything else follows [state-management.md](./state-management.md) |
| Styling and components | [Tailwind CSS](https://tailwindcss.com/) and [shadcn/ui](https://ui.shadcn.com/) on [Base UI](https://base-ui.com/) | Accessible primitives (dialogs, menus, forms) that are fully restyled, so the cards can look like LingoBlack and not like a kit |
| API | [Hono](https://hono.dev/) on Cloudflare Workers | Express-style routing and middleware built on web standards (`Request`, `Response`, `fetch`), so it runs on Workers with no cold start to speak of |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) | SQLite next to the Worker, on the free plan, with no server to run. Its limits are in [security.md](./security.md#the-databases-limits-182) |
| ORM and migrations | [Drizzle](https://orm.drizzle.team/) and drizzle-kit | TypeScript-first and close to SQL, small enough for a Worker bundle. drizzle-kit writes the SQL migration from each schema change |
| Validation | [Zod](https://zod.dev/), in `packages/schemas` | One contract checked at the API boundary and parsed in the client |
| Auth | [Better Auth](https://better-auth.com/) | Email and password, Google and passkeys in one library that runs on Workers with D1 |
| Scheduling | [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) through `ts-fsrs` | The open scheduler Anki ships, instead of a hand-rolled SM-2. Wrapped in `packages/core` |

Not chosen: Express and Node (Hono and Bun do the same on Workers), Sequelize and Prisma (Drizzle is lighter at the edge), Redux (server state belongs to TanStack Query), Next.js (more framework than one site needs). Backblaze B2 was the first plan for learners' pictures. #187 now plans a separate host such as an R2 bucket on its own domain ([security.md](./security.md), "Community content").

---

## Target topology

```text
                    ┌─────────────────────────────────────────┐
                    │         {brand}.com  (learners)         │
                    │  /  /pricing  /courses    /dashboard …  │
                    └────────────────────┬────────────────────┘
                                         │
                          gate Worker, in front of every path
                                         │
                    ┌────────────────────▼────────────────────┐
                    │ apps/web   React + TanStack Start (#178)│
                    │   public pages  →  static HTML files    │
                    │   app pages     →  client-rendered      │
                    └────────────────────┬────────────────────┘
                                         │
                     ┌───────────────────┼────────────────────────────────────┐
                     │                   │                                    │
                     │      ┌────────────▼──────────┐                         │
                     │      │ api.{brand}.com       │                         │
                     │      │ apps/api  (Hono)      │                         │
                     │      └────────────▲──────────┘                         │
                     │                   │                                    │
                     │      ┌────────────┴──────────┐                         │
                     │      │ apps/mobile (Phase 4) │─────────────────────────┘
                     │      │ Expo / React Native   │
                     │      └───────────────────────┘
                     │
                     └──── packages/core + packages/schemas shared by clients
```

### Hostname policy

| Surface | Hostname | Notes |
| --- | --- | --- |
| Marketing + web app | `{brand}.com` | **Required** for consumer UX. One app, separated by path. |
| API | `api.{brand}.com` | **Allowed and preferred** for the shared backend. Users rarely type this. |
| Mobile | N/A (store apps) | Talks to API host; may use deep links to `{brand}.com` |
| Optional future agent / other product | Separate host only if it is truly a different product | Do not invent hosts for convenience |

#### Explicitly rejected for the main product

- `app.{brand}.com` as the place humans must learn to visit for the product  
- Forcing logout to view marketing  
- Separate “marketing domain” and “product domain” that feel like different companies

Subdomains are an **infrastructure** tool (API, maybe previews), not a UX navigation model.

---

## Today vs target

### Today (Phase 1-compatible)

Single deployable web app with **logical** boundaries:

| Route group | Responsibility | Examples |
| --- | --- | --- |
| `_marketing` | Acquisition & content | `/`, `/pricing`, `/about`, `/blog` |
| `_auth` | Sign-in / sign-up | `/signin` |
| `_app` | Authenticated product | `/dashboard`, future `/learn` |

**The course catalog is public (#174).** `/courses` and `/courses/$courseId` open without a session, so they cannot sit behind the `_app` guard. A visitor sees them with the marketing header; a signed-in learner sees them with the app sidebar. They are the first pages that are both public and built from the database, which is why they lead the rendering question below.

This is the correct interim architecture. Do not split the frontend into two apps because multi-product monorepos often put `marketing` and `app` on separate hosts.

### Target (Phase 3+)

| App | Stack | Serves |
| --- | --- | --- |
| `apps/web` | React + TanStack Start (#178) | Every public page as a static HTML file, and the client-rendered app from sign-in on |
| `apps/api` | Hono | JSON API, auth, business operations |
| `apps/mobile` | Expo / React Native | iOS + Android clients |

There is no `apps/marketing`. Until 2026-12-11 the plan was a second app in Astro. #178 decided against it: see "What gets server-rendered" below. The gate Worker stays in front of every path on `{brand}.com`.

---

## Why public pages need real HTML

The current `apps/web` is a **client-rendered Vite SPA**: `index.html` mounts `#root`, then React renders. That is fine for product UI; it is weaker for:

- **LCP / first paint** on landing pages (JS before content). On 2026-12-10 a visitor downloaded about 187 KB of gzipped JavaScript before the home page showed any text
- **SEO**, AI answer engines and link previews. Google runs JavaScript; Bing does not reliably, and the AI crawlers and message previews that were tested do not at all. Since #212 the gate writes each page's title, description, canonical and link preview into the HTML and answers a real 404, so those readers get the right tags. They still don't get the page's text ([seo.md](./seo.md), Stage 2)
- **Bundle discipline** (marketing visitors should not pay for dashboard code)

Static HTML built from the same React app fixes the first two. It does not fix the third by itself: a prerendered page shows its text without JavaScript, then still downloads React and the router to become interactive. So public pages get a JavaScript budget (Phase 3 exit criteria in [roadmap.md](./roadmap.md)).

### Why not a second app (Astro)

Astro was the plan until #178. It ships no JavaScript on a content page, which is its real advantage. It lost on cost:

- **The course page has two audiences.** A visitor reads it and a learner uses it. Two apps would draw it twice, in every language.
- **The language tooling lives in `apps/web`:** the `no-literal-ui-strings` lint rule, `useFormatters()` and pseudo-localization ([i18n.md](./i18n.md)). Pages in a second app would sit outside all three.
- **The seam is a full page load.** Moving from an Astro page into a separate app can't be a soft navigation, and that includes **Start learning** into sign-up.
- **18 of the 26 public page files** use the router, TanStack Query, the formatters or the session, so they would be rewritten, not moved.

Astro stays the fallback. "What would change this" below says when.

### When the work is justified

Build it when most of these are true:

- Core learning loop works on web against the API
- Marketing pages and SEO matter for acquisition
- Homepage weight or crawlability is a real problem
- The trial in "What gets server-rendered" has passed

Until then, keep route groups and invest in the product.

---

## What gets server-rendered (decided, #178)

**Decided 2026-12-11**, as if LingoBlack were popular worldwide with its interface in several major languages. The research behind it, with its measurements, is R15 in [`docs/capstone/` at the tag `capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/capstone/research). Its sources are under [Sources for this decision](#sources-for-this-decision) below.

Every page a visitor can open without signing in arrives as real HTML. From the sign-in page on, it is the client-rendered web app.

| Side | Pages | Rendering |
| --- | --- | --- |
| Public | `/`, `/pricing`, `/about`, `/blog`, `/community`, `/contact`, `/privacy`, `/terms`, the course catalog `/courses`, each course overview `/courses/$courseId` | A static HTML file, built at build time. English at the root, each other language in its own folder (`/es/pricing`) |
| Web app | `/signin`, `/signup`, `/dashboard`, `/study/$courseId`, `/first-words/$courseId` (#386), `/settings` | Client-rendered, as today. Never prerendered |

**The tool is TanStack Start**, the router's own framework (stable since 2026-10-13), inside `apps/web`. One React app and one deployable. Not a second app in Astro, not rendering wired by hand from the router's server functions (its docs call those experimental and point to Start), and not HTML from the Hono Worker.

**Nothing is rendered per request on the free plan.** Cloudflare's guide says server rendering typically uses 10 to 20 ms of CPU, and the free plan allows 10. A static file is free and unlimited.

### The eight answers

| Question | Decision |
| --- | --- |
| 1. Static, server-rendered, or both | Static for every public page, the catalog included. The build reads the public catalog API, and importing a course ends by starting a build. Course and word pages move to rendering on demand behind Workers Cache (cleared by tag on import) once the plan is paid and either courses change without a deploy or the site nears the file limit (20,000 files free, 100,000 paid). The page code stays the same |
| 2. Which tool | TanStack Start |
| 3. One page, two audiences | A static course page is always the visitor's version, so nothing about a learner is ever in a file or a cache. When a request for `/courses*` carries a session cookie, the gate sends the client-rendered app instead, so a learner keeps the app sidebar as today. The cookie is only seen, never checked: with a stale one, the app draws the visitor's version itself. A crawler never has a cookie |
| 4. Where the boundary sits | The app owns `/signin` and `/signup`: client-rendered, kept out of search results, no language folder. **Start learning** crosses no boundary, since it is a link inside one app |
| 5. Shared look | One app, so one set of tokens, one logo, one theme control and the same `packages/ui`. The theme script moves from `index.html` into the root route, and the test that checks its hash moves with it |
| 6. Languages | See "Language URLs" below |
| 7. Caching and security | Pages are static files. The API stays `no-store` for anything with a session. A visitor's first view of the catalog no longer calls the API, since the data is in the page, which removes most of the rate limiter's D1 write per request. The Worker stops running for every file: `run_worker_first` names only the paths that need it, and a `_headers` file puts the security headers on static files. Built in #302 for the static folders, ahead of the rest: pages still run the Worker until they are static files. Workers Cache stays off the gate Worker, because with it on every request is billed, static files included |
| 8. Cost of two frontends | None. One build, one test suite, one deploy and the same staging gate. The build gains a prerender step and needs the catalog API reachable while it runs |

### Language URLs

- **A folder per language on the same host.** English stays at the root, so no address that exists today changes: `/pricing` and `/es/pricing`. Public routes get the router's optional locale segment.
- **The app has no language folder.** Sign-in and everything after it use `uiLocale` from the account. A visitor who signs up from `/es/` starts in Spanish.
- **No redirect by browser language or location.** Google asks for one URL per language and against automatic redirects, and its crawler sends no `Accept-Language`. A link to the other version at most.
- **`<html lang>` and `dir` are in the static HTML.** For Latin American Spanish the page says `lang="es-419"` and the language links say `hreflang="es"`: Google's codes are a language plus an optional two-letter country, and with one Spanish version plain `es` is right.
- **Language links are complete and come from one table.** Every version lists itself, every other version and an `x-default`, in the page head and in the sitemap, generated from the same route table that holds titles and descriptions ([seo.md](./seo.md)).
- **Path words stay in English at first** (`/es/pricing`). Translated paths are a later improvement.
- **A course page exists in one language,** the one its answers are written in (`answerLanguage`), and lives in that language's folder. A course answered in Spanish is at `/es/courses/…`, and each language's `/courses` lists only the courses answered in that language (decided 2026-12-23, #303). Only the hand-written pages multiply by the number of languages. Rejected: listing every course on every `/courses`, and keeping every course at the root.
- **`/es/signin` and `/es/signup` redirect** to `/signin` and `/signup` and carry the language along, so a new account starts in Spanish (decided 2026-12-23, #303).
- **The message library is still Phase 2's choice** ([i18n.md](./i18n.md)). One rule is added: it must work at build time, with no browser.

### Where a build reads the catalog

Each build reads its own environment's catalog (decided 2026-12-23, #301). Staging's build reads staging, with the gate's password as a CI secret, and production's reads `lingoblack.com/api`. A new course page can then be checked on staging before it is released. Rejected: both reading production, which needs no secret but hides a new course page until its release.

### It starts with a trial

Converting the live app is the risk, so the first build issue is a trial with a way out (#299). Convert `apps/web` to TanStack Start with every page still client-rendered. It passes when:

- the browser tests are green,
- one public page builds to static HTML and runs under the current Content Security Policy, with no `'unsafe-inline'`, and
- that page ships less JavaScript than today's 187 KB gzipped.

If it fails, the plan is Astro for the public pages, as before.

The budget is tighter than it looks: TanStack's own minimal app is about 109 KB gzipped, so React and the router alone use more than half of it. Two cautions for the trial, because loaders run on the server at build time and in the browser:

- **Guard browser-only code.** About 22 files in `apps/web` touch `window`, `document` or storage, half of them in the study session.
- **A fresh data cache per build or request, never a shared one.** A shared TanStack Query client would leak one visitor's data into the next page.

### What would change this

1. **The trial fails.**
2. **Word pages become the front door** and real visitors' phones fail Core Web Vitals in a market that matters. Then that one folder moves to a builder that ships no JavaScript. The gate is in front of every path, so one folder can change builder without touching the rest.
3. **Start keeps breaking on upgrades.** It had been stable for two months when this was decided.

### Not verified when this was decided

- Whether a static TanStack Start page can run under a policy with no inline scripts. Start has nonce support for pages rendered per request; a static file has no request. The trial settles this first.
- Whether a `_headers` file applies to a file the Worker fetches itself through its assets binding. **Answered in #302 (2026-12-11): it does,** and to the app's fallback page too. Found in the local Workers runtime and confirmed on production the same day ([security.md](./security.md), "Security headers on every answer").
- Whether Workers Cache hits count against the free plan's 100,000 requests a day.

### Sources for this decision

Read in December 2026.

- TanStack: [static prerendering](https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering), [SPA mode](https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode), [selective SSR](https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr), [the router's i18n guide](https://tanstack.com/router/latest/docs/framework/react/guide/internationalization-i18n) (the optional locale segment), [Start on Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/)
- Cloudflare: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) (the 10 ms of CPU behind "nothing per request"), [static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) (static files are free), [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) and [`run_worker_first`](https://developers.cloudflare.com/changelog/post/2025-06-17-advanced-routing/) (#302), [deploy hooks](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/) (one way for a course import to start the rebuild)
- Google: [managing multi-regional sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites) and [localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions) (a folder per language, no redirect, complete `hreflang`), [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)

This section decides how, not when. The conditions under "When the work is justified" above, and `.cursor/rules/architecture-guardrails.mdc`, still decide when. The build order and its issues (#299 to #303) are Phase 3 in [roadmap.md](./roadmap.md).

---

## Hono API (`apps/api`)

### Role

- Source of truth for auth sessions / tokens (exact scheme TBD in implementation)
- Courses, cards, mnemonics, review grading persistence
- Shared by `apps/web` and later `apps/mobile`
- May call into `packages/core` for pure domain operations (e.g. FSRS grading via the `ts-fsrs` wrapper) so mobile/web/API never diverge on formulas

### Hosting shape

- **Production:** `api.{brand}.com`
- **Local:** `wrangler dev` on `localhost:8787`, reached through the Vite proxy at `/api/*` on the web origin. The app is mounted at `basePath("/api")`, so no path is rewritten. See [`apps/api/README.md`](../apps/api/README.md)

### Contract sharing

- Zod (and related) schemas in `packages/schemas`
- Clients validate/parse the same shapes where useful
- Prefer **stable error codes** in API responses; clients map codes → localized strings ([i18n.md](./i18n.md))

### Auth implications for multi-client

Design auth knowing three consumers will exist:

1. Web app on `{brand}.com`
2. Public pages on the same site (static HTML with no session in it; session-aware parts load in the browser)
3. Native apps (often bearer tokens / secure storage rather than first-party cookies alone)

Do not paint into a cookies-only corner that makes mobile miserable — or a tokens-only corner that makes web XSS-sensitive without thought. Record the chosen pattern in this doc when implemented.

---

## Packages and sharing matrix

| Package | Web | API | Mobile | Notes |
| --- | --- | --- | --- | --- |
| `packages/core` | ✓ | ✓ | ✓ | Pure TS domain (Evaluator, Rating Mapper, FSRS-7 via `ts-fsrs`, session reducer); **no React, no DOM, no RN** (#132) |
| `packages/schemas` | ✓ | ✓ | ✓ | Zod contracts, env schemas (split per-app env exports as needed) |
| `packages/ui` | ✓ | — | — | shadcn / Base UI — **web only** |
| `packages/ui-native` | — | — | ✓ | Optional; RN primitives |
| Design tokens (future small package or shared JSON) | ✓ | — | ✓ | Colors, type scale, space — not components |

### Rules

- **New domain logic** → prefer `packages/core` + tests.
- **New state transitions** (study session, grading flow) → pure reducer in `packages/core` + tests; `apps/web` only wraps it in `useReducer`. See [state-management.md](./state-management.md).
- **New HTTP/API shapes** → `packages/schemas`.
- **New button/input** → `packages/ui` for web; never assume it ports to RN.
- **Do not** put marketing page sections into `core`.

---

## Routing & path conventions (product)

Exact paths can evolve; conventions should not.

| Concern | Convention |
| --- | --- |
| Marketing home | `/` always addressable as marketing (see [product-ux.md](./product-ux.md)) |
| Course catalog | `/courses` and `/courses/$courseId` are public; adding a course and studying it need a session (#174) |
| Post-login default | `/dashboard` **or** `/learn` — choose one primary; redirects may alias |
| Auth | `/signin`, `/signup` (names flexible; stay under obvious paths) |
| Languages | English at the root, each other language in a folder: `/es/pricing`. App paths have no language folder (#178) |
| App namespace | Not needed: one app owns every path (#178). If path collisions ever appear, mount product under `/app/*` **on the same host** — still not `app.` subdomain |
| API | Not under learner-facing documentation as a thing to memorize |

If a path prefix is ever needed, it is an infrastructure convenience and must remain linked from marketing as “Open app,” not as a second brand website.

---

## Edge routing sketch (Phase 3)

Illustrative only. One Worker, the gate, decides in this order:

```text
{brand}.com/api/*        →  apps/api (Hono), over the service binding
{brand}.com/courses*     →  with a session cookie: the client-rendered app
                            without one: the static page
{brand}.com/es/*  …      →  the static page for that language
{brand}.com/  /pricing … →  the static page
{brand}.com/dashboard*  /study/*  /settings  /signin  /signup
                         →  the client-rendered app
api.{brand}.com/*        →  api (Hono)
```

Static files are served by Cloudflare without running the Worker wherever no decision is needed.

---

## Environments

| Env | Purpose |
| --- | --- |
| Local | Bun + Vite (+ future API/mobile simulators) |
| Staging | Safe integration; separate API URL |
| Production | `{brand}.com` + `api.{brand}.com` |

Env validation belongs in `packages/schemas` (see existing `schemas` env patterns for web). Each app gets explicit required vars — do not share one mega-env blindly across marketing/web/api/mobile.

---

## Security & privacy (architecture-level)

- Assume community mnemonics and user-generated content will need moderation hooks later; keep author + locale metadata in the model.
- Localization and regional markets may imply privacy policy / data residency questions later — not blockers for Phase 1, but avoid hard-coding “US-only” assumptions into copy and legal routes without review.
- Dev inspectors (Reactotron) never run in production ([dx-tooling.md](./dx-tooling.md)).

---

## Comparison: a multi-product monorepo vs LingoBlack

| A multi-product monorepo | This product (consumer learning) |
| --- | --- |
| `marketing`, `app`, `api`, `agent` as separate hosts/brands | One learner-facing site + API host |
| Audiences include developers / multiple products | Non-technical language learners |
| Subdomains aid org/product separation | Subdomains for humans add friction |

Borrow **monorepo discipline** and **shared API** ideas. Do not borrow **app subdomain UX** for the main product.

---

## Open decisions (resolve at implementation time)

Record the outcome here when chosen:

| Topic | Options | Status |
| --- | --- | --- |
| Post-login canonical path | `/dashboard` vs `/learn` | **Chosen: `/dashboard`** (active study sessions use `/study/$courseId`) |
| Auth mechanism | Cookie session vs JWT/bearer hybrid | Better Auth since #108 (before it, a seeded test user, then a real `users` row from #106). `users` already has Better Auth's core user fields |
| Auth route ownership | App only vs lightweight marketing links out | **Chosen: the app owns `/signin` and `/signup`**, client-rendered, with no language folder (#178) |
| What is server-rendered or static | Every public page (marketing, legal, catalog, course overviews) vs marketing pages only | **Chosen: every public page is a static file; the web app starts at sign-in** (#178, 2026-12-11) |
| How the public catalog is rendered | Static, rebuilt on course import vs rendered per request from D1 vs edge-cached | **Chosen: static, rebuilt on course import** (#178). On demand behind Workers Cache later, on a paid plan. Client-rendered in `apps/web` until Phase 3 is built (#174) |
| Rendering tool for public pages | Astro vs TanStack Start vs prerendered Vite routes vs HTML from the Worker | **Chosen: TanStack Start, in `apps/web`** (#178), if its trial passes. Astro is the fallback |
| Language URLs for public pages | A folder per language vs a subdomain per language vs switching by cookie or browser language | **Chosen: a folder per language, English at the root** (`/es/pricing`), no redirect by browser language (#178) |
| App path prefix | Root paths vs `/app/*` | **Chosen: root paths.** One app owns every path (#178) |
| Hosting | Cloudflare-centric (already in repo tooling) vs other | Lean current stack unless requirements change |
| SRS scheduler | Hand-rolled SM-2 vs FSRS (`ts-fsrs`) | **Chosen: FSRS-7 via `ts-fsrs` wrapper in `@workspace/core`** (#130, #132) |

---

## Related rules

- `.cursor/rules/architecture-guardrails.mdc` — do not introduce `app.` subdomain UX, a second web frontend, or rendering work outside Phase 3
- `.cursor/rules/product-ux.mdc` — homepage and nav behavior
- `.cursor/rules/lingoblack-stack.mdc` — current implementation stack
- `.cursor/rules/react-state.mdc` — state ownership and reducer-first conventions ([state-management.md](./state-management.md))
