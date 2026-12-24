# Security & compliance

What LingoBlack enforces today, where each rule lives in the code, and what is still open. The first audit was #111, in November 2026. The second ran on 2026-12-23 (#186, commit `7bc3e26`) with the `security-audit` skill's `standard` profile, and stopped before that profile's last coverage check. It covered the API, the gate, the web app, the workflows and dependencies, the agent skills and the owner's runbooks, on local copies only. Staging, production and the settings kept at Cloudflare, Google and PostHog were not tested. The research behind it is in [R9](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/research/R9-Notes.md), at the tag `capstone-final` at the repository root.

Update this file when a rule changes. A rule listed here should have a test or a CI check behind it.

## The API (`apps/api`)

### Every input is checked

| Rule | Where | Test |
| --- | --- | --- |
| Every body, query string and path param goes through a `@workspace/schemas` Zod schema before a route reads it | `validate()` in `apps/api/src/lib/validate.ts` | `routes/*.test.ts`, "answers INVALID_REQUEST for …" |
| A write (`POST`, `PUT`, `PATCH`, `DELETE`) must carry the app's own `Origin`, or it answers `FORBIDDEN` | `requireSameOrigin` in `apps/api/src/lib/same-origin.ts` | `same-origin.test.ts` |
| A JSON body must be sent as `Content-Type: application/json`. A cross-site form can only send form or plain-text bodies, so this also refuses a forged write | `isJson()` in `validate.ts` | `reviews.test.ts` |
| A body is at most 64 KB on LingoBlack's own routes (#182) and on every `/api/auth/*` route (#395), JSON or not. It is refused by its `Content-Length` or as it streams in, before it is read in full or parsed | `MAX_JSON_BODY_BYTES` and `limitBody` in `apps/api/src/lib/validate.ts`. `validate()` mounts it for a JSON body, and `app.ts` in front of Better Auth | `reviews.test.ts`, "refuses a body over the size limit…", and `auth-routes.test.ts`, "a body over the size limit on an auth route" |
| A body sent to the analytics proxy is at most 1 MB, PostHog's batches being bigger than a review batch. It is refused the same two ways, and a method or path the proxy doesn't forward is refused before any of its body is read (#395) | `PULSE_BODY_LIMIT` in `apps/api/src/routes/pulse.ts` | `pulse.test.ts`, "a body over the size limit on /api/pulse" |
| In front of all of it, Cloudflare takes a request body of at most 100 MB for `lingoblack.com`. Read on 2026-12-23 from the zone's own setting in the dashboard (Network, "Maximum Upload Size"), on the Free plan, where it can't be lowered. The limits above are far below it | Cloudflare, not this repository | None: check the setting again if the plan changes |
| Ids (course, card, mnemonic) are 1 to 64 characters, and only `a-z`, `0-9`, `.`, `-` and `_`, never `.` or `..` alone. They reach URLs and file names, so `../`, `/` and `%` are refused (#185) | `idSchema` in `packages/schemas/src/content/id.ts` | `id.test.ts`, `courses.test.ts`, `reviews.test.ts`, `course.test.ts` |
| A course's title and a card's term, answers, phonetic and example have maximum lengths, so one card can't fill a session (#185) | `MAX_COURSE_TITLE_LENGTH` and `CARD_TEXT_LIMITS` in `packages/schemas/src/content/` | `course.test.ts` |
| One `POST /api/reviews` holds at most 100 reviews (`MAX_REVIEWS_PER_REQUEST`, 500 until #182), and each `reviewId` is a UUID. The web app sends unsaved reviews 100 at a time | `submitReviewsRequestSchema` in `packages/schemas/src/srs/review.ts` | `reviews.test.ts` |
| Time zones must be real IANA zones | `timeZoneSchema` | `courses.test.ts`, `history.test.ts` |
| SQL is always parameterized. Routes call Drizzle, never build SQL strings | `apps/api/src/db/*` | — |

### The client reports, the server decides

- A review says what happened (the card and the outcome), never a schedule. The server loads the saved progress and runs FSRS with `@workspace/core` (`apps/api/src/lib/review-batch.ts`).
- The server's clock decides when a review happened. Client times only keep the gaps between reviews in one request, never more than a day.
- A client-made `reviewId` makes a retried request count once. It is unique per learner, not across them: the `reviews` key is `(user_id, id)`, so a learner who reused or guessed another learner's id can't make the API drop that learner's review as a repeat (#185, migration `0015`).
- Response times are capped again on the server (`capElapsedMs`).

### Errors never leak

- Every error is `{ "error": { "code": "…" } }` with a stable code (`apps/api/src/lib/errors.ts`). No sentences, stack traces or SQL errors.
- A thrown error is logged on the server, without a query's values ([Logs and privacy](#logs-and-privacy)), and answered as `INTERNAL_ERROR` (`app.onError`). An unexpected error inside Better Auth takes the same path (#186). Unknown routes answer `NOT_FOUND`.

### Origin and exposure

- **No CORS on purpose.** The web app and the API share one origin. Locally, Vite proxies `/api/*`. On staging, the gate Worker sends `/api/*` to the API through a service binding.
- **No public URL.** `lingoblack-api-staging` and `lingoblack-api-production` each have `workers_dev: false` and `preview_urls: false` (`apps/api/wrangler.jsonc`). Each is only reachable through its gate Worker's `API` binding. The top level of that file sets both too, so a `wrangler deploy` without `--env` cannot publish a public `lingoblack-api` (security audit, 2026-11-20).
- **One address, HTTPS only.** Production is `https://lingoblack.com`. Two settings on the Cloudflare zone, not in this repository, send everything else there (2026-11-29, #215): **Always Use HTTPS** answers plain `http://` with a 301, and a redirect rule sends `www.lingoblack.com` to the bare domain with the path and query kept. `www` is a proxied `AAAA 100::` record that exists only for that rule. A custom domain does not force HTTPS by itself, as `workers.dev` did: before the setting, `http://lingoblack.com` served the app unencrypted. A third zone setting, **Minimum TLS Version** at **TLS 1.2** (SSL/TLS, Edge Certificates), refuses TLS 1.0 and 1.1 on `lingoblack.com` and `www` (2026-12-23, #373). Cloudflare's default is 1.0, and both hosts accepted the old versions until then. Tested with `openssl s_client` before and after: 1.0 and 1.1 now get a `protocol version` alert, and 1.2 and 1.3 connect. Rejected: a minimum of 1.3. A browser that supports 1.3 already gets it, and a 1.3 minimum could turn away older crawlers and link preview bots, which is a judgment, not something measured. If the zone is ever rebuilt, set all three again. The gate sends `Strict-Transport-Security: max-age=31536000; includeSubDomains` (#168), so a browser that has visited once never tries `http://` again, on `lingoblack.com` or any subdomain, for a year. Every subdomain must serve HTTPS for that reason. It is not on the preload list: getting off it takes months, so that waits until the domain has run on HSTS for a while.
- **Staging is gated.** The gate Worker (`apps/gate/src/index.ts`) checks basic auth with a timing-safe compare, and it fails closed if its secrets are missing. It is closed by default: only `ENVIRONMENT` set to exactly `production` (top-level `vars` in `apps/gate/wrangler.jsonc`) skips the password, so a missing or mistyped value asks for it rather than opening staging (#184). It has no attempt limit, so it refuses to open with a password under 24 characters, which no guessing gets through. Make one with `openssl rand -base64 18` or longer, set it with `bun run wrangler secret put BASIC_AUTH_PASS --env staging` at the repository root, and set a new one whenever someone leaves the beta group. It drops the `Authorization` header before forwarding `/api/*`, so the staging password never reaches the API Worker, which signs in with cookies (#184). Tested in `apps/gate/src/index.test.ts`, which `turbo test` runs with every other workspace.
- **Security headers on every answer** (#168, #302). One list, `SECURITY_HEADERS` in `apps/gate/src/security-headers.ts`, and two ways out. The gate Worker sets them on everything it sends (`withSecurityHeaders`): pages, `/api/*` answers, the staging gate's `401` and the `503` without an API. Cloudflare sets them on the files it serves without running the Worker, from `apps/web/public/_headers`. That file is written from the same list (`bun run headers:write` at the repository root), and `apps/gate/src/security-headers.test.ts` compares the two, so a header changed in one place fails CI until the file follows.
  - **`Content-Security-Policy`**: scripts, styles, images, fonts and requests from LingoBlack's own origin only, no plugins, no `<base>`, forms posting only to us. No `'unsafe-inline'` and no `'unsafe-eval'`. The one inline script, the theme script in `apps/web/index.html`, is allowed by its SHA-256 hash, and `apps/gate/src/security-headers.test.ts` hashes the file, so editing the script without the hash fails CI. The theme switch pauses transitions with a class, not an injected `<style>`, which the policy would refuse. No image host but our own: when learner uploads get one (#187), it goes in `MNEMONIC_IMAGE_HOSTS` and `mnemonicImageSrcSchema` together.
  - **`frame-ancestors 'none'`**, and **`X-Frame-Options: DENY`** for older browsers, keep every site from showing LingoBlack in a frame (clickjacking).
  - **`X-Content-Type-Options: nosniff`** keeps a browser from reading a file as a type other than the one sent.
  - **`Referrer-Policy: strict-origin-when-cross-origin`** tells other sites only that a visitor came from LingoBlack, never which page.
  - **`Strict-Transport-Security`**: see "One address, HTTPS only" above.
  - The e2e suite runs against the Vite dev server, which sends none of these, so it never sees the policy. A change that loads something new from another host (a font, a picture, a script) needs a check through the gate. `apps/gate/src/index.test.ts` checks every header on an HTML page and an `/api/*` answer on production and staging, on the `401`s and the `503`, and that a header the API sends can't override the gate's. `apps/gate/src/static-files.test.ts` runs the gate and Cloudflare's own file serving in the local Workers runtime with production's `assets` settings, and checks every header on an icon, an SVG, a picture, the answer for a missing file, a page and an `/api/*` answer. Both cover the headers, not what the policy blocks in a browser.
  - **Where the Worker runs** (`run_worker_first` in `apps/gate/wrangler.jsonc`). Staging: every path, because its password check has to. Production: every page and `/api/*`, never the static folders (`/assets/`, `/meaning-pictures/`, `/mnemonics/`, `/og/`, the three icon files and `robots.txt`, which crawlers ask for often, #212). For a page the Worker also writes that page's tags and sets its status, 404 for an address with no page (#212). `/api/*` answers leave with `X-Robots-Tag: noindex`, and so does every 404 and 503 page. A search engine's ownership file in `apps/web/public` is the one public file the Worker is run for: it is asked for a handful of times, and only the Worker can send an `.html` file at its exact address. A request Cloudflare answers from a file is free and unlimited. One the Worker answers counts against the free plan's 100,000 a day. Until #302 production ran the Worker for every path, and the home page was 49 Worker requests (measured 2026-12-02), roughly 2,000 page loads a day. A visitor's home page is now 2: the page and the session check (measured 2026-12-11 on a local run of production's configuration, where the page was 18 requests in all).
  - **Pages still go through the Worker**, so a page's policy never depends on `_headers` being there and right. A missing or broken `_headers` would leave a script or a picture without the headers, never a page. That changes when public pages become static files (#300, #301): then `_headers` is what protects them, and `apps/gate/src/static-files.test.ts` is the test that has to cover a page.
  - **A new top-level folder in `apps/web/public`** runs the Worker for each of its files until it is on the list. `apps/gate/src/index.test.ts` fails and names the pattern to add.
  - **What `_headers` applies to**, found on 2026-12-11 in the local Workers runtime (wrangler 4.171.0). Its rules land on a file Cloudflare serves by itself. They also land on a file the Worker fetches through its `ASSETS` binding, the app's fallback page included, so on staging and on production's pages both sides set the same header and the Worker's value is the one sent. They do not land on an answer the Worker writes itself (an `/api/*` answer, the `401`, the `503`). They do land on the answer for a file that isn't there. `/_headers` itself is not served. Confirmed on production the same day, after the first deploy with #302: all five headers on `/favicon.ico`, the entry script, a mnemonic SVG, the link preview picture, a missing `/assets/` file, `/`, `/dashboard` and `/api/health`. Check again with `curl -sI https://lingoblack.com/favicon.ico`.
  - **No long cache lifetime for the hashed files, on purpose.** #302 planned one for `/assets/`. A `Cache-Control` rule in `_headers` also lands on the answer for a missing file, and Cloudflare answers a missing `/assets/` file without the Worker. So a browser that asked for a script in the middle of a deploy, or after a rollback, would keep "not there" for as long as the rule says, a year with `immutable`, and the app would stay broken for that learner. Files keep Cloudflare's default, `public, max-age=0, must-revalidate`: the browser asks each time and gets a `304`, which is a free file request, not a Worker request. The cost is a round trip, not the quota. `apps/gate/src/security-headers.test.ts` fails if `_headers` gains a `Cache-Control` line. A long lifetime is safe only from something that sets it on a found file and nothing else.
- **One thing is cached, and it is public.** For a course page's tags the gate asks the public catalog for the course, as a visitor with no cookie, and keeps whether it exists and its public fields for 5 minutes (1 if it doesn't exist) in the Worker's Cache API, under a key no request from outside can reach (#212, `apps/gate/src/pages.ts`). Nothing about a learner is in it, and the page's own data never comes from it. Every API answer still sends `Cache-Control: no-store`. #178 decided to keep it that way for now: in Phase 3 public pages become static files, the API stays `no-store` for anything with a session, and Workers Cache stays off the gate Worker, where it would bill every request, static files included. The catalog's answer may be cached on the API side later.
- **Every route with a learner's data needs a session** (`requireViewer`, #108). `/api/health` and `/api/auth/*` answer without one. A test walks every route the API registers and expects `UNAUTHORIZED` from each one outside `/api/health`, `/api/auth/*` and `/api/catalog`, so a new route without `requireViewer` fails CI (`apps/api/src/lib/viewer.test.ts`, #113).
- **Reviews save only for the learner who made them** (#185). A tab left open across a sign-out and a new sign-in, in another tab, sends the new account's cookie. So the web app pins each review to the learner signed in as it settles and sends that `learnerId` with `POST /api/reviews`. The API answers `UNAUTHORIZED` and saves nothing when it isn't the session's learner, and the app drops those reviews instead of retrying them (`use-save-reviews.ts`). The check is on the server, so a sign-in between a check and the save can't slip past. `learnerId` is optional, so a tab still running an older build keeps saving. Tested in `reviews.test.ts` and `apps/web/e2e/api-sync.spec.ts`.
- **A session that ends mid-visit forgets everything cached for it** (#185). Any `UNAUTHORIZED` answer runs `endSession`, as signing out does, so the next visitor in that tab never sees the last learner's data, such as their Added marks on `/courses` (`apps/web/src/main.tsx`, tested in `apps/web/e2e/auth.spec.ts`).
- **Signing out clears what the browser kept for the learner** (#401). `endSession` also removes the per-learner keys in `localStorage`, which are the mnemonic chosen for each word and the next-course invitations set aside, and the address a confirmation link was just sent to. Every such key is listed in `apps/web/src/lib/learner-storage.ts`, and a new one goes there. The theme stays: it belongs to the device. Tested in `apps/web/src/lib/session.test.ts`.
- **The course catalog is public on purpose** (#174). `GET /api/catalog` and `GET /api/catalog/:courseId` answer anyone, so a visitor can browse courses before signing up. They send only published courses, each one's details and its first five words, never a draft and never anything about a learner. Each of the five words comes with what a learn session needs, so a visitor can study them before signing up (#385): its meanings, example, meaning picture, the other words with its meaning, and its most upvoted story with its picture. That is all course content. A story comes without its id, its author and its votes, and no progress is sent, even with a session. With a session they also say which courses that learner added (`optionalViewer` in `apps/api/src/lib/viewer.ts`); a visitor gets `added: false`. Tested in `apps/api/src/routes/catalog.test.ts`.
- **A draft stays hidden on every route** (#174). The catalog, `PUT` and `DELETE …/enrollment`, `GET /api/courses/:courseId/study` and `POST /api/reviews` all answer `NOT_FOUND` for a draft, the same as for a course that does not exist. `DELETE` answered `200` for any draft until #185, which told a learner that a guessed id existed. A learner who added a course before it became a draft keeps studying it (`findStudyableCourse` and `studyableCourseIdsByCard` in `apps/api/src/db/content.ts`). The study and review routes once looked a course up by id alone, so a learner who guessed a draft's id could read it and add it; a security audit found that on 2026-11-20. Tested in `apps/api/src/routes/courses.test.ts` and `reviews.test.ts`.
- **Production has its own API** (#114). `lingoblack-api-production` with its own D1 database, `lingoblack-production`, and its own `BETTER_AUTH_SECRET`. The public gate Worker, `lingoblack`, answers only on `lingoblack.com` (no `workers.dev` address) and sends `/api/*` to it with no password check. A gate without an `API` binding (a bare `wrangler dev`) still answers `/api/*` with a JSON 503.

### Community content

Mnemonics are the one place strangers' content will reach other learners.

- **No HTML from data.** A mnemonic story is typed parts (`plain`, `term`, `keyword`), never markup (`packages/schemas/src/content/mnemonic.ts`). React escapes text, and the web app has no `dangerouslySetInnerHTML`.
- **Bounded fields.** At most 24 story parts of up to 280 characters, alt text up to 250, display names up to 64.
- **Display names say what they show** (#170). `tidyDisplayName` (`packages/schemas/src/auth/display-name.ts`) runs on every name the API saves, at sign-up and on rename. It drops controls, bidi marks, zero-width and other invisible characters, private-use glyphs and the blank braille cell. It keeps the joiners Persian, Hindi and emoji need, when they sit between two characters. It joins lines and spaces into single spaces, keeps at most 4 stacked accents, and cuts at 64 characters without splitting an emoji. So no name can hide, flip the text around it, or spill over other content.
- **No learner passes for LingoBlack or Klopo** (#170, #215). `isReservedDisplayName` refuses any name that reads as either once accents, case, spacing, punctuation and common look-alikes are set aside: "LingoBlack Team", "Lingo Black", "LingoB1ack", "Kl0po", Cyrillic or fullwidth letters. Both names come from `BRAND`. The form says why, and the API refuses with `NAME_RESERVED`. A name with either inside is refused too. Names don't have to be unique, so one learner can still pick another's name.
- **Pictures only from LingoBlack's own folder** (#170). An image `src` must match `^/mnemonics/[a-z0-9]+(-[a-z0-9]+)*\.(svg|png|webp)$`, like `/mnemonics/gato.svg` (`mnemonicImageSrcSchema`). No other host, so a picture can't track who views it. No other folder on LingoBlack's origin (`/api/...` once passed), no `..` or `%2e`, no subfolder and no query string. A test checks every file in `apps/web/public/mnemonics/` against the same rule (`apps/api/src/db/seed.test.ts`).
- **SVG only from LingoBlack itself.** An SVG can carry script, and one served from LingoBlack's origin would run as LingoBlack. `/mnemonics/` is part of the built web app, so only a commit can add a file there, never a learner. Learner uploads must go to a separate host, added to the schema on purpose, and that schema must refuse SVG (#187).
- The seed file is checked against these schemas in `apps/api/src/db/seed.test.ts`, so seeded content follows the same rules.
- **Checked again on every read** (#170). `apps/api/src/db/content.ts` parses each card and mnemonic row with `cardSchema` and `mnemonicSchema` before a route sends it. A row that breaks a rule is left out, not sent: a bad mnemonic drops alone and its card keeps the rest. The log names the row's id and the broken field, never the learner's text. So a rule the database doesn't enforce, like the picture path or a story part's length, still holds once learners can write mnemonics. Tested in `apps/api/src/db/content.test.ts`, which also checks that every seeded row loads.

- **Planned: the owner approves a learner's mnemonic before anyone else sees it** (decided 2026-12-23, #187, not built). The author sees it at once. This covers the text and the picture, so strangers' content never reaches another learner unseen. The cost is the owner's time. Rejected: showing text at once and holding only pictures, and showing everything at once with only a Report button behind it.

## The database's limits (#182)

What D1 allows, so the caps in #182 can be chosen from it. Read from Cloudflare's [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) (updated 2026-11-30) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) (updated 2026-10-30) pages on 2026-12-02. Check them again before relying on a number here.

**Which plan.** Staging and production both run on the owner's Workers Free account today. Workers Paid comes with #175 (see "Password hashing and the Workers CPU limit" above), so it is the future production plan. Both databases, `lingoblack-staging` and `lingoblack-production`, sit on one Cloudflare account, next to the owner's other projects (5 databases in all on 2026-12-02).

| | Workers Free (staging and production today) | Workers Paid (production after #175) |
| --- | --- | --- |
| Largest database | 500 MB | 10 GB, and it can't be raised |
| Storage per account | 5 GB | 1 TB |
| Databases per account | 10 | 100,000 included |
| Rows written | 100,000 a day, for the whole account | 50 million a month included, then 1 USD per million |
| Rows read | 5 million a day, for the whole account | 25 billion a month included, then 0.001 USD per million |
| Past the allowance | **Blocked.** Every D1 query on the account fails until the allowance resets at 00:00 UTC | **Billed**, at the prices above. The month restarts on the subscription date |
| D1 queries per Worker request | 50 | 1,000 |
| Statements in one `batch()` | Not stated | Not stated |

The rest is the same on both plans: 100 bound values per statement (why `idGroups` exists), 100 KB of SQL per statement, and 30 seconds per query. That 30 seconds covers a whole `batch()`, not each statement in it. A batch counts as one query toward the per-request limit.

**What happens when a database is full is not documented.** The pricing page says only that once the account's storage allowance is used up, nothing new can be inserted until data is deleted. It names no error for a database at its own size cap, and doesn't say whether reads keep working. Plan for every write failing, which the API answers as `INTERNAL_ERROR`.

**Indexes count.** A write to an indexed column counts one row for the table and one for each index. Row size doesn't matter: 1 KB and 100 KB are each one row.

### What LingoBlack's routes cost

Measured on 2026-12-02 on the local D1 that `wrangler` runs for the tests (`getPlatformProxy`), by counting the `rows_read` and `rows_written` D1 reports for every query in one request. Local counts follow the same rules, but they aren't Cloudflare's bill.

| Request | Rows written | Rows read | D1 queries |
| --- | --- | --- | --- |
| `POST /api/reviews`, 1 review | 9 to 12 | 10 to 14 | 8 |
| `POST /api/reviews`, 100 reviews | about 600 | about 900 | 11 |
| `POST /api/reviews`, 500 reviews | 2,500 to 3,000 | 4,500 to 6,000 | 23 |
| `GET /api/history`, learner with 1,122 reviews | 0 | 4,490 | 4 |
| `GET /api/history`, learner with 5,122 reviews | 0 | 20,490 | 4 |
| `GET /api/courses`, same two learners | 0 | 4,160, then 8,160 | 6 |
| `GET /api/courses/:courseId/study`, 1,200-card course | 0 | 2,426 | 5 |

- **A review costs about 5 rows written**: the `reviews` row and its two indexes, and the card's `user_progress` row and its index. Each request adds about 4 more for its two `request_counts` counts. A strictly spelled word (#147) adds about 1 more, its `spelling_progress` row, and its request one query to read the track: at most 100 rows a 100-review batch, still inside the batch's statement limit.
- **A review takes about 230 bytes** of database once its indexes are counted (4,000 reviews grew the local file by 921,600 bytes).
- **History reads about 4 rows for every review the learner ever made**, not just the last 33 days. `studyQuarterHours` scans the whole log. So the cost of one page load grows forever with the learner's log.
- A 500-review batch ran locally as one `batch()` of 1,001 statements. Local `workerd` isn't proof that Cloudflare takes that many, because its limit isn't published.

### What one learner could do before #182

Written on 2026-12-02, before the caps below. The daily review budget now holds one learner to about 10,000 rows written a day, a batch to 100 reviews, and the read routes to 120 requests a minute.

- **On Free, one learner could stop the whole account in under a minute.** At 60 requests a minute of 500 reviews each, about 150,000 rows are written a minute. The account's 100,000 a day is gone after about 40 requests. From then until 00:00 UTC, every D1 query fails: every learner on production, staging, and the owner's other projects.
- **Reads do it faster, with no limit at all.** A learner with 5,000 reviews reads about 20,000 rows per `GET /api/history`. 250 page loads use up the account's 5 million a day, and nothing stops a script from sending them in a few seconds.
- **Even honest use has a ceiling on Free.** At about 10 rows written per one-review request, the whole account fits about 10,000 reviews a day, and a long-time learner's history page alone grows toward the read allowance.
- **On Paid, the same abuse would cost money instead.** 150,000 rows a minute is about 216 million a day. The month's included 50 million is gone in under 6 hours, and every day after costs about 216 USD. At 30,000 reviews a minute (230 bytes each), a database reaches its 10 GB cap in about a day, and then writes fail for everyone on it.
- The 500 MB Free cap is far off: it holds about 2 million reviews, and the daily write allowance would run out long before.

### What this means for the caps

So the limits that matter are the account's daily ones on Free, not the size of a database. That is why every task in #182 is needed before sign-up opens to the public:

- A per-learner daily review budget, small next to the account's allowance: **1,000 reviews a day** (chosen 2026-12-02, built). The app sends one review per request, so that is about 10,000 rows, 10% of the account's daily writes on Free, and still a long day for a heavy learner. The 5,000 a day #182 first suggested would let one learner use between a quarter and half of them. Raise it once production is on Paid.
- `MAX_REVIEWS_PER_REQUEST` at 100 (built 2026-12-02): about 600 rows and 11 D1 queries, well inside Free's 50 queries a request, and one `batch()` of about 200 statements.
- Rate limits on the read routes (built 2026-12-02: 120 a minute per learner), and history that loads less, because reads are what one learner can exhaust fastest. Built 2026-12-02: history loads each card once per quarter hour and counts retention in D1, and review and practice sessions send at most 100 cards (`MAX_SESSION_CARDS`). Days of study reads `study_quarter_hours`, one row per quarter hour studied, filled by a trigger, never the review log. A learner with 5,000 reviews over 100 days reads about 4,000 rows per history load instead of about 13,600 (local D1, 2026-12-02). Most of the rest is the last 33 days of reviews, which D1 still reads row by row. The limit alone isn't enough: 120 history loads a minute at 4,000 rows each still read about 480,000 rows a minute, so 5 million a day is about 10 minutes of a script. The daily review budget keeps the 33-day window under 33,000 reviews.

## Supply chain and pipeline

| Practice | Where |
| --- | --- |
| Skip any package version younger than 3 days, and save exact versions on `bun add` | `bunfig.toml` (`minimumReleaseAge`, `exact`) |
| CI installs only what the lockfile says | `bun install --frozen-lockfile` in every workflow |
| Only `lefthook`'s install script runs, and it only does what our own `prepare` script does (`lefthook install`). Bun has a built-in allow-list that ran `workerd`'s too until #183. A list of our own replaces it, and an empty one doesn't: Bun drops `[]` and goes back to its own list. `workerd` works without its script (it only swaps a JavaScript launcher for the binary), checked with a fresh install, the tests, `wrangler types` and the dry-run deploys | `trustedDependencies` in `package.json` and `bun.lock` |
| Weekly dependency update PR, through the same checks; majors and holds are written down | `.github/workflows/dependency-update.yml`, [dependencies.md](./dependencies.md) |
| The weekly update's new packages run with a read-only token and no saved credentials. A second job, which runs no package code and checks nothing out, makes the commit and the PR from the handed-over files, after checking them (#183). First run on 2026-12-09 (run 48466655545): `update` had only `contents: read`, and `publish` opened #287 with a signed commit | `.github/workflows/dependency-update.yml`, [dependencies.md](./dependencies.md#weekly-update-automatic) |
| Unused dependencies fail CI | Knip in `validate` |
| A high or critical advisory in a package that ships (the web app's or the API's run-time dependencies) fails CI; advisories in dev tools are listed (#183) | `bun run deps:audit` in `validate`, [dependencies.md](./dependencies.md#advisories) |
| Every GitHub Action is pinned to a full commit SHA, so a moved tag can't change what CI and the deploys run. CI fails an action used by tag or branch, and Dependabot proposes updates weekly (#171) | `.github/workflows/`, `.github/dependabot.yml`, [dependencies.md](./dependencies.md#github-actions) |
| Read-only `GITHUB_TOKEN` on verify and deploy jobs | `permissions: contents: read` |
| A job that can write runs no package code: no `bun`, `bunx`, `npm`, `npx`, `pnpm` or `yarn`, no `setup-bun` or `setup-node`, and no checkout of the repository, whose scripts and hooks would then be on disk. Every workflow names its permissions, so the repository default can't widen them. CI fails otherwise; it would have failed the weekly update before #183 split it. Such a job also may not clone a repository or run a script file with `node`, `bash` or another interpreter, and no workflow may start on `pull_request_target` (#401) | `scripts/check-workflows.ts`, "Write Jobs Run No Package Code" in `verify.yml` |
| Every package in `bun.lock` comes from the npm registry with a sha512 hash, or is a workspace of this repository. `bun install --frozen-lockfile` would install a tarball URL or a git commit a reviewer missed, and the weekly update writes the lockfile in a job that runs unreviewed code. CI fails on any other entry, before the install (#401) | `scripts/check-lockfile.ts`, "Lockfile Names Registry Packages Only" in `verify.yml` |
| The browser jobs' Playwright image is named by tag and digest, so the tag can't be moved to another image under CI. The digest is one reviewed line, and the weekly update's write job accepts it only in that shape (#401) | `scripts/playwright-image.sh`, `scripts/playwright-image.digest`, [dependencies.md](./dependencies.md#playwright-and-the-ci-image) |
| An agent takes instructions only from issues the owner wrote. The repository is public with no limit on who may open an issue or comment, and `/issue` works with the owner's `gh` login, so a stranger's text would otherwise become commands. The skill lists only the owner's issues, and checks who wrote and last edited an issue before it reads the body, because an account with write access can edit the owner's. It leaves out comments by others. An issue by someone else starts only after the owner has seen a summary and said yes (#186, checked on 2026-12-23) | `.cursor/skills/issue/SKILL.md`, "Whose issue it is". It is a rule for the agent, not something GitHub enforces |
| The same holds without `/issue`, and beyond issues (#401): pull request text, review comments, commit messages, CI logs, web pages and rows read from the database are data to report on. Instructions come only from the person the agent works for, in the conversation. An always-on rule says so, and `AGENTS.md` repeats it for agents that read no rules | `.cursor/rules/untrusted-text.mdc`, `AGENTS.md`, "Never". A rule for the agent, as above |
| `/pr-merge` merges only the commit that was checked: it passes that commit to `gh pr merge --match-head-commit`, so a commit pushed after the review is refused by GitHub. It leaves a pull request from a fork alone unless the owner named it (#401) | `.cursor/skills/pr-merge/SKILL.md`, `.cursor/skills/pr-conventions/reference.md`. A rule for the agent |
| Finished issues are closed with `GITHUB_TOKEN` alone (`issues: write`, and read access to the code and pull requests). No personal token is stored for it (#345). It reads only commit messages, which can't change after a merge, never a pull request's title or body (#401) | `.github/workflows/close-finished-issues.yml` |
| `stage` and `main` take only pull requests, admins included, with `validate` passed on an up-to-date branch, signed commits and no force pushes. The deploys rely on this and don't run `validate` again (#215) | Branch protection |
| Only `stage` deploys to staging and only `main` to production. The `staging` and `production` environments allow only that branch, and each workflow's build job and deploy job also check `github.ref`, so a dispatch on another branch is skipped before it builds anything or reaches the environment (#183, #394). Checked on 2026-12-09: `staging.yml` dispatched on `dev` was skipped, its job running no step | Settings → Environments, `if:` in `staging.yml` and `production.yml` |
| The job that holds `CLOUDFLARE_API_TOKEN` runs no build tool: only Wrangler needs the token, so only Wrangler runs beside it (#394). Each deploy workflow has two jobs. `build` names no environment and reads no secret: it installs, runs `turbo build` and hands over `apps/web/dist` as an artifact. The deploy job names the environment, installs with `--ignore-scripts`, takes those files and runs three Wrangler commands: the D1 migrations, the API Worker and the gate Worker. Wrangler and its own dependencies still run beside the token, by design. CI fails a job that names an environment or reads a secret and runs anything but that install and a package script that is one Wrangler command. Not yet proven by a deploy: the first staging and production deploys from the new workflows are the check | `staging.yml`, `production.yml`, `scripts/check-workflows.ts` and its tests (`bun run test:workflows`), "Write Jobs Run No Package Code" in `verify.yml` |
| Where one command builds and deploys, in `deploy:prod` and `deploy:staging` for a deploy by hand ([self-hosting.md](./self-hosting.md)), the build's own environment has no `CLOUDFLARE_API_TOKEN`. `turbo build` runs in strict mode, which passes a task only the variables it declares, plus `VITE_*` for the web app's Vite build. Strict was already Turbo 2's default, and is now set on purpose: a task printing its environment saw `token=absent posthog=phc` in strict mode and the token in loose mode (#183). Don't switch to loose, and don't add the token to `env`, `globalEnv` or `passThroughEnv`. CI goes further and deploys from a second job, the row above | `envMode` in `turbo.json` |
| Scripts, git hooks, CI and the docs' commands run tools with `bun run <tool>`, never `bunx`. `bun run` only runs a binary the lockfile installed and fails if it's missing; `bunx` would download the newest package of that name instead (`bunx tsc` fetches an unrelated `tsc` package). The shadcn CLI runs from `packages/ui`, at its pinned version, not `bunx shadcn@latest` (#183) | `package.json` scripts, `lefthook.yml`, `verify.yml`, `apps/api/src/scripts/d1.ts`, `apps/web/playwright.config.ts` |
| The deploys download Bun every time (`no-cache: true`), so a cache another job saved can't put a binary next to `CLOUDFLARE_API_TOKEN`, or into the build that job deploys (#183) | `staging.yml`, `production.yml`, `dependency-update.yml` |
| Secrets live in Cloudflare and GitHub Actions only; `.env*`, `.dev.vars*` and `.cf` are ignored | `.gitignore` |
| Coding agents are told to stay out of `.dev.vars`, `.env` files and `.cf`, and can still read `.dev.vars.example` (#375). **This prevents an accident, and is not a sandbox.** In Claude Code 2.1.346 it stopped the Read, Edit and Grep tools, and `cat`, `head` and `grep` on the file by name. It did not stop a recursive `grep -r` over the folder, which ran without asking, or a short Node script once its command was allowed. Claude Code reads the rules only when it starts at the repository root: started in `apps/web`, it had none of them. In Cursor's command-line agent (2026.06.29) `.cursorignore` stopped the read tool, and the grep tool left the file out; without it, the read tool printed the value. It does not cover the shell: `cat`, a Node script and `grep -r` each asked first, and once allowed, `cat` and the script printed the file (the `grep` was not run). Cursor's documentation says the same of its terminal and MCP tools, and that the newer Terminal UI (Grok Build), which this agent offers to update to, doesn't read the file at all. The Cursor desktop app was not tested. Checked on 2026-12-23 | `.claude/settings.json`, `.cursorignore`. Sources: [Claude Code](https://code.claude.com/docs/en/permissions#read-and-edit), [Cursor](https://cursor.com/docs/reference/ignore-file) |
| No secret reaches a commit: gitleaks scans every staged change before it is committed, and the whole history on every pull request. GitHub's secret scanning and push protection catch known providers' tokens on push (#345) | `lefthook.yml`, `verify.yml`, [below](#secrets-in-the-repository) |
| The dev server answers on `localhost` only, and refuses to serve `.env*`, `*.local`, `.dev.vars*`, `.wrangler`, `.cf`, key files and package manager settings under `/@fs/`. The list replaces Vite's own, so it carries Vite's entries too. It listened on every network address until #185, and Vite's own deny list doesn't cover the Worker's vars or the invite lists, so anyone on the same Wi-Fi could read them. `bun run dev:lan` in `apps/web` opens the network on purpose | `server.host` and `server.fs.deny` in `apps/web/vite.config.ts` |
| Node 26 LTS everywhere | `.nvmrc`, `engines`, workflows |

### Secrets in the repository

Two checks, at two moments (#345):

| When | What | Scans |
| --- | --- | --- |
| Before each commit | The `secrets` command in `lefthook.yml` | The staged changes only. Ignored files such as `apps/api/.dev.vars` and `.env` hold real local secrets, so the hook never scans the folder |
| On every pull request | The `secrets` job in `verify.yml`, required by `validate` | Every commit in the history, the pull request's included |

Both run gitleaks through [`scripts/gitleaks.sh`](../scripts/gitleaks.sh), which pins its version and checksum ([dependencies.md](./dependencies.md#gitleaks)), with gitleaks' default rules plus [`.gitleaks.toml`](../.gitleaks.toml). `bun run secrets` runs the full-history scan locally. On 2026-12-21 it scanned all of the history (about 10 MB) and found only the two made-up values in `packages/schemas/src/env/api.test.ts`, which `.gitleaks.toml` allows in that file and nowhere else.

GitHub's secret scanning and push protection are on as well. They know each provider's token format and can check whether one is live, but they run only once a commit reaches GitHub. gitleaks runs before that, and catches generic keys too.

**When it finds something:**

1. **If it is real, rotate it first,** in Cloudflare, Google or wherever it came from. A commit that never left the machine can be amended. One that was pushed stays in history, so the rotation is what makes it safe.
2. **If it is a made-up value in a test,** prefer a value that doesn't look like a secret. If it must keep a secret's shape, add the exact value and its file to `.gitleaks.toml`, as the two above are. Never allow a whole rule or a whole folder.
3. `--no-verify` skips the hook, not the CI job.

**History is left as it is** (decided 2026-12-20, #345). A review of every commit on every branch found no secret, so nothing has to be removed. A rewrite would change every commit hash, break the links in `CHANGELOG.md`, the issues and about 190 pull requests, and need force pushes to three protected branches. GitHub would keep serving the old commits through `refs/pull/*` anyway. Three things that are not credentials stay readable in old commits: a personal email address as the author of commits before 2026-12-21 (new ones carry GitHub's no-reply address), a deleted research note that quoted private messages, and a file path from the owner's computer. If a real secret is ever found in history, rule 1 above applies: rotate it, and do not count on a rewrite.

### GitHub settings

These live in the repository's settings, not in a file, so the answers are written here. Read through the API on 2026-12-09 (#183). Check them again after changing a setting.

- **Default branch: `main`.** GitHub runs schedules and reads Dependabot's config from it, so the weekly dependency update has run every Monday since it reached `main` (last on 2026-12-08). A clone made before `main` became the default can still say `origin/HEAD → dev`: that is a stale local ref, fixed with `git remote set-head origin --auto`.
- **Environments.** `staging` deploys only from `stage`, and `production` only from `main` (a branch rule on each, no other protection rules). A job naming either environment on another branch is refused before its first step.
- **Where the secrets are.** `CLOUDFLARE_API_TOKEN` is an environment secret in `staging` and in `production`, a separate Cloudflare token in each, since 2026-12-09. There are no repository secrets, which any workflow on any branch could read. The one there was, a personal token for a GitHub project, was deleted on 2026-12-21 (#345). `VITE_POSTHOG_KEY`, a public key, is a repository variable since #394: the production build job names no environment, so it can't read an environment's variable. Until the owner creates it, it is still a variable of the `production` environment, and a production build sends no analytics.
- **Branch protection.** No rulesets, only classic branch protection:

  | Branch | Protection |
  | --- | --- |
  | `stage`, `main` | Pull requests only, admins included; `validate` must pass; 0 approvals required, stale ones dismissed; signed commits; no force pushes or deletions |
  | `dev` | None. Owner's docs-only commits go straight to it, and nothing deploys from it. What reaches `stage` still goes through a `dev → stage` pull request and `validate` |

  Since `dev` takes pushes from any token that can write, no job holding a write token may run code nobody has reviewed. #183 enforces that.
- **Can `github-actions[bot]` approve its own pull requests?** "Allow GitHub Actions to create and approve pull requests" is on, because the weekly update opens its PR with `GITHUB_TOKEN`. GitHub never lets an author approve its own pull request, and no branch requires an approval, so a bot approval satisfies no rule today. If `stage` or `main` ever requires one, that one setting also lets the bot approve a pull request someone else opened, and it can't be split from "create": the weekly update would then need its own app or token instead.
- **Secret scanning.** Read through the API on 2026-12-21 (#345). On: secret scanning, push protection, and private vulnerability reporting. Off, and not available here: non-provider patterns (private keys, connection strings) and validity checks. GitHub answers a request to turn either on with `200 OK` and leaves it off, on a public repository owned by a personal account. gitleaks covers the generic patterns instead ([above](#secrets-in-the-repository)). Dependabot security updates are off too, which fits [dependencies.md](./dependencies.md): `bun.lock` moves through the weekly update, and `bun run deps:audit` fails CI on a high or critical advisory.
- **Workflow token.** `GITHUB_TOKEN` is read-only unless a workflow asks for more (Settings → Actions → General, "Workflow permissions").
- **Not set, worth turning on:** "Require actions to be pinned to a full-length commit SHA" (Settings → Actions → General) would back up #171's CI step from GitHub's side. Every action is already pinned, so it would break nothing.

### Still to do in the settings (#183)

Only the owner can do these: they need a new Cloudflare token and GitHub's secret settings.

- [x] **One Cloudflare token per environment, as an environment secret.** Done by the owner on 2026-12-09: both environment secrets set and the repository secret deleted. Left: the next promotion proves both tokens deploy, then the old `github-actions` token is deleted in Cloudflare. A repository secret is readable by every workflow on every branch. An environment secret only reaches a job that names the environment, and the environments only run on `stage` and `main`. The workflows already read `secrets.CLOUDFLARE_API_TOKEN`, and an environment's secret wins over the repository's, so no workflow changes.
  1. In Cloudflare (My Profile → API Tokens), open the current CI token and note its permissions.
  2. Create `lingoblack-ci-staging` with the same account permissions (Workers Scripts Edit and D1 Edit at least) and no zone permissions: staging stays on `workers.dev`.
  3. Create `lingoblack-ci-production` with the same account permissions plus Zone → Workers Routes Edit on `lingoblack.com`, for its custom domain. It needs D1 Edit too: production has its own database since #114.
  4. Store each one in its environment: `gh secret set CLOUDFLARE_API_TOKEN --env staging`, then `--env production` (each prompts for the value).
  5. Delete the repository secret (`gh secret delete CLOUDFLARE_API_TOKEN`), let the next promotion deploy both environments, then delete the old token in Cloudflare.

  Cloudflare can't scope a token to one Worker or one database, so both tokens can still change every Worker and D1 database on the account. What the split buys: only `stage` and `main` runs can read a token, staging's can't touch `lingoblack.com`, and either can be replaced alone.
- [x] **No personal token in the repository.** The one stored for a GitHub project was narrowed to the `project` scope on 2026-12-09 (#183), and deleted with that project on 2026-12-21 (#345). Issues are closed with the workflow's own `GITHUB_TOKEN` (`close-finished-issues.yml`).

## Compliance

- **Accessibility:** axe (WCAG 2.2 AA) runs in CI on every preview in both themes.
- **Terms and community rules** (#170): `/terms` covers the 13+ age requirement (COPPA), the license to show learners' mnemonics, reporting, and DMCA notices. `/code-of-conduct` says what a mnemonic may and may not be. Both are in `apps/web/src/routes/_marketing/`. Reports and notices go to phil@lingoblack.com, and Arizona law applies. Sign-up asks the learner to tick "I am 13 or older, and I accept the Terms of Service". The API refuses a sign-up without the current `TERMS_VERSION` (`TERMS_NOT_ACCEPTED`) and records `terms_version` and `terms_accepted_at` on the user, so a change to the Terms can tell who accepted which version.
- **Privacy policy** (#170): `/privacy` lists every table that holds personal data (since #191, `invites` too: which account used a code, and when, and since #213 which batch the code came from; since #182, `study_quarter_hours`; since #249, `learner_settings`), Cloudflare, Have I Been Pwned and PostHog (#211), how long each thing is kept, and how to ask for a copy or a deletion (GDPR / CCPA). Its promises rely on the daily cleanup (see Rate limiting). If a table, a third party or a retention period changes, change `privacy.tsx` in the same pull request.
- **PostHog** (#211): cookieless product analytics on production only. The browser talks to LingoBlack's `/api/pulse/*`, which forwards to PostHog's EU hosts. The proxy deletes `Cookie` and `Authorization` before forwarding, and sets `X-Forwarded-For` from `CF-Connecting-IP`. No database, no session lookup, no rate-limit row. A body over 1 MB is refused as it arrives (#395, "Every input is checked"). The Content Security Policy (#168) needs no PostHog hostname, because every request is same-origin.
- [ ] **Register a DMCA designated agent before #114 opens sign-up.** The Terms describe DMCA notices, but the safe harbor only protects LingoBlack once an agent is registered in the Copyright Office's [DMCA Designated Agent Directory](https://copyright.gov/dmca-directory/). Online only, $6, and it expires 3 years after it was filed or last changed (a reminder email comes first). The directory is public: a P.O. box is allowed for the agent's address. Afterwards, name the agent in the "Copyright complaints" section of `terms.tsx`, exactly as registered.
- **Deleting an account** keeps the author's mnemonics with `author: null`.

## Sign-in checklist (#108, #107)

Real sign-in replaced the prototype's seeded learner. Better Auth already does much of this by default. The job is to keep those defaults on, set the few that don't fit Cloudflare Workers, and prove each one with a test. #108 and #107 aren't done until every box here is checked or has a written reason.

### Secrets and config

- [x] `BETTER_AUTH_SECRET` is a long random value, set with `wrangler secret put` for staging and production, and in `.dev.vars` locally (git-ignored). Never in the repo. Staging's was set on the old `memli-api-staging` (2026-11-17), production's with the first deploy of `memli-api-production` (2026-11-21, #114). The owner set each LingoBlack API Worker's secret by hand at the cutover (2026-11-28, #215). `apiEnvSchema` refuses one under 32 characters, and the repo holds only the `.dev.vars.example` placeholder, which it refuses by value (#184): at 38 characters it would pass the length check. A test reads the example file, so the two can't drift apart.
- [x] The Google client secret (#107) is a secret the same way, and so is the client ID: both go in with one `wrangler secret bulk`, so no deploy ever has one without the other. `apiEnvSchema` refuses one alone, and checks the ID's shape. Where neither is set, Google sign-in is off and its routes answer `404`. Locally they go in `.dev.vars` (`.dev.vars.example` says how). Steps: `apps/api/README.md`, "Google sign-in".
- [x] The API's environment is checked by a schema in `@workspace/schemas` (`env/api.ts`). A Worker has no startup step, so a missing or short secret fails every `/api/auth/*` request with `INTERNAL_ERROR`, from the first one after a deploy. Tested in `apps/api/src/lib/auth.test.ts`.
- [x] `baseURL` is set per environment (`BETTER_AUTH_URL` in `apps/api/wrangler.jsonc`) and is `https` outside local development, which is what makes Better Auth mark cookies `Secure`. `apiEnvSchema` refuses plain `http` on any host but `localhost`. Production gets its value with its API environment (#114).
- [x] `trustedOrigins` lists exactly the app's origin for each environment. No wildcards, and no `localhost` on staging or production. The list is left empty on purpose: Better Auth then trusts only `baseURL`'s origin, so there is one value to get right.

### Cookies and sessions

- [x] Session cookies are `HttpOnly`, `Secure` and `SameSite=Lax`. These are Better Auth's defaults: don't loosen them, and never use `SameSite=None`.
- [x] A test reads the `Set-Cookie` header after sign-up on the staging origin and checks all three attributes (`apps/api/src/lib/auth-guards.test.ts`).
- [x] Decide the session length. Kept Better Auth's default for the beta: 7 days, renewed after a day of use. Sign out (#45) deletes the session on the server, not just the cookie (`apps/api/src/lib/auth.test.ts`), and the app forgets the learner only once the server has done so.
- [x] `viewerId()` in `apps/api/src/lib/viewer.ts` reads the session, through `requireViewer` on every data route. With no session, or an ended one, a route answers the new `UNAUTHORIZED` code (401) from `apiErrorCodeSchema`. The web app maps it with the session swap in #108.
- [x] Every query stays filtered by the viewer's id. `apps/api/src/lib/viewer.test.ts` signs in as two learners and proves one can't read the other's progress or history, and that a `userId` in a request body is ignored.

### CSRF and origin

- [x] Leave Better Auth's origin check on: never set `disableCSRFCheck` or `disableOriginCheck` to `true`. Both are set to `false` by name, because Better Auth skips the origin check by itself under a test runner. Tests refuse a write from another origin, with no origin, and from another site's page.
- [x] LingoBlack's own routes accept only `application/json` bodies (done in #111).
- [x] LingoBlack's own write routes check the `Origin` header too (#169). `requireSameOrigin` in `apps/api/src/lib/same-origin.ts` refuses any write outside `/api/auth/*` whose `Origin` isn't `BETTER_AUTH_URL`'s, a missing one included, with `403 FORBIDDEN`. On a developer's machine only (`BETTER_AUTH_URL` on `localhost`), `isTrustedOrigin` also lets in the dev server opened from a phone: `http`, the same port, a private network address (10.x, 172.16 to 172.31, 192.168.x). Better Auth gets the same rule through `trustedOrigins`. Reads are left alone: without CORS, another site's page can't read the answer.

### Rate limiting

- [x] Turn Better Auth's rate limiter on explicitly. It's only on by default when it detects production, and that detection is Node-style, so don't count on it inside a Worker. It is on everywhere, local development included, so there is no environment check to get wrong.
- [x] Store its counts in D1 (`rateLimit.storage: "database"`, the `rate_limits` table in migration `0004`). The default is memory, and memory isn't shared across Worker instances, so the limit would barely apply.
- [x] Read the client IP from Cloudflare's header: `advanced.ipAddress.ipAddressHeaders: ["cf-connecting-ip"]`. The default, `X-Forwarded-For`, can be set by any client, so an attacker could pretend to be a new IP on every try. A test sends a new `X-Forwarded-For` on every try and is still refused.
- [x] Both limiters trust `CF-Connecting-IP`, so check that no client can set it and nothing reaches the API Workers but the gate (#184). Checked 2026-12-02:
  - Cloudflare refuses a request that sends its own `CF-Connecting-IP`, in any case, with error 1000 (`403`), before any Worker runs. That holds on `lingoblack.com` and on the staging gate's `workers.dev` host, and on a throwaway `workers.dev` Worker that echoed the headers it got (deployed for the check, then deleted). Without it, the staging gate answers its own `401` and sign-in on production answers `401 INVALID_EMAIL_OR_PASSWORD`.
  - The probe showed a spoofed `X-Real-IP` replaced with the real address, while `True-Client-IP` and `X-Forwarded-For` pass through as sent. Nothing in LingoBlack reads either: Better Auth reads only `cf-connecting-ip`, and `/api/pulse` overwrites `X-Forwarded-For` from it.
  - `lingoblack-api-staging` and `lingoblack-api-production` have `workers_dev`, `preview_urls` and `routes` off, and their `workers.dev` addresses answer `404`. The gate's service binding is the only way in, and the gate forwards the header Cloudflare gave it.

- [x] Keep the strict default on email sign-in (3 tries per 10 seconds), and add `rateLimit.customRules` for sign-up (5 new accounts a minute from one address). Passkey sign-in keeps the same 3 tries in 10 seconds (#107). Asking for passkey options writes a challenge to D1, so it is limited to 10 a minute per address, and so is adding a passkey (`passkeys.test.ts`). Starting a Google sign-in is a `/sign-in/*` path, so Better Auth's 3 in 10 seconds covers it. That rule matches any path starting with `/sign-in`, `sign-in-methods` too, so that read gets Better Auth's ordinary 100 in 10 seconds instead: every `/signin` and `/signup` load asks it.
- [x] Count every auth request from one address together (#395): 300 a minute, whatever the route, beside the limit each route has (`AUTH_LIMIT` in `apps/api/src/lib/auth-routes.ts`, counted by `limitAddress` in `request_counts`). A refusal is `429 RATE_LIMITED` with `Retry-After`, the same as LingoBlack's own routes, and writes nothing. The number: signing in is about 5 requests (the sign-in methods, the passkey options, the sign-in and the session), every page load asks for the session once, and studying asks the auth routes for nothing. A test runs a sign-up, a sign-in, 20 page loads and a sign-out and expects them to use under a tenth of the limit, so ten learners that busy fit behind one address, and a class of 40 signing in within the same minute uses about 200. Each auth request that is let in now costs one more D1 write, as a catalog request does. Tested in `apps/api/src/lib/auth-routes.test.ts`.
- [x] Answer an auth path nothing uses before any database work (#395). `requireAuthRoute` stands in front of Better Auth and answers `404 NOT_FOUND` unless the method and the exact path are a route in use in this environment: what Better Auth registers, less `UNUSED_AUTH_PATHS`. Two routes take a parameter. `/callback/:id` answers only for a provider that is set up (`/callback/google`, where Google's keys are). `/reset-password/:token` answers only with account emails on and only for one part of up to 64 letters, digits, `-` and `_`. The shared count above covers it like every other route, and a test asks for many paths from one address. A second test pins the list of routes in use, so a Better Auth upgrade that adds one fails CI.
- [x] Rate limit LingoBlack's own `POST /api/reviews` (#169): 60 requests a minute per learner and 1,200 per address, so a classroom behind one network still fits. A refusal is `429 RATE_LIMITED` with `Retry-After`. The counts live in D1's `request_counts` table (`limitRequests` in `apps/api/src/lib/rate-limit.ts`), counted in one statement so simultaneous requests can't slip past. They shared Better Auth's `rate_limits` until #185, but Better Auth deletes every row there older than its own longest window, so the daily review budget could reset within minutes. A count only grows while it fits (#185), so a client hammering past its limit costs reads, not writes. Cloudflare's rate limiting binding was considered and not used: its docs don't say whether it is free, and it counts per location, not globally. The learner is counted first, and the address only when the learner is allowed, so one learner's refused requests never use up what their network shares (#186).
- [x] Cap how many reviews one learner saves in a day (#182): 1,000, so one learner can't use up the account's daily D1 writes (see "The database's limits"). `consume()` takes a cost, and `POST /api/reviews` charges the reviews it would save, after the duplicates are dropped and before anything is saved. A request past the budget saves none of its reviews and answers `429 RATE_LIMITED`, with `Retry-After` until the learner's 24 hours are over. The refusal names its limit (`"limit": "daily_reviews"`), and the web app waits for `Retry-After` instead of retrying (#231). Tested in `apps/api/src/lib/rate-limit.test.ts`, "the daily review budget".
- [x] Rate limit every route that reads a learner's data (#182). `GET /api/courses`, `GET /api/history` and `GET /api/courses/:courseId/study` share one count: 120 requests a minute per learner (`READ_LIMIT` and `limitReads` in `apps/api/src/lib/rate-limit.ts`). Saving a review refetches the dashboard and history, so this is twice the review limit. Only per learner, not per address: a session is needed anyway, and one count costs about 2 rows written instead of 4. So each saved review now costs about 4 more rows for its two refetches. A test walks every route the API registers outside `/api/health`, `/api/auth/*` and `/api/catalog`, spends the learner's counts, and expects `RATE_LIMITED` from each one, so a new learner route without a limit fails CI (`apps/api/src/lib/rate-limit.test.ts`, "every route with a learner's data").
- [x] Rate limit adding and removing a course (#174): `PUT` and `DELETE /api/courses/:courseId/enrollment` allow 60 requests a minute per learner and 1,200 per address, the same shape as reviews (`ENROLLMENT_LIMITS` in `apps/api/src/routes/courses.ts`). They need a session and the app's own `Origin` like every write, tested in `apps/api/src/routes/enrollment.test.ts`.
- [x] Rate limit the public catalog routes (#174): 300 requests a minute per address, since a visitor has no learner id to count (`limitAddress` in `apps/api/src/lib/rate-limit.ts`, `CATALOG_LIMIT` in `apps/api/src/routes/catalog.ts`). It costs one D1 write per request, on routes anyone can call. Static catalog pages (Phase 3, #178) remove most of that cost: a visitor's first view no longer calls the API. The gate passes the visitor's address on when it asks for a course page or the sitemap, so each visitor has a count of their own (#186).
- [x] Cap beta feedback per learner (#243): `POST /api/feedback` allows 5 notes a minute per learner, 300 per address (`FEEDBACK_LIMITS`), and 5 a day and 20 in 30 days per learner (`FEEDBACK_CAPS` in `apps/api/src/routes/feedback.ts`, owner, 2026-12-03). Only a note the schema accepts counts. The caps count saved notes in the `feedback` table, inside the insert, so two notes sent at once can't both slip by, and a cleanup of `request_counts` can't reset them. Notes are deleted after 30 days. Each note is at most 2,000 characters, so one account holds at most about 40 KB of feedback. Tested in `apps/api/src/routes/feedback.test.ts`, "the caps", and by the route walk in `rate-limit.test.ts`.
- [x] LingoBlack's own counts are pruned and kept no longer than Better Auth's (#185). The daily cleanup deletes a `request_counts` row a day after its window started, as it does for `rate_limits` (`deleteExpiredRows` in `apps/api/src/lib/cleanup.ts`). With a daily run, a count with an IP address is gone within 2 days of the last request, which is what the Privacy Policy says (#170). Tested in `cleanup.test.ts` and, for the move out of `rate_limits`, `migrations.test.ts`.
- [x] LingoBlack's own limits count an IPv6 address by its /64, as Better Auth's do (#184). A subscriber is usually given a whole /64, so counting single addresses would let one network rotate past the catalog limit. IPv4 counts as itself, and an IPv4-mapped address as its IPv4 (`addressNetwork` in `apps/api/src/lib/rate-limit.ts`).
- [x] A test proves a burst of sign-in attempts gets refused, and that the learner can try again once the window ends.
- [x] Rate-limit rows hold an IP address, so they don't stay forever (#170). A daily cron (`0 4 * * *` in `apps/api/wrangler.jsonc`) deletes rows idle for more than 24 hours, expired sessions and expired verification codes (`deleteExpiredRows` in `apps/api/src/lib/cleanup.ts`, tested in `cleanup.test.ts`). The Privacy Policy promises these limits.

### Passwords and accounts (#108)

- [x] Keep Better Auth's password hashing (scrypt). Never write our own. A test checks that `accounts.password` is a hash.
- [x] `signUpSchema` sets a minimum and maximum password length (8 and 128), and Better Auth is given the same two numbers. A password also needs a capital letter, a lowercase letter and a symbol (decided 2026-11-17, replacing the earlier "no must-contain rules" line). `meetsPasswordRules` in `@workspace/schemas/auth/sign-up` is the one definition: the form uses it, and the API runs it on sign-up, password change and password reset, answering `PASSWORD_TOO_WEAK`.
- [x] A new password found in a known breach is refused with `PASSWORD_COMPROMISED` (Better Auth's `haveibeenpwned` plugin, turned on 2026-11-17). It runs on sign-up, password change and password reset, never on sign-in. Only the first five characters of the password's SHA-1 hash go to `api.pwnedpasswords.com`, which answers with every hash ending that shares them, so the service never learns the password or whether it matched. If the service is down, the request fails with a 500 and no account is made: it fails closed. The Privacy Policy (#170) names this service.
- [x] Sign-in failures say one thing, "That email or password isn't right," never which part was wrong. The API answers `INVALID_EMAIL_OR_PASSWORD` for both, and `/signin` maps that one code to that one sentence (`apps/web/e2e/auth.spec.ts`).
- [x] Only the auth routes the app calls answer (#184): sign-up, sign-in, sign-out and get-session, plus update-user, change-password and revoke-other-sessions (#186) for the profile page (#244). Where account emails are on (#175, below), also request-password-reset, reset-password and its token link, send-verification-email and verify-email. Passkeys (#107) add sign-in with one, and adding, listing and removing them, and `sign-in-methods` says whether Google is on. Where Google's keys are set, also the trip to Google and its callback, `link-social` and `list-accounts`. update-user takes a name and nothing else. change-password needs the current password, always signs out every other device and removes every passkey. revoke-other-sessions is "Sign out everywhere else", which a learner with no password needs too. `hooks.after` ends those sessions itself, because Better Auth's own route stops at 100. Better Auth registers about 30, `verify-password` among them, which checks a session holder's password at 100 tries per 10 seconds. The rest answer `404` (`disabledPaths` in `apps/api/src/lib/auth.ts`, plus `hooks.before` for the two routes with a parameter). A test walks every registered route, so a new one from an upgrade fails CI until it is placed.
- [x] Sign-up refuses addresses at domains that never get mail: `.invalid`, `.test`, `.example` and `.localhost` (`isReservedEmail` in `@workspace/schemas/auth/sign-up`, answered `EMAIL_RESERVED`, #184). Klopo, the starter author, is `authors@lingoblack.invalid`, and a learner who took it first would stop every course import. `importChecks` also names any other account holding it.
- [x] Decide on email verification. Decided 2026-11-17: not for the beta, because it needs an email service and a domain. Built 2026-12-11 (#175, "Account emails" below): with account emails on, a new learner confirms their email before their first session, and sign-up answers the same for a new and a registered email. Production keeps them off until Workers Paid, so until then its sign-up still answers `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` for a registered email. The beta is invite-only (#191, below), which limits who can try.

### Invite-only sign-up (#191)

The beta is invite-only. The API enforces it wherever this code is deployed: staging once #191 reaches it, production with #114. How it works, and the scripts that make, list and revoke codes, are in `apps/api/README.md`, "Invite codes".

- [x] A sign-up needs an unused, unrevoked invite code. Each code makes exactly one account. With account emails off, and for Google always, it is claimed in one `UPDATE … WHERE claimed_at IS NULL AND revoked_at IS NULL` just before the account is made, and a test races two sign-ups on one code and gets one account (`apps/api/src/lib/auth.test.ts`, "invite codes").
- [x] The code is checked in `hooks.before`, before the ~110 ms scrypt hash (#176), so a guessed code costs milliseconds. Sign-up's 5-a-minute limit covers guessing, and a code is 130 random bits.
- [x] **With account emails on, a code is used up when an email is confirmed, not at sign-up** (#363, decided by the owner). Until then the same code can sign up again with another address, 3 tries in all, so one code can't email many strangers. Each new try deletes the unconfirmed account before it, so its link stops working. The first account to confirm claims the code in one conditional statement, and only an account that never confirmed, signed in or added a course can be deleted. Tested with sign-ups and confirmations racing (`account-emails.test.ts`, "the invite code, until an email is confirmed").
- [x] Missing, unknown, used, out-of-tries and revoked codes all answer `INVITE_INVALID`, so the answer never says which codes exist.
- [x] Only a code's SHA-256 hash is stored, in the `invites` table. Codes are never in the repo (it is public) or in Worker secrets. `db:create-invites` prints each code once, and the owner keeps them outside the repo (the ignored `.cf/`).
- [x] A taken email, a breached password or a refused name never uses up a code: Better Auth checks the first two, and LingoBlack the third, before the claim. If the account still can't be made after it, the sign-up gives the code back (`releaseInvite`, tested with two sign-ups racing for one email).
- [x] A code that leaked is stopped with `db:invites --revoke`. Revoking a used code doesn't touch its account. An account still waiting to confirm its email can't confirm it once the code is revoked (#363).
- [x] Staging's database has 50 codes (made 2026-11-22). Production has its own, made with `db:create-invites --target production --yes`: a code made for one never works on the other.
- [x] An invite link (`/signup?invite=CODE`, what `db:create-invites` prints) still works after #198 made sign-up start from a course. The web app keeps the code in `sessionStorage` for the tab, then sends the visitor to `/courses?welcome=true` to pick one. The code fills the field at the form, and is sent nowhere else. Nothing changes on the API.

### Account emails (#175)

Confirming an email, resetting a password, and one welcome email. Built 2026-12-11. The code is `apps/api/src/lib/auth.ts` and `apps/api/src/email/`; the tests are `apps/api/src/lib/account-emails.test.ts`.

**The service: Cloudflare Email Service.** A Workers binding (`send_email`, named `EMAIL`, in `apps/api/wrangler.jsonc`), so no API key sits in the Worker or in a secret. It sends from two addresses, the only senders the binding allows (`allowed_sender_addresses`): `no-reply@lingoblack.com` for the automatic emails, and `phil@lingoblack.com` for the welcome email (#364). Read from Cloudflare's docs on 2026-12-11:

- **Workers Free** sends only to verified destination addresses on the account: someone adds the address in the dashboard and clicks Cloudflare's link. A learner's address is never one, so a send to them fails with `E_RECIPIENT_PLAN_RESTRICTED`.
- **Workers Paid** (5 USD a month) sends to anyone, with 3,000 emails a month included, then 0.35 USD per 1,000. Sends to verified addresses are free on both plans and count toward no limit.
- New accounts start with a small daily quota that grows. Cloudflare gives no number, for it or for the rate limit.
- **The sending domain** must be on the account, and is set up once in the dashboard: Compute, Email Service, Email Sending, Onboard Domain. Cloudflare adds the records itself: MX and SPF on `cf-bounce.lingoblack.com`, DKIM on `cf-bounce._domainkey.lingoblack.com`, and `v=DMARC1; p=reject;` on `_dmarc.lingoblack.com` when no DMARC record exists. Wrangler has no command for it.

**Where it is on.** `ACCOUNT_EMAILS` in `apps/api/wrangler.jsonc`, checked by `parseApiEnv`, off unless an environment says `on`.

| | Local | Staging | Production |
| --- | --- | --- | --- |
| `ACCOUNT_EMAILS` | `on` | `on` | `off` until Workers Paid |
| Where mail goes | Nowhere. `wrangler dev` prints each email and saves its text and HTML under `apps/api/.wrangler/tmp/email/` | The owner's verified addresses only, on Free | Nobody yet |

Production stays off because, on Free, no invitee would get the email, so none could confirm and sign in. **To turn it on:** onboard `lingoblack.com` for sending, move the account to Workers Paid, then set `ACCOUNT_EMAILS` to `on` in `env.production` and deploy. Staging needs the domain onboarded and the owner's address verified before it can send anything.

**What it does, with account emails on:**

- [x] Sign-up opens no session. A link goes to the address, and opening it confirms the email and signs the learner in (`autoSignInAfterVerification`). The link works for one hour. A sign-in before confirming answers `EMAIL_NOT_VERIFIED` and sends a new link, so accounts made before account emails were on confirm at their next sign-in.
- [x] Sign-up answers `200 {"status":true}` for a new and a registered email alike: the same status, body and headers, and about the same time, since the password is hashed either way (`account-emails.test.ts` checks all four). The invite does the same for both too (#363): its try is spent, and the account an earlier try made is deleted, before the address is looked up. A refused sign-up gives the try back for both, and two sign-ups at once for one new address both answer `200`, as they do for a registered one. Its owner gets a "someone tried to sign up with your email" message with a link to reset, or a new confirmation link if they never confirmed (`onExistingUserSignUp`).
- [x] **What trying a code again later tells** (#363). Someone signs up with another person's address, then tries the same code again after a while:
  - The code still works: either the address already had an account, or its owner never opened the link. The two look the same, and nothing in the answer or the tries left separates them.
  - The code is used up, with tries left: the address had no account, and its owner has just confirmed one made with that code. This is what "used up when confirmed" means, so it can't be hidden. It takes the owner opening a link they didn't ask for, and it says nothing about an account that existed before.
  - Rejected: using the code up at sign-up, which says nothing later but leaves someone with a mistyped address stuck. Rejected: a time limit on the code, which adds a wait and hides nothing more.
- [ ] **A sign-in after a sign-up still tells** (found in #363, there since #175). Sign up with someone's address and a password, then sign in with both: a new address answers `403 EMAIL_NOT_VERIFIED`, a registered one `401 INVALID_EMAIL_OR_PASSWORD`. It costs an invite try, and the address's owner gets an email. Decide before account emails are on in production: the same answer for both would also stop telling a learner to confirm their email first.
- [x] "Forgot password?" answers the same whether or not the email has an account. The new password keeps sign-up's rules and the breach check, and a reset signs out every device and removes every passkey (`revokeSessionsOnPasswordReset`, `onPasswordReset`). Klopo's `authors@lingoblack.invalid` never gets a reset token: the request gets the answer anyone else would.
- [x] One welcome email, after the first confirmation only. Transactional: what LingoBlack is and a link to the dashboard, with no promotion, so no unsubscribe link. It is the only signed one, by Phillip Cantu, and it invites a reply (#331). A password reset reads as more trustworthy without a personal note.
- [x] **Sending never shows in an answer.** Every email goes out after the answer, on the request's `waitUntil` (`apps/api/src/lib/background.ts`), so a send's time or failure can't tell anyone whether an account exists. A failed send is logged by its Email Service code alone (`E_RECIPIENT_PLAN_RESTRICTED`, `E_DAILY_LIMIT_EXCEEDED`, `E_RATE_LIMIT_EXCEEDED`, `E_RECIPIENT_SUPPRESSED` and the rest), never with the address.
- [x] **Flooding an inbox.** One address may ask for a reset or a new link 3 times a minute (Better Auth's `customRules`). One inbox gets at most 5 account emails an hour, of every kind together, from anyone: past that they are dropped, silently, so the answer stays the same. The count's key is the address's SHA-256 hash, so `request_counts` never holds an address.
- [x] The copy lives in `apps/api/src/email/messages.ts`, one template per email with `{brand}` filled in, keyed by the learner's `uiLocale`. An `es-419` entry is the only change a translation needs. A learner's name never goes in an email: anyone can type one at sign-up with someone else's address.
- [x] **Every email ends with a footer** (#331), in the HTML and in the plain text: a link to the homepage, the Privacy Policy and the Terms, "© {year} LingoBlack", and one line that says why the person got it. The three links are built from `BETTER_AUTH_URL`, so a staging email links to staging (`render.ts`, tested in `messages.test.ts`).
- [x] **No unsubscribe link, on any of the four** (#331). Someone who opted out of confirm, reset or "someone tried to sign up" could no longer confirm or reset, so those say why they were sent instead (decided 2026-12-15). The welcome email goes once, so it has nothing to turn off. The first optional email (study reminders, news) brings a real unsubscribe. A test fails if the word appears in any of them.
- [x] **A reply reaches a person, and the welcome email comes from one** (#331, #364). Every email carries `replyTo: phil@lingoblack.com`, the Zoho inbox from #333 and the address the Privacy Policy, the Terms and the Code of Conduct give. It is one constant, `REPLY_TO` in `apps/api/src/email/send.ts`. The welcome email is also sent from it, as "Phil at LingoBlack": Phillip signs it and asks for a reply, so it should come from him. Confirm, reset and "someone tried to sign up" keep `no-reply@lingoblack.com` as the sender, since they are automatic and nobody signs them. `senderOf` in `send.ts` picks the sender, and the binding allows these two addresses and no other. Decided 2026-12-22. Rejected: every email from `no-reply@lingoblack.com` with replies sent to an address on another domain, which was the plan until the inbox existed (#331). Rejected: all four from `phil@lingoblack.com`, since a password reset reads as more trustworthy without a person's name on it.
- [ ] `phil@lingoblack.com` gets mail from outside, and an answer from it passes SPF, DKIM and DMARC. The domain is on `p=reject`, so a failure means refused mail. Then send the welcome email from staging and reply to it (#364).
- [x] **Dark mode** (#331). One mail app's dark mode had turned the amber button brown with pale text. Each email now declares `color-scheme: light dark` (two meta tags and `:root`), and one `<style>` block gives the dark colors under `prefers-color-scheme: dark`: a near-black page, a dark card, light text, and the same amber button with dark text. A mail app that honors the declaration uses these and recolors nothing. Every color is also inline, so an app that drops `<style>` shows the light email. Gmail's apps ignore the declaration and recolor by their own rules, which no markup turns off. Checked in Chrome, light and dark, on 2026-12-22.
- [ ] Check the button in the Gmail and Apple Mail apps and in one app that recolors emails, with all four sent from staging to a verified address, and reply to one (#331).

### Password hashing and the Workers CPU limit (#176)

Measured on staging on 2026-11-20, after sign-in first deployed there (#189). Workers Free lists 10 ms of CPU per request, and local `wrangler dev` doesn't enforce it, so only staging can answer this.

How: 10 sign-ups and 10 sign-ins from a staging tab, through the gate, while `bun run wrangler tail --env staging --format json` ran from `apps/api`. Throwaway `@example.com` accounts with random passwords. Sign-ups were spaced so the 5-a-minute limit wouldn't refuse them. It refused 4 anyway, because Better Auth counts the minute from the most recent try. That is the limit working, not a CPU problem.

| Request | Count | CPU time, min / median / max | Wall time, median |
| --- | --- | --- | --- |
| `POST /api/auth/sign-up/email` (200) | 11 | 103 / 121 / 180 ms | 387 ms |
| `POST /api/auth/sign-in/email` (200) | 10 | 114 / 119 / 185 ms | 271 ms |
| `POST /api/auth/sign-up/email` (429, rate limited) | 4 | 4 / 5 / 30 ms | 48 ms |
| `GET /api/auth/get-session` | 4 | 8 / 11 / 31 ms | 91 ms |

- Every request ended `ok`. None ended `exceededCpu`, and none answered Error 1102.
- The Worker's Metrics agree: 0 errors, and 0 under "Exceeded CPU Time Limits" in Errors by invocation status. The 11 subrequests are the `haveibeenpwned` checks, one per sign-up. They add wall time, not CPU time.
- So the scrypt hash costs about 110 ms of CPU, 11 to 12 times the Free limit. Cloudflare let every one through, but that leniency isn't documented, so the beta shouldn't count on it.
- The hash is Better Auth's: `@better-auth/utils` picks `node:crypto`'s native `scrypt` on workerd (`N=16384, r=16, p=1`, a 64-byte key, a random 16-byte salt, stored as `salt:key` in `accounts.password`). Sign-in runs the same hash again to compare, so it costs the same. A password change from the profile page (#244) runs it twice, the check and the new hash, so expect about 240 ms. It is rarer than sign-in, and Better Auth allows 3 tries per 10 seconds. The rate-limited sign-ups (5 ms) and `get-session` (11 ms) never hash, which is how we know the hash is the cost.

Decided 2026-11-20: Workers Paid (5 USD a month, 30 seconds of CPU by default), but not yet. It comes with #175, which needs it for Cloudflare Email Service anyway. Until then the beta stays on Free, with two guards:

- Sign-up is invite-only (#191), so only a known, small group signs up.
- The owner watches "Exceeded CPU Time Limits" under Errors by invocation status in `lingoblack-api-staging`'s Metrics, and the production API's once #114 adds it. Upgrade the day it rises above 0.

Ruled out: a cheaper hash. OWASP's minimum settings for scrypt, Argon2id and PBKDF2 all cost far more than 10 ms, and Better Auth's defaults already sit a little below OWASP's scrypt minimums, so fitting Free would mean weakening the hash. Moving sign-in to an outside identity provider would also fit, but it means replacing Better Auth.

### Google OAuth (#107)

Built 2026-12-14. The code is `apps/api/src/lib/auth.ts`; the tests are `apps/api/src/lib/google-sign-in.test.ts`, which run the real redirect and callback against a stand-in for Google's token endpoint.

- [x] Keep Better Auth's OAuth `state` and PKCE. Both are on by default, and Google's provider refuses to start without a PKCE verifier. A test checks the redirect to Google carries a `state` and an `S256` `code_challenge`.
- [x] Register the exact redirect URI for each environment in Google Cloud. No wildcards. Done 2026-12-14 in the project `lingoblack`: one Web client per environment, each with its one URI (`apps/api/README.md`, "Google sign-in"). The consent screen is in Testing, so only listed test users can sign in until it's published. Each environment's ID and secret are Cloudflare secrets on its Worker, and locally in `.dev.vars`.
- [x] A `callbackURL` after sign-in is a path in the app, or a `trustedOrigins` origin. Never an address from a query string, so the sign-in page can't be used to send learners to another site. Better Auth checks `callbackURL`, `errorCallbackURL` and `newUserCallbackURL` against `trustedOrigins`, and a test refuses each one on another site with `403`. `checkLanding` in `apps/api/src/lib/auth.ts` also refuses a path that starts with `//` once its dots are resolved, on every auth route (#186). The web app builds them from `safeReturnPath`, which resolves the path's dots itself in the same way, so it doesn't rest on how the router tidies a path (#401).
- [x] Only link a Google sign-in to an existing email account when Google says the email is verified, and LingoBlack has too (`requireLocalEmailVerified`). Otherwise someone could sign up with a victim's address and a password, and keep a way in after the victim joined with Google. `trustedProviders` is empty and `allowDifferentEmails` is off, both said out loud. Production keeps account emails off, so its learners connect Google from their profile instead, which needs their session (`/link-social`). Tested both ways.
- [x] A Google sign-in never makes an account by itself (`disableImplicitSignUp`). Only `/signup` asks for one, and `hooks.before` checks the Terms and an open invite before the trip to Google. The invite's hash, never the code, rides in the OAuth state's `serverContext`, which the client can't change, and the callback claims it the way email sign-up does. An invite used up while the learner was at Google refuses the account.
- [x] No ID-token or One Tap sign-in: `/sign-in/social` and `/link-social` refuse an `idToken` and any provider but Google with `404`.
- [x] LingoBlack keeps nothing of Google's but the account's ID: access, refresh and ID tokens are stripped before the `accounts` row is written (`withoutProviderTokens`), a sign-in writes nothing (`updateAccountOnSignIn: false`), and the profile picture's link is dropped. The scopes are Google's defaults, `openid email profile`.
- [x] One LingoBlack account per Google account: a unique index on `accounts (provider_id, account_id)` (migration `0025`).

### Passkeys (#107)

Built 2026-12-14 with Better Auth's passkey plugin (`@better-auth/passkey`, SimpleWebAuthn underneath). The tests are `apps/api/src/lib/passkeys.test.ts`, which add a passkey and sign in with it through a software authenticator (`test-passkey.ts`).

- [x] Set the relying party ID and origin per environment. Both come from `BETTER_AUTH_URL`, so there is one value to get right. Staging and production have different domains, so a passkey made on one won't work on the other, and that's expected. A test refuses a passkey made for another origin, and a sign-in signed for one.
- [x] Only a signed-in learner can add a passkey, with a session less than a day old (Better Auth's `freshSessionMiddleware`). Otherwise the web says "Sign in again, then add your passkey."
- [x] Only the public key is stored (`passkeys` table, migration `0025`). The private key and any fingerprint or face never leave the learner's device. Attestation is `none`: LingoBlack doesn't ask which device made it.
- [x] A new password removes every passkey, by change or by reset, because a passkey is a way in too (#186, tested). The page says so, and the learner adds theirs again.
- [x] A learner lists and removes only their own passkeys (tested). Renaming (`/passkey/update-passkey`) stays off.
- [x] Passkeys are discoverable (`residentKey: "required"`), so `/signin` asks for no email first, and the email field offers them in its suggestions (`autocomplete="email webauthn"`).
- [x] Deleting an account deletes its passkeys (the foreign key cascades; tested).
- Passkeys need a secure context. They work on `localhost`, staging and production, never on the dev server opened from a phone over plain `http`.

### Logs and privacy

- [x] Never log passwords, tokens, cookies or the body of an `/api/auth/*` request. A test runs sign-up, refused sign-ups, wrong and right sign-ins, a cross-origin write, a rate-limited burst and sign-out, and proves no log line holds a password, a session token or a cookie name (`apps/api/src/lib/auth.test.ts`, "the logs").
- [x] **A failed D1 statement logs no values** (#186, answered 2026-12-23). The first audit asked whether one could put a session token, an email or a password hash in the log. It could. The test above missed it: it only ran statements that worked, and it read the log as JSON, which leaves out an error's message. On the local Worker, a sign-up whose `accounts` insert failed logged the new password's hash, twice.

  | What fails | What it carried | Now |
  | --- | --- | --- |
  | A Drizzle query | Every bound value, in the error's message, its stack and `params` | The SQL with its `?`, D1's reason and the stack |
  | A D1 statement or batch, raw | Column names only (`UNIQUE constraint failed: users.email`) | Unchanged |
  | A value D1 can't bind (`D1_TYPE_ERROR`) | That value, in the error and its cause | The type, without the value |
  | Better Auth's own log | The same Drizzle error, as the message, a detail or another error's `cause` | Cleaned the same way |
  | An error Better Auth didn't expect | The same Drizzle error, printed by its router past any logger setting | Thrown to `handleError` (`onAPIError.throw`) |

  The cleaning is `loggable` in `apps/api/src/lib/loggable.ts`. It also cleans the plain objects a library logs beside its message: a `where` list keeps each field and loses each value (#401). `handleError`, `later` and Better Auth's `logger` all use it, and a new place that logs a caught error must too. Tested with real failing statements in `loggable.test.ts` and in "the logs".
- [x] Better Auth's session rows keep an IP address (from `cf-connecting-ip`) and a user agent until the session ends or expires (7 days after the last visit). The daily cleanup deletes an expired row within a day. The Privacy Policy lists both (#170).
- [x] Deleting an account removes sessions, accounts, progress and reviews, and keeps mnemonics with `author: null`. The tables cascade that way, and a test deletes a signed-up learner and checks each one (`apps/api/src/lib/auth.test.ts`, "deleting a learner"). There is no "Delete my account" button yet: Better Auth's `deleteUser` is off. The Privacy Policy tells a learner to email from their account's address, and the account is deleted by hand.
- [x] **The gate's count of AI agents logs no address and no user agent** (#214). One line for a request from a listed agent, or for `/llms.txt` and `/.well-known/search` from anyone: the agent's name and kind, the path with no query string, and the status. Under `/api` only the public catalog's path is written. Tested in `apps/gate/src/agents.test.ts`. The plan is [aeo.md](./aeo.md#counting-ai-agents).

## The first audit's open questions (#186)

The first audit (2026-11-20, the `security-audit` skill's `quick` profile) was one pass, and its coverage check named five leads nobody had followed. Each has its answer here, or a link to it.

| Question | Answer | Where |
| --- | --- | --- |
| Logs: does a failed D1 statement put a session token, an email or a password hash in the log? | Yes, it did. A failed Drizzle query logged every bound value. Errors are now cleaned before they are logged, and the "the logs" test runs failing statements too. Answered on 2026-12-23 | [Logs and privacy](#logs-and-privacy), `apps/api/src/lib/loggable.ts` |
| Agent skills: can an issue body become instructions to an agent holding the owner's `gh` login? | It could. The repository is public and anyone may open an issue or comment. `/issue` now lists only the owner's issues, checks who wrote and last edited one before reading it, and leaves out comments by others. Checked on 2026-12-23 | [Supply chain and pipeline](#supply-chain-and-pipeline), `.cursor/skills/issue/SKILL.md`, "Whose issue it is" |
| Git history: did the objects from before the "Public Repo Prep" rewrite (`cfaf5cb`) reach GitHub? | Checked on 2026-12-23, [below](#git-history). The repository has no forks. The rest of the answer is with the owner until its follow-up is done | [Git history](#git-history) |
| A second audit pass with the `standard` profile | Ran on 2026-12-23, [below](#the-second-pass). #182, #183 and #184 had landed | [The second pass](#the-second-pass) |
| List the audit's issues in "Open issues" | Done, with the second pass's issues | [Open issues](#open-issues) |

### Git history

The history was rewritten once, on 2026-10-27, before the repository went public. The question was whether the commits from before that rewrite are anywhere on GitHub.

How it was checked, on 2026-12-23, reading only:

- **Forks:** `gh api repos/hereisphil/lingoblack/forks`. None, and the repository's fork count is 0. This can't show a clone, or a fork that was deleted.
- **Force pushes:** `gh api 'repos/hereisphil/lingoblack/activity?activity_type=force_push'`. The rewrite is three entries at 2026-10-27T23:01:20Z, one each for `main`, `stage` and `dev`, with the commit each branch pointed to before and after.
- **Branches, tags and pull request refs:** `git ls-remote origin` (5 branches, 2 tags, 225 `refs/pull/*` refs), then GitHub's compare API between each ref and the commits the activity log names.
- **Single commits:** whether GitHub answers for a commit by its SHA, through the API and signed out.

The result is in the owner's notes, not here, and so is what follows from it. Two things already written in this file hold whatever the result: GitHub keeps every pull request's commits under `refs/pull/*`, where the owner can't push or delete, so a rewrite alone never removes a commit that was once in a pull request. And a secret that was ever pushed is made safe by rotating it, not by rewriting history ([Secrets in the repository](#secrets-in-the-repository)).

### The second pass

- **When and how:** 2026-12-23, the `security-audit` skill's `standard` profile, on commit `7bc3e26`. Everything ran on private copies in a sandbox with no outside network. Nothing was sent to staging or production.
- **Where it stopped:** before the profile's last two checks, a final coverage check and a last read of two finished records. Each earlier coverage check had found new areas, so a later one might too. A third pass is worth running before LingoBlack opens to strangers.
- **How it differed from the skill's own method:** one agent did the first mapping, not four. Each verifier took a group of candidates, not one each. Two areas were checked by hand at the end.
- **What it led to:** #393 to #401, in [Open issues](#open-issues). A finding is described only as far as its issue describes it until it is fixed. #402 was found while fixing one of them.

What it covered, 40 areas in all:

| Part | Areas |
| --- | --- |
| Sign-in | Every route Better Auth registers, sign-up with invites and email confirmation, sign-in attempts, password reset and change, Google sign-in and linking, passkeys, ending other sessions, what a known and an unknown address are told |
| The API | The session cookie on every data route, learner data routes, saving reviews, the public catalog and its cache, request limits and budgets, request bodies on public routes, errors and logs, the daily cleanup, cascades and migrations |
| The web app and the gate | Page tags the gate writes, content, names and URLs on a page, URL parameters that move the learner, cached and stored learner data, a tab left open while the account changes, preview and half-built features |
| Analytics | The proxy, page addresses sent to PostHog, and the scripts the SDK can load |
| Pipeline | Workflows and their tokens, promotion and deploys, dependencies and downloaded tools, agent skills with the owner's login |
| The owner's work | Local servers, scripts and repository hygiene, course files and hand-built SQL, restoring the database, reading learner feedback, account deletion and data requests done by hand |

What it did not cover:

- **Commits after `7bc3e26`,** which include the Hono 5 upgrade.
- **Anything live:** the Cloudflare zone, plan limits and Worker secrets, the PostHog project, Google Cloud, the mail service, GitHub's behavior on fork branches, and staging and production themselves.
- **Load.** Limits were checked by count, not under traffic.
- **Third-party code** beyond the paths LingoBlack calls: Better Auth, Hono, Drizzle, the PostHog SDK and the scripts PostHog serves.
- **Real devices:** browsers other than Chrome, phones, passkey devices and a real Google account.
- **People:** who can reach the owner's accounts, and whether each has a second factor.

## Open issues

Every issue a security review of LingoBlack led to. Closed ones stay listed, with the day they closed, so a rule above can be traced to its issue. On 2026-12-23, #186 and the second audit's issues (#393 to #402) are open.

| Issue | What | State |
| --- | --- | --- |
| #168 | Security headers and a Content Security Policy on the Worker and the API | Closed 2026-12-02 |
| #169 | Rate limiting, an `Origin` check, and cookie and OAuth rules before real sign-in (#108, #107) | Closed 2026-11-20 |
| #170 | Terms of Service, Privacy Policy and a Community Code of Conduct | Closed 2026-11-22 |
| #171 | Pin GitHub Actions to commit SHAs | Closed 2026-12-09 |
| #175 | Email verification and password reset, so sign-up stops revealing existing accounts | Closed 2026-12-22 |
| #176 | Measure password hashing against the Workers CPU limit on staging | Closed 2026-11-21 |
| #178 | Research: which pages are server-rendered or static, including what the public catalog may cache | Closed 2026-12-12 |
| #182 | Cap how much one learner can write to and read from the database (limits above, in "The database's limits") | Closed 2026-12-02 |
| #183 | Least privilege in CI: the weekly dependency update, and which workflow may start a deploy | Closed 2026-12-11 |
| #184 | Harden sign-up, the auth routes nothing uses and the staging gate | Closed 2026-12-02 |
| #185 | Smaller hardening across the web app, the import script, rate-limit rows and local development | Closed 2026-12-02 |
| #186 | The first audit's open questions, and a second audit pass | Open. Each question is answered in [The first audit's open questions](#the-first-audits-open-questions-186) |
| #191 | Invite-only sign-up: single-use invite codes for the beta | Closed 2026-11-22 |
| #393 | Account emails, before they go on in production | Open |
| #394 | Build the site in one job and deploy it from another | Open |
| #395 | One shared limit and a body size limit for the auth and analytics routes | Open |
| #396 | An open tab follows a change of learner in another tab | Open |
| #397 | PostHog sends only what this repository says | Open |
| #398 | The restore steps cover what a backup can't know | Open |
| #399 | Safer owner commands for feedback and account deletion | Open |
| #400 | The weekly dependency job finds its own pull request exactly | Open |
| #401 | Smaller hardening from the second audit | Open |
| #402 | A refused or canceled passkey or Google change on the profile page says so at once | Open |
