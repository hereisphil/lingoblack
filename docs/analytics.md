# Analytics

**Related:** [roadmap.md](./roadmap.md) · [security.md](./security.md) · [mobile.md](./mobile.md) · [architecture.md](./architecture.md) · [seo.md](./seo.md) · [marketing.md](./marketing.md) · [aeo.md](./aeo.md) · issue #211 · issue #213 · issue #214 · issue #397 · issue #388

**Status:** built 2026-11-30 (issue #211). Decided 2026-11-27. Since 2026-12-23 (issue #397) the SDK's options decide what is collected, not the PostHog project's settings. Since 2026-12-24 (issue #388) the events say whether a visitor or a learner studied, and whether a sign-up followed the first words.

How LingoBlack measures whether its marketing reaches the right people, without a cookie banner and without knowing who a visitor is.

---

## Decision

| Question | Answer |
| --- | --- |
| Tool | **PostHog Cloud, EU region, free plan** |
| Mode | **Cookieless** (`cookieless_mode: "always"`): no cookies, nothing in local or session storage |
| Cookie banner | None. LingoBlack's only cookie is the sign-in session, which is strictly necessary |
| Where it runs | Production only. Local, CI and staging send nothing |
| How the browser reaches it | Through LingoBlack's own `/api`, never a PostHog hostname |
| What decides what is collected | This repository: the options in `analytics.ts`. PostHog's project settings can't add to it (#397) |
| Who a visitor is | Unknown, on purpose. We never call `identify()` |
| Cost | 0 USD. No card on file |

This is the vendor's and the common reading of the GDPR and ePrivacy rules, not legal advice. The banner rule comes mostly from the ePrivacy Directive, not the GDPR ([GDPR.eu](https://gdpr.eu/cookies/)), and it is about the whole site: PostHog's cookieless mode needs no banner only while nothing else on LingoBlack sets a cookie that isn't strictly necessary. **Any new cookie, from any tool, brings the banner question back.**

---

## Methodology: what we measure and how

The question analytics has to answer: **is LingoBlack reaching language learners, and do the ones who arrive start studying?**

| Stage | What we need to know | Measured by |
| --- | --- | --- |
| Reach | How many people visit, and from where | Visitors, pageviews, channel, referrer, UTM campaign, device |
| Interest | Which courses and languages draw people in | Pageviews on `/courses` and `/courses/$courseId` |
| Intent | Who decides to try it | Pageviews on `/signup`, `cta_clicked` |
| Conversion | Who makes an account | `signup_completed` |
| Activation | Who studies at least once | `session_started`, `session_completed` |
| Retention | Who comes back | **LingoBlack's own database** (the review log), not PostHog |

Retention is the one stage PostHog can't answer in cookieless mode, because a visitor has no identity that lasts. LingoBlack already stores every review with its time, so day 1 and day 7 retention come from a query on our own data.

### Events

Pageviews are captured automatically on every route change, and so is the moment a page is left. Everything else is an explicit event from this list. Autocapture is off. A browser test fails if the SDK sends an event that is not in this table (`apps/web/e2e/analytics-options.spec.ts`).

| Event | Sent when | Properties |
| --- | --- | --- |
| `$pageview` | A route loads or changes | The path, with the query string scrubbed (see Privacy rules) |
| `$pageleave` | A page is left or closed. PostHog's web analytics counts bounces and time on a page from it | The same as `$pageview` |
| `cta_clicked` | A visitor clicks a marketing call to action | `location` (`hero`, `nav`, `course`, `closing`: the homepage's last band, #292) |
| `invite_link_opened` | A visitor lands with an invite link | None. Never the code |
| `signup_completed` | Sign-up succeeds. Where account emails are on, at the first sign-in after the learner confirms their email instead, since sign-up answers the same for a registered email (#175). Once per new account (see Counting a sign-up once) | `course_id`, `after_first_words` (`true` or `false`: the new learner studied this course's first words as a visitor, in this browser, in the 3 hours before, #388) |
| `course_added` | A signed-in learner adds a course from the catalog | `course_id` |
| `session_started` | The first card of a study session shows | `course_id`, `studied_as` (`visitor`: a course's first words, with no account, #386. `learner`: a session with an account) |
| `session_completed` | The session summary shows | `course_id`, `cards_reviewed`, `studied_as` |

Event names live in one typed union in the web app, so a new event is a deliberate change to this table and that type, not a string typed in a component.

A property is a course id, a count or one of a few fixed words. None is an id of a person, an email or anything typed. `apps/web/e2e/analytics-funnel.spec.ts` checks every property of every event the app sends against that list, value by value, and fails on one it doesn't know.

`after_first_words` is read from the answers a visitor's first words leave in the browser for their new account ([security.md](./security.md), "A visitor's first answers", #387). They are there to be saved to the account, not for analytics, and nothing is stored to count with. So a visitor who studies in one browser and confirms their email in another counts as `false`.

### Counting a sign-up once

`signup_completed` is sent from two places, and a new account passes exactly one of them:

- **The sign-up form,** where account emails are off (local development), as the account's session opens.
- **`/email-confirmed`,** where they are on: at the first sign-in after the confirmation link, and where Google sends a new account back. "New" there means signed in with no course yet, the same test that adds the first course (#198).

Until #388 a password sign-in loaded `/email-confirmed` twice: the app went there, and Better Auth's client also loaded the sign-in's `callbackURL`. The first load could be cut short after it had sent the event and before the course was added, so the second sent it again. The client's redirect is off now (`disableDefaultFetchPlugins` in `apps/web/src/lib/auth.ts`), and the app alone moves the learner on. A sign-in from anywhere else no longer loads `/email-confirmed` at all.

What this can't tell, because nothing is stored to tell it with (privacy rule 1):

- An account that removed every course, and signs in again from the "Sign in" button of `/email-confirmed`, is counted a second time.
- A learner who confirms their email, closes that page and opens `/signin` by hand is not counted. Their course is still added, by their first review (#174).
- A load of `/email-confirmed` that a learner cuts short themselves, by a reload at the wrong moment, can still count twice.

**Rejected:** a "counted" mark in the browser's storage (it is an analytics entry on the device, which rule 1 forbids), and sending the account's id so PostHog could remove repeats (rule 2).

### Campaign links

Every link we share carries UTM tags, so each channel shows up by name.

| Tag | Use | Values |
| --- | --- | --- |
| `utm_source` | Where the link is posted | `x`, `linkedin`, `reddit`, `discord`, `dev`, `ankiweb`, `alternativeto`, `hackernews`, `producthunt`, `card`, `flyer`, `talk`, `classpack` |
| `utm_medium` | What kind of post | `social`, `community`, `listing`, `email`, `print`, `event` |
| `utm_campaign` | Which push | `word-of-the-week`, `build-in-public`, `mnemonic-challenge`, `beta-launch`, `profile`, or an event's name and month, such as `meetup-2027-02` |

These are every value the marketing plan uses (#213). [marketing.md](./marketing.md#utm-tags) says which medium goes with which source, and a new value is added to both tables in the same commit.

### Reading the data

- One PostHog dashboard, "LingoBlack marketing": visitors by channel, top landing pages, the funnel from landing page to `session_completed`, and sign-ups per week.
- Reviewed weekly. Events show in PostHog's live view within about 30 seconds. PostHog doesn't publish an ingestion delay.
- The funnel only connects steps made on the same day. PostHog counts cookieless visitors with a server hash that uses a daily salt, so a visitor is only stable within one calendar day (see Open questions).

### The first words: five numbers

How we learn whether studying before sign-up helps (#388, decided in [research/study-before-signup.md](./research/study-before-signup.md), part 7). They are read as counts, beside five watched first visits. There is no A/B test, and no clean "before": the first words go on together with open sign-up.

| Number | The one place to read it |
| --- | --- |
| Visitors who open a course page | PostHog: `$pageview` where `$pathname` matches `^/courses/[^/]+$`. It was already sent, so nothing new counts it |
| Start the first words | PostHog: `session_started` where `studied_as` is `visitor` |
| Finish them | PostHog: `session_completed` where `studied_as` is `visitor` |
| Make an account | PostHog: `signup_completed` where `after_first_words` is `true`. Without that filter, every sign-up |
| Come back the next day | LingoBlack's database: `bun run --cwd apps/api db:new-accounts --target production` |

**Owner step: the funnel.** On the "LingoBlack marketing" dashboard in PostHog, add one funnel insight with the first four rows as its steps, in that order. Count unique users, keep the steps in sequential order, and set the conversion window to 1 day. A longer window shows nothing more, since a visitor is a new person to PostHog each day. Someone who studies tonight and signs up tomorrow counts as two people who each stopped.

The first step counts every course page view, a learner's included. The later steps are visitors only, so read the drop from step 1 to step 2 with that in mind.

**The fifth number** comes from the database, because PostHog can't follow anyone to the next day. `db:new-accounts` only reads, and prints three counts and no learner:

```
Accounts made in the last 30 day(s), in production:

New accounts: 12
Studied at least once: 9
Came back the next day: 3 of 8 (38%)
```

- **A new account** was made in the last 30 days (`--days <n>` changes that, 1 to 365), and either confirmed its email or studied. One that never got in is not a sign-up, as for `signup_completed`.
- **Studied at least once** counts an account with any review. A visitor's first words, saved to the account, count.
- **Came back the next day** is an account that studied 12 to 48 hours after it was made, out of the accounts made 48 or more hours ago. It starts at 12 hours so that a second sitting on the first evening is not a return, and a session the next morning is. The database knows no time zone for a learner, so "the next day" can't be a calendar day.
- It reads `study_quarter_hours`, never the review log row by row, and can't tell which accounts followed the first words. So it counts all new accounts. The SQL is in `apps/api/src/accounts/new-accounts.ts`, with its tests beside it.

---

## Privacy rules

These hold for every change that touches analytics.

1. **Nothing on the device.** No analytics cookie, nothing in local or session storage. If a PostHog option needs storage, it stays off.
2. **No identity.** Never call `identify()` or `alias()`. `person_profiles` is `"never"`, which makes `identify()` do nothing. Never send a name, an email, a user ID or a session ID.
3. **No typed content.** Autocapture, session replay, heatmaps and surveys are off, and so is every other feature that reads the page: clicks that do nothing, console lines, errors, web vitals. Each is turned off by name in the SDK's options, so a setting in the PostHog project can't turn it on (see SDK options). The Privacy Policy says we do not store the answers a learner types, and that includes sending them to someone else.
4. **Scrubbed URLs.** An invite link keeps its code in the address (`?invite=`), and PostHog records the address of every page. Captured URLs keep only `utm_*` parameters. Everything else is dropped before the event leaves the browser. The scrubber cleans every address in an event, however deep the SDK puts it, and the SDK sends nothing but events, so no request goes around the scrubber.
5. **Production only.** No project key, no analytics. Local builds, CI and staging have no key, so the analytics module does nothing there.
6. **First-party only.** The browser talks to LingoBlack's origin, and no script comes from PostHog. The proxy forwards a short list of headers (`Accept`, `Content-Type`, `User-Agent`) and adds the visitor's IP. Every other header stays with LingoBlack, `Cookie`, `Authorization` and `Referer` among them, so the sign-in cookie never reaches PostHog. The answer is filtered the same way (`Content-Type`, `Retry-After`), so no cookie from PostHog reaches the browser.
7. **Analytics can't break LingoBlack.** A blocked or failed load is ignored. Nothing a learner does waits on it.
8. **The Privacy Policy says so.** PostHog is named in `/privacy`, and the policy changes in the same commit as the code ([security.md](./security.md), Compliance).

---

## Implementation plan

### 1. PostHog project (owner)

- Create a PostHog Cloud project in the **EU** region (Frankfurt). No card.
- Turn on **Enable cookieless tracking** (Settings → Project → Web analytics). Without it PostHog drops cookieless events.
- Confirm IP capture is off (the EU default for new projects) and accept the data processing agreement, which is self-serve on the free plan.
- Store the project key as the GitHub Actions repository variable `VITE_POSTHOG_KEY`. It is a public, write-only key, so a variable, not a secret. It is a repository variable, not one of the `production` environment, because the job that builds names no environment (#394).

### 2. Web: one analytics module

`apps/web/src/lib/analytics.ts` is the only file that imports `posthog-js`. Everything else calls its `track()`.

- **No key, no work.** `VITE_POSTHOG_KEY` is optional in `packages/schemas/src/env/web.ts`. Without it, `track()` returns at once and `posthog-js` is never downloaded.
- **Loaded late.** `posthog-js` is about 125 KB gzipped. It is imported dynamically after the first paint, so it stays out of the entry bundle. Events sent before it loads wait in a small queue.
- **Never throws.** A failed import or a blocked request is swallowed.
- **One package.** `posthog-js` only, with a caret range like the other web dependencies so the weekly update covers it. No `@posthog/react`: the module needs no provider or hooks.

With the `defaults` date `2026-08-30`, PostHog captures a pageview on every History API navigation, which is how TanStack Router moves between routes. No router code is needed.

#### SDK options

By default `posthog-js` asks PostHog for the project's settings on every page load, and those settings can start features and load more scripts from PostHog. LingoBlack turns that off, so what is collected is decided here, where it is reviewed and tested (#397). The options are in `sdkOptions()` in `analytics.ts`. The names were checked against `posthog-js` 1.467.1. Check them again when the package moves a long way.

| Option | Value | Why |
| --- | --- | --- |
| `api_host` | `"/api/pulse"` | Every request goes to LingoBlack's origin |
| `ui_host` | `"https://eu.posthog.com"` | Where links from the SDK to PostHog's app point |
| `defaults` | `"2026-08-30"` | Pageviews on History API navigation |
| `cookieless_mode` | `"always"` | No cookie, nothing in storage |
| `person_profiles` | `"never"` | No identity. `identify()` does nothing |
| `before_send` | `scrubEvent` | Scrubs every address in an event |
| `advanced_disable_flags` | `true` | No request for the project's settings or for feature flags. Only events go out, and every event passes the scrubber |
| `disable_external_dependency_loading` | `true` | The SDK loads no script from PostHog, whatever asks for one: a feature, a setting or a link |
| `opt_in_site_apps` | `false` | No site apps, which are scripts kept in the PostHog project |
| `disable_compression` | `true` | Bodies stay readable, so the proxy can check which project they are for |
| `autocapture`, `rageclick`, `capture_heatmaps`, `capture_dead_clicks` | `false` | No clicks and no text from the page |
| `capture_performance`, `capture_exceptions`, `capture_webmcp` | `false` | No web vitals, no network timing, no errors, no tool calls |
| `enable_recording_console_log`, `logs.captureConsoleLogs` | `false` | No console lines |
| `disable_session_recording`, `disable_surveys`, `disable_product_tours`, `disable_conversations`, `disable_web_experiments` | `true` | None of these products runs |

Two things the options can't do, so the module does them:

- **The toolbar's entry in storage.** PostHog's toolbar can't load, since it is an external script. The SDK may still keep one entry for it in local storage, so the module deletes that entry right after the SDK starts, and again at sign-out (`endSession`), which keeps privacy rule 1.
- **A key for the browser test.** No build under test has a project key. Where previews exist (the dev server and CI's browser-test build), the module also accepts a dummy key the test puts on the page. The production build drops that branch.

`apps/web/e2e/analytics-options.spec.ts` hands the SDK a project with every feature on and expects only the events in the table above, no request but events, no script, and nothing in storage. It opens invite links and expects no request to hold the code, and it checks that the toolbar's entry is gone. It also runs each body the SDK sends through the proxy's own project check, so a `posthog-js` update that changes the body format fails in CI, not in production. The stand-in in the test answers every request, so the test sends nothing to PostHog.

**Rejected:** trusting the project's settings to stay off (one click in PostHog would change what LingoBlack collects, with no review), and the `no-external` build of `posthog-js` alone (it stops the scripts, but not the settings request, the flags request or the features that need no script).

### 3. API: a first-party proxy

A route in `apps/api` (working name `/api/pulse/*`) forwards to PostHog's EU hosts, following PostHog's Cloudflare Workers guide.

- Forwards three request headers (`Accept`, `Content-Type`, `User-Agent`) and no others, so `Cookie`, `Authorization` and `Referer` stay with LingoBlack. Passes the visitor's IP (`CF-Connecting-IP`) on as `X-Forwarded-For`. PostHog needs the IP and the user agent to tell visitors apart, and the IP is not stored.
- Hands the browser two of PostHog's response headers (`Content-Type`, `Retry-After`) and no others, so no `Set-Cookie` from PostHog reaches the browser.
- Skips the database: no rate-limit row and no session lookup.
- Forwards only `POST` to the two paths the SDK sends events to (`/e/` and `/i/v0/e/`), and refuses any other before reading its body. A body is at most 1 MB, refused by its `Content-Length` or as it streams in (#395). The paths for settings, flags, recordings and PostHog's scripts are refused, because the SDK no longer asks for them (#397).
- Runs on production only. `ANALYTICS_PROXY` in `apps/api/wrangler.jsonc` is `on` there and `off` locally and on staging, where the route answers `404`.
- Forwards only LingoBlack's own project, once the owner has set the key (see Deploy). The proxy reads each body and refuses it (`403`) unless every event names the project key in the Worker secret `POSTHOG_PROJECT_KEY`. A body the proxy can't read is refused too, which is why the SDK's compression is off. Until the secret is set, the proxy checks no project.
- The name is neutral on purpose. Blockers match words like `analytics`, `tracking` and `posthog`.

It lives in the API, not the gate Worker, because every server route already sits under `/api`: no change to `apps/gate/wrangler.jsonc`, and the route gets the API's tests.

### 4. Deploy

- `production.yml` passes `VITE_POSTHOG_KEY` to the web build, in its `build` job. `staging.yml` and `verify.yml` do not.
- **Owner step, once:** set the same key as a secret on the production API Worker, for the proxy's project check: `bunx wrangler secret put POSTHOG_PROJECT_KEY --env production` in `apps/api`, with the value of `VITE_POSTHOG_KEY`. A secret stays across deploys. Without it everything works as before and the proxy checks no project. If the key ever changes, change the variable and the secret together, or the proxy refuses every event.
- **Rejected:** writing the key into `wrangler.jsonc` (it is public, but the secret scan rightly stops a key in a commit), and passing it from `production.yml` at deploy (the deploy job may run only fixed Wrangler commands, #394).
- The Content Security Policy (#168) needs no PostHog hostname, because every request is same-origin.

### 5. Privacy Policy

`apps/web/src/routes/_marketing/privacy.tsx`, in the same commit as the code:

- "We do not use analytics or tracking tools." becomes a plain statement of what we do: we count visits, without cookies, and without knowing who you are.
- PostHog joins "Who else sees it", with what it receives (the page, the referrer, the device type) and where (the EU).
- "Why we use it" gains understanding how people find and use LingoBlack, as a legitimate interest.
- "How long we keep it" gains PostHog's retention: 1 year on the free plan.
- "We do not use cookies from other companies." stays, and stays true.
- The `updated` date changes.
- Since #388 the "Visits" line also says we count whether a study session is started and finished, with or without an account, and whether a new account follows a course's first words.

### 6. Verify on production

Checked on https://lingoblack.com on 2026-11-30:

- DevTools: only the better-auth session cookie; no PostHog cookie and nothing new in local or session storage.
- Every analytics request goes to `/api/pulse/*` on LingoBlack's origin (config + `e/`). Since #397 there is no config request, only `e/`.
- Activity → Live shows `$pageview`, `cta_clicked`, `invite_link_opened`, `signup_completed`, `session_started`, and `session_completed`. Live labels people as `$posthog_cookieless` until ingestion finishes the server hash; that is expected, and "No profile associated with this ID" matches `person_profiles: "never"`.
- An invite signup's URL/Screen is `https://lingoblack.com/signup` with no `?invite=` code.
- Two browsers (normal + incognito) produced separate Live activity; Activity → Events can lag Live while cookieless hashing runs.
- Country data: none (see Open questions).

---

## Why PostHog

Compared on 2026-11-27 against six criteria: no cookie banner, fits Vite + React + TanStack Router on Cloudflare Workers, actively maintained, usable from React Native later, helps with SEO, and free.

| Tool | Outcome | Reason |
| --- | --- | --- |
| **PostHog** | **Chosen** | Free to 1M events a month with no card, a documented cookieless mode, an official Expo SDK, an official Cloudflare Workers proxy guide, open source, EU hosting |
| Plausible | Runner-up | The best fit on every point except price: 9 USD a month, no free plan. A 2.6 KB script and built-in Search Console. The move to make if LingoBlack starts paying |
| Fathom | Rejected | 15 USD a month, no free plan, closed source |
| Umami | Not chosen | Free to 100k events and cookieless, but no React Native guidance |
| GoatCounter | Rejected | Free, but one maintainer and route changes need manual tracking |
| Cloudflare Web Analytics | Rejected | Free and already our host, but no custom events, so it can't count a sign-up |
| TinyAnalytics, Lite Analytics, MicroAnalytics, Analytic Accelerator | Rejected | Too young, or showing weak maintenance (stale policies, empty docs pages) |
| Google Analytics 4 | Rejected | Sets `_ga` cookies for 2 years, which is what requires a banner |

### What cookieless mode costs

Accepted on 2026-11-27:

- No session replay and no surveys. PostHog lists both as unavailable in this mode.
- No per-user tracking, so no retention or multi-day funnels in PostHog.
- No country data. PostHog strips the IP before GeoIP runs in cookieless mode, so `$geoip_*` stays empty and the Web Analytics world map stays blank.
- A heavy script (about 125 KB gzipped, against 2.6 KB for Plausible), paid for by loading it late.

### Limits and the way out

- **Free plan:** 1M events a month, one project, 1 year of data, community support. PostHog's docs don't say what happens past the allowance with no card. LingoBlack is far below it, and with no card there is nothing to charge.
- **Self-hosting is not the free route.** PostHog's self-host wants a 16 GB server and is officially unsupported. Open source buys the right to read the code and to leave, not free hosting.
- **Leaving:** only `analytics.ts` and the proxy route know PostHog exists. Moving to Plausible means rewriting those two files.

---

## SEO

Analytics and SEO are separate jobs. This plan covers the first. The second has its own plan: [seo.md](./seo.md) (#212).

- **Google Search Console** is the source for search queries, clicks and position. A Domain property waits on the production domain (#175 buys it). A URL-prefix property is verified with a file on the site, so it may work on the `workers.dev` address already ([seo.md](./seo.md), Stage 4). Its newest data is marked preliminary.
- **In PostHog,** Search Console can be connected later as a data source (1M rows a month free). It is not part of the web analytics dashboard, so it takes setup.
- **The real SEO gaps are not analytics.** Public pages are client-rendered, and `apps/web/public` has no `robots.txt` or `sitemap.xml`. #178 decided how public pages are rendered (static HTML, in Phase 3). Titles, descriptions, the sitemap and `robots.txt` are planned in [seo.md](./seo.md), in stages that don't wait on it.

---

## Mobile (Phase 4)

PostHog's official SDK, `posthog-react-native`, supports Expo. The same event names apply, so web and mobile land in one project.

Decide when Phase 4 starts ([mobile.md](./mobile.md)):

- The React Native SDK has no documented cookieless mode and keeps data in the device's file storage by default. Find out what `persistence: "memory"` gives up.
- App stores ask for a privacy label that lists analytics. Fill it in from this doc.
- Whether a signed-in app user is identified is a new decision with its own consent question. It is not covered by the web choice above.

---

## Open questions

Answered 2026-11-30 while verifying production (#211).

| Question | Answer |
| --- | --- |
| Does cookieless mode give country data? | **No.** PostHog strips the IP before GeoIP and bot detection run ([cookieless tracking](https://posthog.com/tutorials/cookieless-tracking)). The world map stays empty. |
| How long does a cookieless visitor hash last? | **One calendar day.** The hash is `hash(team_id, daily_salt, ip, user_agent, hostname)`; the salt rotates daily and is deleted after that day is processed. |
| Honor Do Not Track and Global Privacy Control? | **No.** In `cookieless_mode: "always"`, PostHog ignores `opt_out_capturing()`. Honoring DNT/GPC would mean not loading the SDK at all. We did not add that gate; analytics stays on for every production visit. |
| Can the slim or `no-external` build of `posthog-js` replace the full one? | **Not needed.** Keep the default dynamic import. Slim is still experimental and needs extension bundles for pageviews. `no-external` would stop the SDK loading scripts from PostHog, and since #397 the option `disable_external_dependency_loading` does that already, along with the options that stop the settings request and every feature it could start (see SDK options). This replaces the earlier answer, which left `no-external` as optional hardening. |

---

## Sources

Read on 2026-11-27.

- PostHog: [pricing](https://posthog.com/pricing), [JS config reference](https://posthog.com/docs/libraries/js/config), [data collection and cookieless mode](https://posthog.com/docs/privacy/data-collection), [GDPR](https://posthog.com/docs/privacy/gdpr-compliance), [web analytics](https://posthog.com/docs/web-analytics), [React](https://posthog.com/docs/libraries/react), [React Native](https://posthog.com/docs/libraries/react-native), [Cloudflare proxy](https://posthog.com/docs/advanced/proxy/cloudflare), [Search Console source](https://posthog.com/docs/data-pipelines/sources/google-search-console), [self-hosting](https://posthog.com/docs/self-host)
- Plausible: [data policy](https://plausible.io/data-policy), [plans](https://plausible.io/docs/subscription-plans), [trial](https://plausible.io/docs/trial), [events API](https://plausible.io/docs/events-api), [Search Console](https://plausible.io/docs/google-search-console-integration)
- Google Analytics: [cookie usage](https://support.google.com/analytics/answer/11397207)
- Bundle sizes: [bundlephobia](https://bundlephobia.com/), `posthog-js` 1.455.4 and `@plausible-analytics/tracker` 0.4.7
