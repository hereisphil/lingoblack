# Analytics

**Related:** [roadmap.md](./roadmap.md) · [security.md](./security.md) · [mobile.md](./mobile.md) · [architecture.md](./architecture.md) · [seo.md](./seo.md) · [marketing.md](./marketing.md) · [aeo.md](./aeo.md) · issue #211 · issue #213 · issue #214

**Status:** built 2026-11-30 (issue #211). Decided 2026-11-27.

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

Pageviews are captured automatically on every route change. Everything else is an explicit event from this list. Autocapture is off.

| Event | Sent when | Properties |
| --- | --- | --- |
| `$pageview` | A route loads or changes | The path, with the query string scrubbed (see Privacy rules) |
| `cta_clicked` | A visitor clicks a marketing call to action | `location` (`hero`, `nav`, `course`, `closing`: the homepage's last band, #292) |
| `invite_link_opened` | A visitor lands with an invite link | None. Never the code |
| `signup_completed` | Sign-up succeeds. Where account emails are on, when the learner first confirms their email instead, since sign-up answers the same for a registered email (#175) | `course_id` |
| `course_added` | A signed-in learner adds a course from the catalog | `course_id` |
| `session_started` | The first card of a study session shows | `course_id` |
| `session_completed` | The session summary shows | `course_id`, `cards_reviewed` |

Event names live in one typed union in the web app, so a new event is a deliberate change to this table and that type, not a string typed in a component.

### Campaign links

Every link we share carries UTM tags, so each channel shows up by name.

| Tag | Use | Example |
| --- | --- | --- |
| `utm_source` | Where the link is posted | `reddit`, `linkedin`, `discord` |
| `utm_medium` | What kind of post | `social`, `community`, `email` |
| `utm_campaign` | Which push | `beta-launch` |

### Reading the data

- One PostHog dashboard, "LingoBlack marketing": visitors by channel, top landing pages, the funnel from landing page to `session_completed`, and sign-ups per week.
- Reviewed weekly. Events show in PostHog's live view within about 30 seconds. PostHog doesn't publish an ingestion delay.
- The funnel only connects steps made on the same day. PostHog counts cookieless visitors with a server hash that uses a daily salt, so a visitor is only stable within one calendar day (see Open questions).

---

## Privacy rules

These hold for every change that touches analytics.

1. **Nothing on the device.** No analytics cookie, nothing in local or session storage. If a PostHog option needs storage, it stays off.
2. **No identity.** Never call `identify()` or `alias()`. `person_profiles` is `"never"`, which makes `identify()` do nothing. Never send a name, an email, a user ID or a session ID.
3. **No typed content.** Autocapture, session replay, heatmaps and surveys are off. The Privacy Policy says we do not store the answers a learner types, and that includes sending them to someone else.
4. **Scrubbed URLs.** An invite link keeps its code in the address (`?invite=`), and PostHog records the address of every page. Captured URLs keep only `utm_*` parameters. Everything else is dropped before the event leaves the browser.
5. **Production only.** No project key, no analytics. Local builds, CI and staging have no key, so the analytics module does nothing there.
6. **First-party only.** The browser talks to LingoBlack's origin. The proxy removes the `Cookie` and `Authorization` headers before forwarding, so the sign-in cookie never reaches PostHog.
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

Starting configuration. Confirm each option against PostHog's config reference when building:

```ts
posthog.init(key, {
  api_host: "/api/pulse",
  ui_host: "https://eu.posthog.com",
  defaults: "2026-08-30",
  cookieless_mode: "always",
  person_profiles: "never",
  autocapture: false,
  disable_session_recording: true,
  disable_surveys: true,
  before_send: scrubUrls,
})
```

With that `defaults` date, PostHog captures a pageview on every History API navigation, which is how TanStack Router moves between routes. No router code is needed.

### 3. API: a first-party proxy

A route in `apps/api` (working name `/api/pulse/*`) forwards to PostHog's EU hosts, following PostHog's Cloudflare Workers guide.

- Removes `Cookie` and `Authorization`, and passes the visitor's IP (`CF-Connecting-IP`) on as `X-Forwarded-For`. PostHog needs the IP to tell visitors apart, and it is not stored.
- Skips the database: no rate-limit row and no session lookup.
- Forwards only the methods and paths PostHog's SDK uses, and refuses any other before reading its body. A body is at most 1 MB, refused by its `Content-Length` or as it streams in (#395).
- The name is neutral on purpose. Blockers match words like `analytics`, `tracking` and `posthog`.

It lives in the API, not the gate Worker, because every server route already sits under `/api`: no change to `apps/gate/wrangler.jsonc`, and the route gets the API's tests.

### 4. Deploy

- `production.yml` passes `VITE_POSTHOG_KEY` to the web build, in its `build` job. `staging.yml` and `verify.yml` do not.
- The Content Security Policy (#168) needs no PostHog hostname, because every request is same-origin.

### 5. Privacy Policy

`apps/web/src/routes/_marketing/privacy.tsx`, in the same commit as the code:

- "We do not use analytics or tracking tools." becomes a plain statement of what we do: we count visits, without cookies, and without knowing who you are.
- PostHog joins "Who else sees it", with what it receives (the page, the referrer, the device type) and where (the EU).
- "Why we use it" gains understanding how people find and use LingoBlack, as a legitimate interest.
- "How long we keep it" gains PostHog's retention: 1 year on the free plan.
- "We do not use cookies from other companies." stays, and stays true.
- The `updated` date changes.

### 6. Verify on production

Checked on https://lingoblack.com on 2026-11-30:

- DevTools: only the better-auth session cookie; no PostHog cookie and nothing new in local or session storage.
- Every analytics request goes to `/api/pulse/*` on LingoBlack's origin (config + `e/`).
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
| Can the slim or `no-external` build of `posthog-js` replace the full one? | **Not now.** Keep the default dynamic import. Slim is still experimental and needs extension bundles for pageviews; `no-external` is optional hardening later. Replay, surveys and heatmaps are already off. |

---

## Sources

Read on 2026-11-27.

- PostHog: [pricing](https://posthog.com/pricing), [JS config reference](https://posthog.com/docs/libraries/js/config), [data collection and cookieless mode](https://posthog.com/docs/privacy/data-collection), [GDPR](https://posthog.com/docs/privacy/gdpr-compliance), [web analytics](https://posthog.com/docs/web-analytics), [React](https://posthog.com/docs/libraries/react), [React Native](https://posthog.com/docs/libraries/react-native), [Cloudflare proxy](https://posthog.com/docs/advanced/proxy/cloudflare), [Search Console source](https://posthog.com/docs/data-pipelines/sources/google-search-console), [self-hosting](https://posthog.com/docs/self-host)
- Plausible: [data policy](https://plausible.io/data-policy), [plans](https://plausible.io/docs/subscription-plans), [trial](https://plausible.io/docs/trial), [events API](https://plausible.io/docs/events-api), [Search Console](https://plausible.io/docs/google-search-console-integration)
- Google Analytics: [cookie usage](https://support.google.com/analytics/answer/11397207)
- Bundle sizes: [bundlephobia](https://bundlephobia.com/), `posthog-js` 1.455.4 and `@plausible-analytics/tracker` 0.4.7
