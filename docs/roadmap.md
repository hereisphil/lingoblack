# Roadmap

**Status:** living plan (not a sprint board).  
**Brand:** LingoBlack, with Klopo the blacksmith as mascot. Called Memli until 2026-11-28 (#215, [rebranding/decision.md](./rebranding/decision.md)). Domain examples below use `{brand}.com`, which is `lingoblack.com`.  
**Last checked:** 2026-12-21.

This document is the **hub**. It sequences work and points at deeper docs. It does not replace GitHub issues for tracking execution.

---

## North-star outcomes

1. **Best UX for non-technical learners** — one consumer hostname; users never need to remember `app.*`.
2. **Clear separation of concerns over time** — marketing site, authenticated web app, shared API, and eventually mobile — without fragmenting the user journey across subdomains.
3. **Ship a real learning loop first** — courses, visual/story mnemonics, and FSRS (`ts-fsrs`) SRS review — before real auth boilerplate or speculative platform splits.
4. **LATAM-ready foundations** — plan and prepare i18n early; full translation can follow once UI chrome stabilizes.
5. **Mobile when the API and domain model are stable** — React Native shares logic and schemas, not web DOM components.

---

## Where it stands (2026-12-21)

| Area | Today |
| --- | --- |
| Product | Live on [lingoblack.com](https://lingoblack.com/) since 2026-11-29, in an invite-only beta that opened on 2026-11-22. Two starter courses, Spanish (130 words) and French (128), with a memory story on 140 of the 258 words |
| Sign-in | Better Auth: email and password, Google and passkeys. Invite-only (#191). Account emails are off on production until Workers Paid (#175) |
| Monorepo | Turborepo and Bun, at the repository root |
| Web | One Vite and React app, `apps/web`. TanStack Router route groups: `_marketing`, `_auth`, `_catalog`, `_app`, `_session` |
| Shared packages | `packages/core` (answer checking, FSRS-7 through `ts-fsrs`, the session reducer), `packages/schemas` (Zod contracts), `packages/ui` (shadcn on Base UI) |
| API | `apps/api`: Hono on a Cloudflare Worker, Drizzle and D1. No public address: the gate Worker reaches it through a service binding, and `apps/web` proxies `/api/*` to it in development |
| Hosting | Cloudflare Workers Free, staging and production. 11.17 USD a year for the domain |
| i18n | English only. Strings are whole sentences formatted through `Intl`, a lint rule blocks hard-coded text, and the pseudo-locales check layouts. No message library yet (Phase 2) |
| Mobile | Not started |
| DX inspectors | TanStack Router Devtools in development; Reactotron deferred |

The route groups already encode the public/app boundary. Since #178 the plan is to keep one frontend: the public pages become static HTML built from the same app (Phase 3).

---

## Principles that govern every phase

These are non-negotiable unless an ADR explicitly overturns them. Details live in linked docs.

| Principle | Summary | Deep dive |
| --- | --- | --- |
| One consumer site | Marketing + web app on `{brand}.com` (paths, not `app.` subdomain) | [architecture.md](./architecture.md), [product-ux.md](./product-ux.md) |
| `/` stays reachable | Never lock logged-in users out of marketing; no “logout to see the homepage” trap | [product-ux.md](./product-ux.md) |
| API may use a subdomain | `api.{brand}.com` is fine — humans do not type it | [architecture.md](./architecture.md) |
| UI locale ≠ learning language | Spanish chrome while studying Japanese must be possible | [i18n.md](./i18n.md) |
| Share domain, not DOM | `packages/core` + `packages/schemas` are the mobile/web bridge; shadcn stays web | [mobile.md](./mobile.md), [architecture.md](./architecture.md) |
| State has an owner | Server → TanStack Query, URL → Router params, lifecycle → `useReducer` in `packages/core`; one `useState` per component, lint-enforced | [state-management.md](./state-management.md) |
| Dev tools stay in DEV | Reactotron and similar must not ship to production bundles | [dx-tooling.md](./dx-tooling.md) |

---

## The plan

Phases 0 and 1 are done: the beta went live on 2026-11-22, and most of what was cut to ship it has shipped since, including Google sign-in and passkeys (#107), security headers and a CSP (#168), pinned Actions (#171), power-user grading (#133) and a settings page. What comes next, in order:

1. **Open sign-up.** Sign-up stays invite-only until Workers Paid is on and account emails (verification, password reset, welcome) work in production (#175). Hashing a password costs about 120 ms of CPU, far over the free plan's 10 ms (#176), and without verification the sign-up form reveals who has an account. Register a DMCA agent first ([security.md](./security.md)). **It also waits until a visitor can study a course's first words before signing up** (#193, decided 2026-12-23): that had to be built first, and is (#385, #386 and #387). The feature stays off until sign-up opens, so nobody finishes a session and meets a closed door, and the two go on together.
2. **Latin American Spanish** (Phase 2 below). The strings are already whole sentences formatted through `Intl`, and a lint rule blocks hard-coded text, so this is splitting messages by language, not a rewrite.
3. **Static public pages** (Phase 3, decided in #178), the trial (#299) included. The owner confirmed this order on 2026-12-23: being found matters little while the beta is invite-only.
4. **Community mnemonics with pictures** (#187), the original idea. It needs storage, the owner's approval of each mnemonic before others see it ([security.md](./security.md#community-content)), and the DMCA agent, and the starter mnemonics should show they help first.
5. **The Expo app** (Phase 4).

**The question that matters most is still open:** do the mnemonics help people remember, or do they only look nice? The data is already there: 118 of the 258 starter words have no story yet, and the `reviews` table in D1 logs every review ([`apps/api/README.md`](../apps/api/README.md#review-log)), so retention on words with a mnemonic can be compared with retention on words without one. Nobody has run it yet, and it needs more learners first.

### What the beta taught

- **Measure the platform's limits before a phase starts, not in its last week.** One CPU number changed the whole sign-up plan. Before picture uploads or the Expo app, measure the expensive thing first: CPU, storage, bandwidth, D1's reads and writes.
- **Budget CI time like a feature.** The browser suite reached 881 tests and hit `validate`'s 15-minute limit (#190). A new test suite says how long it adds.
- **Automation that closes or deletes things gets tested like code that deletes data.** The workflow that closed issues once closed four because a pull request only mentioned them (#199).
- **Cut on purpose, and say so.** Every cut feature gets an issue, so "not finished" reads as "chosen to wait" and nothing is lost.
- **Merge methods are decided before the first release:** merge commits everywhere, and squash is turned off ([CONTRIBUTING.md](../CONTRIBUTING.md)). A squash into `main` once cost a conflict in four files (#203).

---

## Phase overview

```text
Phase 0  Brand & docs hygiene          Done: LingoBlack, live 2026-11-29 (#215)
Phase 1  Core web product + Hono API   Done: the beta, 2026-11-22
         Open sign-up (#175)           ← next, once the first words are built (#385, #386, #387)
Phase 2  i18n foundations + es-419
Phase 3  Public pages as static HTML  (one React app through TanStack Start, same domain; #178)
Phase 4  Mobile (Expo / React Native)
Phase 5  DX hardening (Reactotron with mobile, etc.)
```

Phases can **overlap lightly**, but **do not** pull Phase 3–4 implementation forward at the expense of the learning loop. Community mnemonics (#187) fit between Phase 3 and Phase 4, as [the plan](#the-plan) orders them.

---

## Phase 0 — Brand & documentation hygiene

**Goal:** Keep naming and docs honest during the Memli → LingoBlack rename (#215). **Done:** live as LingoBlack on 2026-11-29.

### Do

- **LingoBlack** is the decided public brand (2026-11-28), and FluentVine is dropped. The rename ran in six stages, one pass per layer, and was live on 2026-11-29 ([the plan](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/plan.md)).
- Keep code, package and Worker names stable until their stage (Stage 4 and Stage 5 of the plan).
- Update user-visible strings, meta titles, logos, and Cursor brand rules in one coordinated pass (Stage 2 and Stage 3 of the plan).
- Keep this `docs/` tree as the decision log; link GitHub epics here when they exist.

### Do not

- Rename internal names mid-feature (“memli” → “lingoblack” churn). The folder, package and Worker renames each get their own pull request.
- Scatter brand-only renames across unrelated PRs.

### Exit criteria

- [x] Public name decided: LingoBlack, with Klopo as mascot (2026-11-28)
- [x] Domain bought: `lingoblack.com` (2026-11-28)
- [x] Trademark searched: no exact match for LINGOBLACK or KLOPODO in classes 9 and 41 (2026-11-28)
- [x] Logo drawn: the black diamond mark (#215, Stage 2)
- [x] One handle picked for every network: `lingoblackapp` (`LingoBlack` is taken on X)
- [x] README + marketing chrome + Cursor brand section updated together
- [x] This roadmap’s brand note refreshed

---

## Phase 1 — Core web product + shared Hono API

**Goal:** A learner can study language courses with visual/narrative mnemonics and complete persistent FSRS SRS review sessions on the web, backed by a shared Hono + Drizzle + D1 API and real authentication.

**Done.** It shipped as the beta on 2026-11-22. [CHANGELOG.md](../CHANGELOG.md) has the record, and the weekly course milestones it was built in are kept at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/roadmap.md).

What it settled, and later phases keep:

- `_marketing`, `_auth`, `_catalog`, `_app` and `_session` stay in one React app. After sign-in a learner lands on `/dashboard`, and sessions run at `/study/$courseId`. A signed-in learner can still open `/` ([product-ux.md](./product-ux.md)).
- `apps/api` is the one backend, for the web app and the future mobile app. Its session strategy was chosen with both in mind ([architecture.md](./architecture.md), [mobile.md](./mobile.md)).
- Domain logic that can be pure TypeScript lives in `packages/core`, and contracts in `packages/schemas`.
- No English UI copy in `packages/core`, the API returns error codes rather than sentences, and content carries its own language, apart from the UI's ([i18n.md](./i18n.md)).

### Exit criteria

- [x] Auth works against Hono API
- [x] Dashboard + review session loop usable on web
- [x] `packages/core` FSRS wrappers + session reducers covered by Vitest for grading behavior you rely on
- [x] UX rules for `/` and post-login navigation respected
- [x] Schemas/API avoid baking “one language field” that conflates UI locale and learning language

---

## Phase 2 — i18n foundations + Latin America

**Goal:** The product can present UI in Latin American Spanish without a rewrite, and learning content is language-aware.

**Primary locale pair:** `en` + `es-419` (Latin American Spanish).  
**Later candidate:** `pt-BR` if Brazil is confirmed as a major market (Portuguese — not a Spanish variant).

### Do

- Introduce an i18n approach for web UI chrome (library choice documented in [i18n.md](./i18n.md) when selected).
- Extract stable app strings (auth, dashboard, session, settings).
- Ship a locale preference (profile and/or `Accept-Language` with explicit user override).
- Ensure content entities carry locale/language metadata.
- Use `Intl` for dates/numbers; store instants in UTC/ISO.

### Do not

- Block Phase 1 on perfect translations.
- Over-split `es-MX` vs `es-AR` on day one.
- Translate the entire marketing site before the app chrome is stable (marketing i18n pairs well with Phase 3).

### Exit criteria

- [ ] UI locale and learning language are distinct in settings and data model
- [ ] `es-419` covers primary authenticated chrome
- [ ] New user-facing strings have a clear place to land (no drive-by hardcoded English in new features without messages)
- [ ] Content model supports non-English courses/mnemonics

Deep dive: [i18n.md](./i18n.md).

---

## Phase 3 — Public pages as static HTML (one React app, same domain)

**Goal:** Every page a visitor can open without signing in arrives as real HTML, in each language, **without** changing the consumer URL mental model and without a second frontend.

**Decided in #178 (2026-12-11).** `apps/web` moves to TanStack Start and builds every public page to a static file. Until then this phase planned a second app in Astro; Astro is now the fallback. The decision, its reasons and what would change it are in [architecture.md](./architecture.md), "What gets server-rendered". Its sources are listed there too.

### Target UX (unchanged from Phase 1)

- `{brand}.com/` → marketing, always available, as static HTML
- `{brand}.com/dashboard` (and other app paths) → the client-rendered app
- Optional soft “welcome back” on `/` with **Open app** CTA — never a hard lock-in redirect that makes marketing unreachable
- `/signin` and `/signup` belong to the app: client-rendered, with no language folder
- The public course catalog (`/courses`, `/courses/$courseId`, #174) is static HTML for a visitor. A signed-in learner still gets it inside the app, with the courses they added
- English stays at the root. Each other language gets a folder (`/es/pricing`), and nobody is redirected by their browser's language

### Target engineering

| Deployable | Role | User-facing host |
| --- | --- | --- |
| `apps/web` (React / TanStack Start) | Landing, pricing, blog, about, legal, the course catalog and course overviews as static files. Sign-in, the dashboard, study sessions and settings client-rendered | `{brand}.com` |
| `apps/api` (Hono) | Shared backend | `api.{brand}.com` |

The gate Worker stays in front of every path, so there is **one site** in the browser’s address bar and one deployable behind it. Nothing is rendered per request on the free plan.

### Build order

Each step is its own issue, opened from #178 on 2026-12-11.

1. **The trial (#299).** Convert `apps/web` to TanStack Start with every page still client-rendered. It passes when the browser tests are green, one public page builds to static HTML under the current Content Security Policy, and that page ships less JavaScript than today. If it fails, this phase goes back to Astro.
2. **Static landing and legal pages (#300),** with titles and descriptions from the SEO table ([seo.md](./seo.md)).
3. **Static catalog and course pages (#301),** a rebuild at the end of a course import, and the gate's session-cookie check for `/courses*`.
4. **The Worker only where it is needed (#302). Built on 2026-12-11, ahead of the trial:** security headers from a `_headers` file, and `run_worker_first` narrowed so the static folders skip the Worker. A visitor's home page went from 49 Worker requests to 2 against the free plan's 100,000 a day. Pages still run the Worker until steps 2 and 3 make them static files.
5. **Language folders (#303),** language links and a sitemap, together with the Phase 2 message library.
6. **The catalog word count fix,** a task on #178 itself. Done on 2026-12-11: the catalog counts only published courses' cards, and the dashboard only the learner's own courses.

### Why wait until after Phase 1

- Converting the app's build before the product loop exists is risk with no learner to benefit.
- SEO and speed gains matter most when marketing content and traffic exist. The beta is invite-only, and real HTML is what makes a site findable.
- Route groups in today’s `apps/web` already mirror the public/app boundary.

### Exit criteria

- [x] The rendering research (#178) is done and its decision is written in [architecture.md](./architecture.md)
- [ ] The trial has passed, or the phase has gone back to Astro
- [ ] Marketing and legal pages are static HTML
- [ ] A course overview opens as real HTML from a shared link, signed out
- [ ] A public page shows its content with JavaScript off, and ships less JavaScript than the 187 KB (gzipped) the home page needed on 2026-12-10
- [ ] The Content Security Policy still allows no inline script except by hash
- [x] The Worker no longer runs for every file (#302)
- [ ] Each language has its own folder, with complete language links and a sitemap
- [ ] Logged-in users can still open `/` and reach marketing content
- [ ] Deploy docs updated for the prerender step

Deep dive: [architecture.md](./architecture.md), [product-ux.md](./product-ux.md).

---

## Phase 4 — Mobile (React Native / Expo)

**Goal:** Learners can review on iOS and Android — the habit loop language apps need.

### Do

- Add `apps/mobile` (Expo recommended unless requirements force otherwise).
- Reuse `packages/core` and `packages/schemas` aggressively.
- Share **design tokens** (color, type, space); build RN UI primitives separately (`packages/ui` / shadcn remain web-only).
- Authenticate against the same Hono API.

### Do not

- Expect to reuse shadcn/Base UI DOM components on native.
- Start mobile before API contracts and SRS behavior are trustworthy.
- Introduce Reactotron as a blocker — it is optional DX (Phase 5 / alongside mobile).

### Exit criteria

- [ ] Sign-in + sync + review session on device against staging/production API
- [ ] Shared grading logic comes from `packages/core`, not a forked mobile copy
- [ ] Basic offline or poor-network story considered (even if v1 is online-only — document the choice)

Deep dive: [mobile.md](./mobile.md).

---

## Phase 5 — DX hardening (including Reactotron)

**Goal:** Better debugging for complex client state and native builds — without affecting production UX.

- Reactotron is **dev-only**, gated behind development builds.
- Prefer introducing it when **React Native** work begins (highest payoff); optional earlier for web if it helps, still DEV-gated.
- Production bundles must not include Reactotron connect code.

Deep dive: [dx-tooling.md](./dx-tooling.md).

---

## Suggested monorepo shape (target)

```text
lingoblack/       # the repository root since #336
  apps/
    web/           # React app (exists today; builds public pages to static HTML in Phase 3, #178)
    api/           # Phase 1 — Hono
    gate/          # The gate Worker in front of both (#334)
    mobile/        # Phase 4 — Expo / RN
  packages/
    core/          # pure domain (FSRS via ts-fsrs + reducers) — share everywhere
    schemas/       # Zod / shared contracts — share everywhere
    ui/            # web shadcn — web only
    ui-native/     # optional Phase 4+
    typescript-config/
    eslint-config/
  docs/            # you are here
```

Today `apps/web`, `apps/api` and `apps/gate` exist among the apps; that is expected.

---

## Decision log (short)

| Decision | Choice | Rejected alternative | Why |
| --- | --- | --- | --- |
| Marketing vs app URLs | Same hostname, path-based | `app.{brand}.com` for humans | Non-technical users should not manage subdomains |
| API hostname | `api.{brand}.com` OK | Forcing everything same-origin forever | API subdomain is invisible to learners; fine for CORS/cookies design |
| Homepage when logged in | `/` remains marketing (or soft welcome + CTA) | Hard redirect `/` → dashboard always | Avoid Vercel-style “can’t see marketing without logout” |
| Public page rendering | Static HTML built from the one React app, through TanStack Start. Nothing rendered per request on the free plan (#178, 2026-12-11) | A second app in Astro (the plan until then, now the fallback), React rendering wired by hand, HTML from the API, keeping a heavy SPA forever for marketing | A course page is read by a visitor and used by a learner, so two apps would draw it twice in every language. One app keeps the i18n lint rule, the formatters and the pseudo-locale checks on public pages, and has no seam at sign-up. It starts with a trial. Detail: [architecture.md](./architecture.md) |
| Course catalog access | Public: anyone can browse courses and read an overview (#174) | Catalog only after sign-in | A visitor should see what they can learn before making an account. Adding and studying still need a session |
| Way into sign-up | Only from a course: `/signup` without one goes to the catalog welcome, and sign-up adds the course (#198, 2026-11-22) | Sign-up from anywhere, then pick a course on the dashboard | A new learner should land in a session, never on an empty dashboard |
| Study before sign-up | Decided (#193, 2026-12-23; #385 to #390). The catalog sends the words (#385) and the session page is built, switched off (#386, `/first-words/$courseId`, `VITE_FIRST_WORDS=1`). Keeping and saving the answers is built too (#387). The counts (#388) are not built yet. A visitor studies a course's first 5 words, the answers wait in their browser for up to 3 hours, and a new account saves them. Opening sign-up waits until this is built (#385, #386 and #387), and the two go on together. Measured by counts from course page to next-day return, and five watched first visits | Guest accounts on the server, a one-word taste, asking for the account first, an A/B test | The session is the best pitch, and it needs no new writes or personal data before consent. An A/B test would take years at the traffic we plan for. Detail: [research/study-before-signup.md](./research/study-before-signup.md) |
| Which pages are static | Every public page, the catalog and course overviews included. The web app starts at sign-in and stays client-rendered (#178, 2026-12-11) | Marketing pages only; rendering the catalog per request | A shared course link should show the course. Server rendering typically needs 10 to 20 ms of CPU where the free plan allows 10, and a static file is free. The catalog is rebuilt when a course is imported |
| Language URLs | A folder per language on the same host, English at the root: `/es/pricing`. No redirect by browser language (#178, 2026-12-11) | A subdomain per language, switching by cookie or `Accept-Language` | Google asks for one URL per language and against automatic redirects, and folders keep the one-hostname rule |
| Number of web frontends | One (#178, 2026-12-11). A folder moves to another builder only on the triggers in [architecture.md](./architecture.md) | Splitting marketing into its own app, at once or after the core learning loop | Focus and shipping risk, and the public pages share too much with the app |
| Mobile | React Native (Expo) | Separate native rewrite / delay forever | Share TS domain; phones are core for language habits |
| First non-English UI | `es-419` | Many regional `es-*` at once | LATAM reach without combinatorial explosion |
| Reactotron | Dev-only; lean toward RN timing | Always-on in production | Zero user impact; DX only |
| Analytics | PostHog Cloud (EU, free plan) in cookieless mode, production only (#211, 2026-11-27) | Plausible (9 USD a month), Google Analytics (needs a cookie banner) | Free, no banner, and an official Expo SDK for Phase 4. Detail: [analytics.md](./analytics.md) |
| SEO | 14 specific keywords, one page each, with metadata in one table and no keywords meta tag. Google, the Bing family and Brave (#212, 2026-11-27) | Generic keywords ("learn Spanish"), Google only, paid keyword tools | A new site can't win generic terms, Bing's index also feeds Yahoo, DuckDuckGo and Copilot, and the budget is 0 USD. Rendering stays with #178. Detail: [seo.md](./seo.md) |
| Marketing | X and LinkedIn first, posted by the owner. Reddit and Discord in a small dose. Offline: meetups, mnemonic cards with a QR code, class packs. Experts hired to advise, not to post (#213, 2026-11-27) | Facebook and Instagram, paid ads, ad pixels, a hired social media manager | The owner will keep those two channels up, a pixel would break the no-cookies promise, and the budget starts at 0 USD. Detail: [marketing.md](./marketing.md) |
| AEO (answer engines) | 20 prompts on five assistants, run by hand each month, with mentioned, cited and recommended tracked apart. One description and one facts table everywhere. AI crawlers allowed. Cloudflare Search for Agents when the domain exists (#214, 2026-11-28) | A paid AEO tracker (144 USD a month), `llms.txt`, Cloudflare Markdown for Agents (Pro plan), seeded mentions | Google calls it "still SEO", so it builds on #212. The budget is 0 USD, and Search for Agents is on the Free plan but needs a zone, so it waits on #175. Detail: [aeo.md](./aeo.md) |
| Brand | LingoBlack, with Klopo the blacksmith as mascot. The mark is a black diamond, the sign for an expert ski run (#215, 2026-11-28) | FluentVine (the earlier plan), IronLingo, Klopodo as the product name, keeping Memli | It says premium and difficult, which is who the product is for, and `memli.com` is taken. Detail: [rebranding/decision.md](./rebranding/decision.md) |

When a major decision flips, update this table and the relevant deep-dive in the same PR.

---

## Tracking on GitHub

- **No milestones.** Each issue has a type (Bug, Feature or Task) and labels for its area. `up-next` marks the few issues to do next, in the order of [the plan](#the-plan), and `backlog` marks the rest.
- **Issues** only for near-term work. A later idea gets one issue, not a tree of them.
- An issue that changes this plan links back here, and this file is updated in the same pull request.

---

## Related Cursor rules

Always-on coding guardrails (short form of the principles above):

- `.cursor/rules/product-ux.mdc`
- `.cursor/rules/i18n-foundations.mdc`
- `.cursor/rules/architecture-guardrails.mdc`
- `.cursor/rules/lingoblack-stack.mdc` (stack + brand)

If a rule and a doc disagree, **fix the mismatch** — docs win for intent; rules win for “what the agent must not do in this PR.”
