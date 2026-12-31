# SEO

**Related:** [analytics.md](./analytics.md) · [marketing.md](./marketing.md) · [aeo.md](./aeo.md) · [architecture.md](./architecture.md) · [roadmap.md](./roadmap.md) · [i18n.md](./i18n.md) · [product-ux.md](./product-ux.md) · issue #212 · issue #178 · issue #213 · issue #214

**Status:** built. Decided 2026-11-27. Stages 1 and 2 shipped on 2026-12-22: the metadata table, a `head` on every route, `robots.txt` and the site-wide tags, then each page's tags and status in the first response, `/sitemap.xml` and the JSON-LD. The Content pages shipped on 2026-12-24: `/about`, the two comparisons and the three guides. Stage 4 is done as far as it can be on 2026-12-31: Google and Bing have the site and its sitemap, Brave has the home page, IndexNow is built and first runs with the next production deploy, and the baselines are under [Measuring results](#measuring-results). Stage 3 is Phase 3 (#178). Link previews work in Discord, Slack and iMessage ([Link previews](#link-previews-2026-12-31)). What is left is waiting, not work: Google has three pages to crawl again, asked for on 2026-12-31 and checked again in #435. The listing on AlternativeTo and Reddit are marketing work, in #213.

How LingoBlack gets found by the people it is built for: serious adult language learners who want mnemonics and spaced repetition. Covers the keywords, the metadata, the content changes, and how results are measured, on more than one search engine.

---

## Decision

| Question | Answer |
| --- | --- |
| Who we want to reach | Learners who miss old Memrise's mems, find Anki too much work, or search for a way to make words stick |
| Keywords | 14 specific phrases, each owned by one page (see Keywords). No generic terms like "learn Spanish" |
| Where keywords go | Titles, descriptions, headings and body copy. **No `<meta name="keywords">` tag** |
| Metadata | One typed table in the web app: a title and a description per public page, plus link-preview tags |
| First technical rule | **Metadata is in the first HTML response.** Today it is not (see Where LingoBlack stands today) |
| Search engines | Google, the Bing family (Bing, Yahoo, DuckDuckGo, Ecosia, Copilot), and Brave. Not Yandex, Baidu or Naver |
| Measuring | Google Search Console and Bing Webmaster Tools for search, PostHog (#211) for what visitors do next |
| Cost | 0 USD. Every tool in this plan is free at LingoBlack's size |
| Rendering | Decided in #178 (2026-12-11), not built yet: in Phase 3 every public page becomes a static HTML file, built from the React app through TanStack Start. This plan says what the pages must contain |

---

## Where LingoBlack stands today

Measured on production (`memli.thereisphil.workers.dev`) on 2026-11-27 with `curl`, which sees what a crawler sees before any JavaScript runs.

| Request | Answer | Problem |
| --- | --- | --- |
| `/` | 200, 4,249 bytes, `<title>Memli</title>`, empty `<div id="root">` | No description, no link-preview tags, no content |
| `/courses`, `/courses/french-starter` | The same 4,249 bytes | Every page looks identical until JavaScript runs |
| `/robots.txt` | 200, `text/html`, the same shell | Not a robots file |
| `/sitemap.xml` | 200, `text/html`, the same shell | Not a sitemap (a real one since Stage 2) |
| `/vite.svg` (the favicon) | 200, `text/html`, the same shell | The icon file does not exist |
| `/this-page-does-not-exist` | 200, the same shell | A "soft 404": a missing page that says it is fine |

The cause is one line in `apps/gate/wrangler.jsonc`: `"not_found_handling": "single-page-application"` answers every unknown path with `index.html` and status 200.

In the app itself:

- Only three routes set a title (`/courses`, `/courses/$courseId`, `/dashboard`), through TanStack Router's `head`. The landing page is just "Memli".
- No route sets a description.
- `/about`, `/pricing`, `/blog`, `/community` and `/contact` are one-line "coming soon" placeholders.
- Sign-up is invite-only (#191). A visitor from search can browse courses but can't make an account without a code.

### Who runs our JavaScript

This decides how much of the above matters.

| Reader | Runs JavaScript? | Source |
| --- | --- | --- |
| Googlebot | Yes. Pages with status 200 are queued for rendering, which takes "a few seconds, but it can take longer" | Google, JavaScript SEO basics |
| Bingbot | Not reliably. "Content that cannot be reliably rendered may not be indexed" | Bing Webmaster Guidelines |
| DuckDuckGo, Yahoo, Ecosia, Copilot | They use Bing's results, so the same as Bing | Each engine's own help page |
| AI crawlers (OAI-SearchBot, PerplexityBot, ClaudeBot) | No, according to one third-party study from December 2024. Their own docs don't say | Vercel and MERJ |
| Discord and iMessage link previews | No. Discord: "No code is executed" | Discord and Apple developer docs |
| Slack, WhatsApp, LinkedIn link previews | Not stated. Each fetches the page once and reads the `<head>` | Their developer docs |

Google can see LingoBlack today. Almost nothing else can. A link to a course pasted in Discord shows a blank card. (No longer: since Stage 2 it shows a full one, [Link previews](#link-previews-2026-12-31).)

---

## Methodology: how the keywords were chosen

### 1. Start from the learner, not the product

[product.md](./product.md) names the audience: motivated, independent adult learners, polyglots and exam students, 18 to 35, on Reddit and Discord. Its persona used to love old Memrise for the community "mems", finds Duolingo too slow and Anki "complicated and boring".

That gives four kinds of searcher, each with a different intent:

| Searcher | Intent | What they type |
| --- | --- | --- |
| The old-Memrise learner | Commercial: comparing options | "app like old memrise" |
| The frustrated Anki user | Commercial | "anki alternative for language learning" |
| The method seeker | Informational: wants an answer | "how to remember spanish words" |
| The beginner picking a first course | Informational, close to acting | "first french words to learn" |

### 2. Collect what people really type, on three engines

Budget is 0 USD, and the paid tools start at 29 USD a month (Ahrefs Starter) or 139 USD (Semrush). So the evidence comes from free sources:

| Source | What it proves | Used |
| --- | --- | --- |
| Autocomplete on Google, Bing and DuckDuckGo | A phrase is typed often enough to be suggested. It is not a search volume | Yes: 50 seed phrases on each engine, 2026-11-27 |
| Competitors' own titles and descriptions | Which words they claim, and which they leave free | Yes: 10 sites (Quizlet answered with a CAPTCHA) |
| Who ranks today | Whether a new site has a chance | One query only. DuckDuckGo blocked the rest as automated |
| Bing Webmaster Tools Keyword Research | Real Bing search volumes, free | After the site is verified |
| Google Search Console | The queries LingoBlack actually shows up for | After the site is verified. This becomes the source of truth |
| Google Keyword Planner | Google volume estimates | Not used. It needs a Google Ads account with billing details |
| Google Trends | Interest in one phrase against another, on a 0 to 100 scale | Optional, for comparing two candidates |

**No search volumes are quoted in this plan, because none were measured.** Autocomplete shows that demand exists. The volumes come later from Bing and Search Console, and the keyword list gets reviewed against them (see Measuring results).

### 3. Keep a phrase only if it passes four rules

1. **Specific.** Three words or more, or it names a competitor or a language. "Flashcards" fails. "Spanish mnemonics app" passes.
2. **Seen.** At least one engine's autocomplete suggested it.
3. **True.** LingoBlack can honestly answer it today, or will when the page ships. "Anki alternative ios" fails: there is no iOS app.
4. **One page.** Each phrase belongs to exactly one page, so two pages never compete for it.

### What the evidence showed

- **The Memrise story is real demand, and mostly a Google one.** Google suggests "app like old memrise", "what happened to the old memrise", "memrise community courses alternative" and "memrise alternative reddit". Bing and DuckDuckGo only offer "memrise alternatives".
- **Bare "anki alternative" is the wrong fight.** Its suggestions are "ios", "iphone", "ipad" and "android". Those searchers want a mobile app. "Anki alternative for language learning" and "anki is too complicated" fit LingoBlack.
- **Mnemonics plus a language is open ground.** Google suggests "learn spanish vocabulary with mnemonics", "spanish mnemonics app" and "french visual mnemonics". Of the 10 competitor sites read, only WaniKani (Japanese kanji) and Drops use "mnemonic" in their description.
- **"How to remember..." is on every engine.** "How to remember spanish words" and "how to remember french words" are suggested by Google, Bing and DuckDuckGo alike.
- **DuckDuckGo's suggestions are Bing's.** For almost every seed, DuckDuckGo returned Bing's list cut to eight. One piece of work serves both.
- **People add "reddit".** "Memrise alternative reddit", "anki alternative reddit" and "spaced repetition app reddit" all appear. The audience trusts threads over listicles.
- **Listicles own "memrise alternative".** On DuckDuckGo the first page is AlternativeTo, G2, FluentU and seven more "best alternatives" lists. LingoBlack won't outrank them soon. Being listed on them is the realistic route (see Off the site).
- **Nobody ranks with the keywords meta tag.** Google: it "has no effect on indexing and ranking at all". Bing's current guidelines don't mention it. Duolingo, WaniKani and Drops still ship one. Anki, Memrise and Brainscape don't.

---

## Keywords

Each phrase has one home. "G", "B" and "D" mark which engine's autocomplete suggested it (Google, Bing, DuckDuckGo).

| # | Keyword | Seen on | Intent | Page that owns it |
| --- | --- | --- | --- | --- |
| 1 | learn vocabulary with mnemonics | G (as "learn spanish vocabulary with mnemonics", "mnemonics for vocabulary learning") | Informational | `/` |
| 2 | spaced repetition vocabulary app | G | Commercial | `/` |
| 3 | spanish mnemonics app | G | Commercial | `/courses/spanish-starter` |
| 4 | first spanish words to learn | G, B, D | Informational | `/courses/spanish-starter` |
| 5 | beginner spanish vocabulary | G, B, D | Informational | `/courses/spanish-starter` |
| 6 | french visual mnemonics | G (also "french mnemonics") | Informational | `/courses/french-starter` |
| 7 | first french words to learn | G | Informational | `/courses/french-starter` |
| 8 | beginner french vocabulary | G, B, D | Informational | `/courses/french-starter` |
| 9 | app like old memrise | G | Commercial | `/alternatives/memrise` |
| 10 | memrise community courses alternative | G | Commercial | `/alternatives/memrise` |
| 11 | anki alternative for language learning | G | Commercial | `/alternatives/anki` |
| 12 | how to remember spanish words | G, B, D | Informational | `/blog/how-to-remember-spanish-words` |
| 13 | how to remember french words | G, B, D | Informational | `/blog/how-to-remember-french-words` |
| 14 | fsrs algorithm | G, B | Informational | `/blog/fsrs-explained` |

Brand searches ("lingoblack", "lingoblack app", "lingoblack login") belong to `/` and `/signin`. They need no copy, only a site that is indexed with the right name (#215).

### Not targeting, and why

| Keyword | Why not |
| --- | --- |
| "learn spanish", "learn french", "language learning app", "flashcards" | Generic. Owned by Duolingo, Babbel and Quizlet. Nobody typing these is asking for mnemonics |
| "duolingo alternative" | Wrong audience. The proposal says casual Duolingo learners are not LingoBlack's market |
| "anki alternative" (bare) | Its searchers want a phone app. LingoBlack has none until Phase 4 |
| "spaced repetition app" (bare) | Anki, Brainscape and Mochi lead with it. LingoBlack uses the longer forms: "for vocabulary", "spanish", "french" |
| "most common spanish words" | People want a list, a PDF or an Anki deck. A future public word list could answer it. No page does today |
| "memrise alternative" (bare) | Ten listicles hold the first page. LingoBlack targets the two longer Memrise phrases and gets listed on the listicles |

### What the keyword research says about the product

Bing suggests "how to memorize japanese vocabulary" and "how to memorize korean vocabulary". Google suggests "hiragana mnemonic flashcards". The proposal's persona is learning Korean. LingoBlack has French and Spanish. Search demand is a reason to make Japanese or Korean the next course.

---

## Metadata

### Rules

1. **One table.** A typed map in the web app (`apps/web/src/lib/seo.ts`) holds every public page's title and description. Routes read it in `head`. Nothing types a title into a component.
2. **Every public page has its own title and description.** No two are the same.
3. **Title:** the page's main keyword first, the brand last, joined by " · " (the separator the app already uses). 60 characters or fewer, so "Vocabulary" is "Vocab" in the two titles it would push over.
4. **Description:** one or two plain sentences that say what the page gives the visitor. 155 characters or fewer.
5. **No em dashes, and no claims LingoBlack can't back.** Titles and descriptions are customer-facing copy.
6. **No keywords meta tag.**
7. **The brand is one constant,** `BRAND` in `@workspace/schemas/brand` (#215). A name in a title or description reads it, never a literal.
8. **A test holds the table to these rules** (`apps/web/src/lib/seo.test.ts`): every route file takes its `head` from the table, every page with a fixed address has an entry, no two titles or descriptions match, and each fits its length. It also fails if `index.html` ships a different title than the home page's, or a `noindex`.

The 60 and 155 are display rules of thumb, not limits. Google says "there's no limit" on either and cuts them to fit the screen. Google also rewrites titles and snippets when it thinks it can do better, so these are requests, not guarantees.

### Site-wide tags, in `index.html`

These are the same on every page, so they can ship in the shell today.

```html
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta property="og:site_name" content="LingoBlack" />
<meta property="og:type" content="website" />
<meta property="og:image" content="https://{host}/og/default.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="LingoBlack: learn vocabulary with mnemonics and spaced repetition" />
<meta name="twitter:card" content="summary_large_image" />
```

- **Favicon.** Today's `/vite.svg` doesn't exist. Google wants a square icon, recommends larger than 48 by 48 pixels, and doesn't list SVG among its formats, so the `.ico` or a PNG is the one Google uses. Exported from the brand mark.
- **Link-preview image.** 1200 by 630 pixels (Meta's recommendation, and wide enough for iMessage's 900 pixel minimum), under 600 KB (WhatsApp's limit). One default image now: the logo, the home title, amber on navy.
- **`og:image` must be an absolute URL,** so it changes when the domain does.

### Per-page tags

Set per route: `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:title`, `og:description`, `og:url`. The Open Graph title and description reuse the page's own.

**Pages that exist today**

| Page | Title | Description |
| --- | --- | --- |
| `/` | Learn Vocab with Mnemonics & Spaced Repetition · LingoBlack | LingoBlack ties new words to memory hooks, then brings them back with spaced repetition before you forget. Browse courses, no account needed. |
| `/courses` | Vocabulary Courses with Mnemonics · LingoBlack | Pick a vocabulary course and see its first words before you sign up. Learn with mnemonic stories and spaced repetition reviews. |
| `/courses/french-starter` | French Starter: French Vocab with Mnemonics · LingoBlack | Your first French words: people, food, home, getting around, and the verbs to use them. 128 words, with mnemonics and spaced repetition reviews. |
| `/courses/spanish-starter` | Spanish Starter: Spanish Vocab with Mnemonics · LingoBlack | Your first Spanish words: people, food, home, getting around, and the verbs to use them. 130 words, with mnemonics and spaced repetition reviews. |
| `/signin` | Sign In · LingoBlack | Sign in to LingoBlack to pick up your reviews where you left off. |
| `/privacy` | Privacy Policy · LingoBlack | What LingoBlack collects, why, who else sees it, and how to delete it. Written in plain language. |
| `/terms` | Terms of Service · LingoBlack | The rules for using LingoBlack, in plain language. |
| `/code-of-conduct` | Community Code of Conduct · LingoBlack | What kind of mnemonics are welcome on LingoBlack, where the line is, and how to report one. |
| `/about` | About: Who Builds It and Why · LingoBlack | Who builds LingoBlack, why, what it has today and what is not built yet: a free web app for learning vocabulary with mnemonics. |
| `/contact` | Contact: Email the Person Who Builds It · LingoBlack | How to reach LingoBlack: one email address for questions, account help, course mistakes, bug reports, privacy requests and press. One person answers. |
| `/alternatives/memrise` | A Memrise Alternative Built Around Mnemonics · LingoBlack | Miss the mems from old Memrise? LingoBlack teaches words with mnemonic stories and FSRS reviews. See what it has today and what is still coming. |
| `/alternatives/anki` | An Anki Alternative for Language Learners · LingoBlack | LingoBlack uses FSRS, the scheduler Anki users know, with courses and mnemonics ready to study in the browser. No decks to build, no settings to tune. |
| `/blog` | Blog: Mnemonics and Spaced Repetition · LingoBlack | Guides from LingoBlack on remembering Spanish and French words with mnemonics, and on how FSRS decides when a word comes back. |
| `/blog/how-to-remember-spanish-words` | How to Remember Spanish Words with Mnemonics · LingoBlack | Why Spanish words slip away, and how a mnemonic story plus spaced repetition makes them stay. With worked examples from the Spanish Starter course. |
| `/blog/how-to-remember-french-words` | How to Remember French Words with Mnemonics · LingoBlack | Why French words slip away, and how a mnemonic story plus spaced repetition makes them stay. With worked examples from the French Starter course. |
| `/blog/fsrs-explained` | FSRS Algorithm Explained in Plain Language · LingoBlack | What the FSRS algorithm is, how it decides when a word comes back, and why LingoBlack uses it instead of a fixed review schedule. |

Course pages come from a template, because courses come from the database:

```text
Title:        {course title}: {language} Vocab with Mnemonics · LingoBlack
Description:  {course description} {word count} words, with mnemonics and spaced repetition reviews.
```

If a course's own description is long, the template drops the second sentence before it cuts the first, and it cuts at a word. The language is named in English until the site has a second UI language ([i18n.md](./i18n.md)).

The home title and description were first written longer ("LingoBlack: Learn Vocabulary with Mnemonics and Spaced Repetition", 65 characters). The table ships the forms above, which fit rule 3 and rule 4.

Pages that stay out of the index have an entry too, so no route types its own title: `/signup`, the four email steps (`/check-inbox`, `/email-confirmed`, `/forgot-password`, `/reset-password`), `/dashboard`, `/profile`, `/settings`, a course's settings, a study session, a visitor's first words, the two placeholders (`/pricing`, `/community`), and the two not-found screens.

**Pages this plan added**

Written on 2026-12-24 (#212, Content), and in the table above since. Three titles and one description from the first draft ran past rule 3 and rule 4, so they were trimmed as each page was written:

| Page | First draft | Shipped |
| --- | --- | --- |
| `/blog/how-to-remember-spanish-words` | How to Remember Spanish Words: Mnemonics That Stick · LingoBlack (64) | How to Remember Spanish Words with Mnemonics · LingoBlack |
| `/blog/how-to-remember-french-words` | How to Remember French Words: Mnemonics That Stick · LingoBlack (63) | How to Remember French Words with Mnemonics · LingoBlack |
| `/blog/fsrs-explained` | FSRS Explained: When to Review a Word So It Sticks · LingoBlack (63) | FSRS Algorithm Explained in Plain Language · LingoBlack. It carries keyword 14 whole, and the first draft is the page's H1 |
| `/alternatives/memrise` (description) | "...puts a memory hook on every word and schedules reviews with FSRS..." (157) | "...teaches words with mnemonic stories and FSRS reviews...". Shorter, and it no longer says every word has a story |

### Canonical URLs

- **One host.** `https://lingoblack.com` is the only address that serves pages. `http://` and `www.` answer 301 to it, with the path and query kept (zone settings, [security.md](./security.md), "Origin and exposure"), so search engines see one site.
- Every public page names itself as canonical, as an absolute URL with no query string. That drops `?invite=`, `?welcome`, `?language=` and `utm_*`, so one page never counts as several.
- Since Stage 2 the gate writes each page's own canonical into the HTML, and the route sets the same one with JavaScript. `index.html` itself still has none: a fixed canonical in the shell would tell every page it is the home page.

### What stays out of the index

| Page | How | Why |
| --- | --- | --- |
| `/dashboard`, `/settings`, `/study/*` | `noindex`, set in the route's `head` | Signed-in pages. A crawler only ever sees the sign-in redirect |
| `/first-words/*` | `noindex`, set in the route's `head` | A visitor's first round of a course (#386). A session, not a page to land on from a search. The course's own page is the one to find |
| `/signup` | `noindex` | The only way in is a course's **Start learning** (#198) |
| `/check-inbox`, `/email-confirmed`, `/forgot-password`, `/reset-password` | `noindex` | Steps of an email link. Nobody should land on one from a search |
| `/profile`, `/settings/{course}` | `noindex` | Signed-in pages, like the dashboard |
| `/pricing`, `/community` | `noindex` until each has real content | One-line placeholders are thin pages. `/about` and `/blog` left this list on 2026-12-24, when they were written, and `/contact` on 2026-12-31 (#333) |
| "Page not found" and "We couldn't find that course" | `noindex` and, since Stage 2, a real 404 status with `X-Robots-Tag: noindex`. Neither has a canonical: the screen has no address of its own | Google's documented fix for soft 404s in a single-page app |
| `/api/*` | `X-Robots-Tag: noindex` response header | JSON should never be a search result |
| Staging | Already behind basic auth (401) | Nothing to do |

Two traps to avoid:

- **Never put `noindex` in `index.html`.** Google may not render a page whose source says `noindex`, so removing it with JavaScript "may not work as expected".
- **Never block `/api/` in `robots.txt`.** Googlebot renders the course pages by running our JavaScript, which calls `/api/catalog`. Block that and every course page renders as an error. `robots.txt` controls crawling, not indexing, on both Google and Bing.

### `robots.txt`

```text
User-agent: *
Allow: /

Sitemap: https://{host}/sitemap.xml
```

Everything is allowed, including the AI search crawlers (OAI-SearchBot, PerplexityBot, Claude-SearchBot) and the training-only crawlers (GPTBot, ClaudeBot). The owner decided the last part on 2026-12-23 ([aeo.md](./aeo.md#training-crawlers-allow-them)).

### `sitemap.xml`

Lists only pages that should be indexed: every entry in the metadata table marked indexable (`/`, `/courses`, `/signin`, `/privacy`, `/terms`, `/code-of-conduct`, `/about`, `/contact`, `/blog`, the two `/alternatives/*` pages and the three guides) and each published course. Absolute URLs. No `priority` or `changefreq`: Google ignores both.

As built, no URL has a `lastmod`. The rule is "only where it is accurate", and the gate has no accurate date to give: the public catalog doesn't send a course's last import, and a fixed page's last change is not recorded anywhere it can read. A wrong date is worse than none, since Google stops trusting the field. Adding one means adding the import date to the catalog contract, which is a change to make when a course is edited often enough to matter.

The gate builds the file on each request from the table and `GET /api/catalog`, and tells crawlers to keep it an hour. If the catalog can't be read it answers 503, never a sitemap with the courses missing.

Google says a small, well-linked site may not need a sitemap, but that one helps when "your site is new and has few external links". That is LingoBlack.

### Structured data (JSON-LD)

| Type | Where | Why | Status |
| --- | --- | --- | --- |
| `WebSite` (`name`, `url`) | `/` only | Tells Google the site's name is "LingoBlack", not the hostname | Built |
| `Organization` (`name`, `url`, `logo`) | `/` only | Logo in results. The logo must be at least 112 by 112 pixels. It is `apple-touch-icon.png`, 180 by 180 | Built |
| `BreadcrumbList` | Course pages (Courses, then the course) | A readable path in the result | Built. Valid in the Rich Results Test, 2026-12-22 |
| `Quiz` with flashcard `Question`s (Google's "Education Q&A") | Course pages, for the public "First words" sample | Google lists it for flashcard pages that need no login. English pages qualify | Built. Valid in the Rich Results Test on 2026-12-22, with one optional field missing, `educationalAlignment`, which is for school curricula. Each sample word is a `Question` with the word as its text and its first accepted answer |
| `Course` list | Nowhere | Needs three or more courses that are instructor-led with a roster. LingoBlack is self-study | Not eligible |
| `FAQPage` | Nowhere | Google stopped showing FAQ results on 2026-05-07. Memrise and Brainscape still ship the markup | Skip |

---

## Content updates

### The landing page

> **Update 2026-12-22 (#212, Stage 1):** the hero's subhead now names keywords 1 and 2: "Mnemonic stories make new words stick. Spaced repetition brings each word back before you would forget it." The rest of the table below stays history.
>
> **Update 2026-12-11 (#292):** the homepage redesign replaced most of what this table rewrites. The H1 is kept. The subhead is now "Short stories make new words stick. Each word comes back right before you would forget it." It doesn't name keywords 1 and 2, so Stage 1 should fold "mnemonics" and "spaced repetition" back in, in the subhead or the How it works lede. "The Mnemonic Magic" and the three feature cards are gone. In their place: a stats strip, How it works, four ways to practice, a memory story, Learn and Review, a band on studying anywhere, six questions and a closing band. None of the untrue claims below are left. The section headings are listed in #212. `FAQPage` stays skipped, as the Structured data table says.

| Now | Proposed | Why |
| --- | --- | --- |
| `<title>LingoBlack</title>` | The home title above | The title is the strongest on-page signal, and today it has no keywords |
| H1 "Stop Brute-Forcing Your Vocabulary." | Keep it | It is the brand's voice. Google reads the H1 as one source for the title link, so the subhead below carries the keywords |
| Subhead "Spaced repetition meets crowdsourced visual memory hooks..." | "Learn vocabulary with mnemonics and spaced repetition. Every new word comes with a memory hook, so it sticks the first time you meet it." | Puts keywords 1 and 2 in the first paragraph. Bing asks for key information early. Drops "crowdsourced", which is not true yet |
| Section "The Mnemonic Magic": "The community votes on the memory hooks that actually work" | "A mnemonic ties a new word to a picture or a story you already know. Here is one from the Spanish course." | Community voting isn't built. Defines "mnemonic" in plain words for the method seeker |
| Feature "Dynamic SRS: Our proprietary algorithm schedules your reviews..." | "Spaced repetition with FSRS: LingoBlack schedules each review with FSRS, the open algorithm that Anki also ships, right before you'd forget." | It isn't proprietary: LingoBlack runs FSRS through `ts-fsrs`. "FSRS" is also a term this audience searches (keyword 14) |
| Feature "Crowdsourced Hooks: Access thousands of community-generated images and stories" | "A memory hook on every word: each word in a LingoBlack course comes with a mnemonic. Community mnemonics are on the way." | The beta has two courses with mnemonics written for LingoBlack. No thousands, no community yet |
| Feature "Verified Accuracy: Content is vetted by native speakers and top contributors" | Replace with what is true: "See before you sign up: browse every course and its first words with no account." | No vetting process exists. The public catalog is a real difference from Anki and Memrise |

Half of these are SEO and half are honesty, and they are the same job. Google's guidance is to write for people first, and Bing lists "quality and credibility" second among its ranking factors. A page that promises thousands of community mnemonics and delivers two courses loses the visitor the keyword brought in.

### Course pages

- Add one sentence under the H1 that uses the course's keywords. Built as "128 first French words for beginners, with mnemonic stories." It says "with", not "each with": 140 of the 258 words have a story today.
- The "First words" sample is the most valuable content LingoBlack has: real words with real mnemonic stories that exist nowhere else. Show the mnemonic story for each sample word, not only the word and its meaning. That is what "french visual mnemonics" is looking for. Built: `GET /api/catalog/:courseId` sends each sample word's most upvoted story as text, and the page shows it under the word.
- Link each course to the matching guide (below), and each guide back to its course. Built on 2026-12-24: a course in Spanish or French links its language's guide under "First words".

### New pages

| Page | What it says | Rule |
| --- | --- | --- |
| `/alternatives/memrise` | What old Memrise's mems were, what LingoBlack has today (a mnemonic on every word, two starter courses, FSRS), and what it doesn't have yet (community mems, user-made courses, a mobile app) | Every claim about Memrise links to a source. No Memrise logo, and no hint of affiliation |
| `/alternatives/anki` | Same scheduler family (FSRS), without building decks or tuning settings. Says plainly who should stay on Anki: anyone who needs offline study, add-ons, or their own decks today | Honest in both directions. That is what earns a Reddit link |
| `/blog/how-to-remember-spanish-words` | The keyword method with five worked examples from the Spanish Starter course, then spaced repetition, then a link to the course | Written by hand, 800 to 1,200 words. Google says length alone "doesn't matter" |
| `/blog/how-to-remember-french-words` | The same shape with French examples | Different examples and different advice. Not a find-and-replace of the Spanish one |
| `/blog/fsrs-explained` | What FSRS is, in plain language, and how LingoBlack uses it | Lowest priority of the three |

As built (2026-12-24, #212):

- **One frame.** All six pages are `ArticlePage` (`apps/web/src/routes/_marketing/-components/ArticlePage.tsx`): the answer first, contents, question headings, and a Sources section. Their text is in each route's `messages`, like the legal pages. `e2e/articles.spec.ts` holds them to the same checks as the legal pages, and checks that every source is a link.
- **Numbers are counted, not typed.** Word and story counts come from the course files at build time (`COURSE_STATS`), as on the home page. The guides' worked examples are typed, and `guide-examples.test.ts` fails when one stops matching its course file.
- **Memrise brought Mems back.** Memrise's blog says Mems returned to its web app in May 2026, with pictures an AI can make, and that community courses stay on their own site ([Changes to the Memrise app](https://www.memrise.com/blog/changes-to-the-memrise-app)). So `/alternatives/memrise` says so, and tells a reader who misses mems to look at Memrise first. LingoBlack's own case on that page is the written story in a ready course, not "Memrise has no mems". [product.md](./product.md) says the same.
- **What the pages don't claim.** A visitor's first words (#386) are off in production, so the pages say "read the first words", not "study" them. They don't say a story is on every word.
- **`/blog` lists the guides and the two comparisons,** so each new page has a link to it from a page in the header. It is in the index too.
- **Written by an AI agent, then to be read by the owner.** The table above asks for guides "written by hand". The owner reviews the wording before or after merge.

### Placeholders

`/pricing` and `/community` stay out of the index until they are written. `/about` was the first written (2026-12-24): who builds LingoBlack and why is exactly what a searcher checks before trusting a new app. `/contact` was the second (2026-12-31, #333): one address, who reads it, and where a bug, a security problem, a data request and a copyright notice each go. It is the sitemap's 16th page, so the counts of 15 on this page are from before it. Its "At a glance" facts table is [aeo.md](./aeo.md)'s (#214).

### Later: a public page per word

Every card already has a term, a meaning, a pronunciation, an example sentence and a mnemonic story, 258 of them today, licensed CC BY 4.0. A public page per word ("How to remember *bonjour*") would be content no competitor has. It waits on Phase 3 (these pages must arrive as real HTML, #178) and on a quality bar: only words with a full story and example get a page, because both Google and Bing treat mass-produced thin pages as abuse.

---

## Search engines

"Don't restrict yourself to one search engine." Here is how each forms its results, and what that means for LingoBlack.

| Engine | US share (StatCounter, October 2026) | Where results come from | What LingoBlack does |
| --- | --- | --- | --- |
| Google | 85.45% | Its own index. Renders JavaScript | Search Console, sitemap, everything in this plan |
| Bing | 9.78% | Its own index. Ranks by relevance, quality and credibility, user engagement, freshness, location and language, and page load time, "in general order of importance" | Bing Webmaster Tools, IndexNow, metadata in the first response |
| Yahoo | 2.54% | Bing's results | Covered by Bing |
| DuckDuckGo | 1.74% | "Largely" Bing, plus its own crawler. No webmaster tools of its own | Covered by Bing |
| Ecosia | 0.11% | Bing for all users, Google in some regions | Covered by Bing and Google |
| Brave Search | Not listed | Its own independent index, partly built from pages its opted-in users visit | Submit the URL once. Real visitors using Brave do the rest |
| Kagi | Not listed | Its own small indexes plus paid calls to the major engines | Nothing specific |
| Yandex, Baidu, Naver | 0.32%, not listed, not listed | Their own indexes, for Russian, Chinese and Korean speakers | Not targeted. LingoBlack's learners search in English, including the ones learning Korean |

Worldwide, Google is at 91.05% and Bing at 4.8%. In Mexico, Bing is at 10.66%, which matters for the Latin American Spanish version in [i18n.md](./i18n.md).

**The Bing family is about 14% of US search** (Bing, Yahoo and DuckDuckGo together), and one free tool reaches all of it. It is also likely the easier place to rank: fewer sites bother to submit to it. This audience leans technical, so DuckDuckGo and Brave are probably above their national share among LingoBlack's visitors. PostHog's referrer data will say for sure.

### AI answer engines

| Product | Finds pages through | What it needs |
| --- | --- | --- |
| Google AI Overviews and AI Mode | Google's own index | "No additional requirements". Being indexed is enough |
| Microsoft Copilot | Bing | Being indexed in Bing |
| ChatGPT search | Its own crawler, OAI-SearchBot, and partner search providers | Not blocking OAI-SearchBot in `robots.txt` |
| Perplexity | Its own crawler, PerplexityBot | Not blocking it |
| Claude | Brave Search, per Anthropic's subprocessor list | Being in Brave's index |

None of this needs a special file. Google says it doesn't use `llms.txt`, and a 2026 Ahrefs study of 137,210 domains found about 97% of `llms.txt` files were never requested. LingoBlack won't ship one.

What these engines do need is the same thing Bing needs: **the content in the HTML, without running JavaScript.** That is Phase 3, decided in #178.

Being named, cited and described correctly in those answers has its own plan: [aeo.md](./aeo.md) (#214).

### Off the site

- **Reddit.** The audience's own search engine. Reddit reported over 75 million people a week using its search (Q3 2025), and its threads fill Google's "Discussions and forums" block. The plan is to take part as a learner, answer questions about mnemonics and spaced repetition, and say plainly that I build LingoBlack when it comes up. Each subreddit's self-promotion rule gets read in its sidebar first. r/languagelearning, the largest, is reported to allow a creator's own content less than once a month.
- **Listings.** AlternativeTo is the first DuckDuckGo result for "memrise alternative". Getting LingoBlack listed there as an alternative to Memrise and Anki puts it on a page that already ranks. How it accepts an app, and the rule that may stop LingoBlack while it is invite-only, are under [How AlternativeTo accepts a new app](#how-alternativeto-accepts-a-new-app).
- **Both are tracked in #213,** the marketing issue, since 2026-12-31. They were the last line of #212's Stage 4.
- **Both point at `lingoblack.com`.** The old `memli.thereisphil.workers.dev` redirected there until it was deleted on 2026-12-10 (#215, #223), so no link should name it.

#### How AlternativeTo accepts a new app

Read on 2026-12-24 in AlternativeTo's own [terms](https://alternativeto.net/terms/) (last updated 7 October 2026) and [FAQ](https://alternativeto.net/faq/) (no date). Nothing was submitted and nothing was bought.

| Question | Answer | Where it says so |
| --- | --- | --- |
| Does it cost anything? | No. The site is free to use, and suggesting an app is free | Terms |
| How is an app suggested? | Signed in, with a verified email address, through "Suggest new application" in the menu | FAQ |
| Who approves it? | AlternativeTo's admins, at their discretion | FAQ |
| How long does it take? | Suggested apps wait in a review backlog that is usually months long. The FAQ gives no date, and says the normal queue holds several thousand apps | Terms, FAQ |
| Is there a faster way? | Yes. A one-time fee moves a submission to the front, where it is usually reviewed in one to two business days. It buys a faster review, not approval: the criteria are the same. Verified members and long-time contributors are moved ahead without paying | Terms, FAQ |
| What does the fast track cost? | **Not stated.** Both pages say the price is shown at checkout. The fee can be refunded until the review is done, and not after | Terms, FAQ |
| What must the app be? | Released software that supports English. An app that is only announced, or in closed or early access, is not accepted. Descriptions carry no links, email addresses or phone numbers | FAQ |

- **The closed-access rule is the one that matters.** LingoBlack's sign-up needs an invite code, so a submission made today may be declined. The course pages are open to everyone, and whether that is enough is the admins' call. The safe order is to submit when sign-up opens (#193). Submitting earlier costs nothing and risks a refusal.
- **The fast track is a Stage 2 note in [marketing.md](./marketing.md), not a plan.** Its price is read at checkout, and nothing is bought without the owner's approval.
- **The listing's description is the one in [aeo.md](./aeo.md#one-description-everywhere),** with no link in it, which is AlternativeTo's rule too.

---

## Implementation plan

Four stages. Stage 1 needs nothing new. Stages 2 to 4 each wait on something named in their heading.

### Stage 1: fix what's broken (web app only)

- **`apps/web/src/lib/seo.ts`.** One typed table: path, title, description, and whether the page is indexable. A helper turns an entry into the `head` object TanStack Router expects (title, description, canonical, Open Graph, `noindex`). The brand name and the site origin are constants here.
- **Every route gets a `head`** from that table. Course pages use the template, with the course's language and word count from the loader data they already have.
- **`noindex`** on the routes listed under "What stays out of the index", and in the not-found and course-not-found components.
- **Static files** in `apps/web/public`: `robots.txt`, `favicon.ico`, `icon.svg`, `apple-touch-icon.png`, `og/default.png`. Static assets are served before the single-page fallback, so these stop answering with the shell.
- **`index.html`**: the site-wide tags above, and the home title in place of the bare name as the default.
- **A test** that every public route has an entry, no two titles or descriptions match, and none is over its length.
- **Landing page copy** from Content updates.

After Stage 1, Google sees a correct title and description on every page once it renders. Everyone else sees a correct home title, a favicon and a link-preview image.

Built on 2026-12-22. Two things differ from the list above. The landing page copy had already been replaced by the redesign (#292), so only the hero's subhead changed. And unknown addresses got a route of their own (`routes/$.tsx`), because the root route's not-found screen can't set a `head`.

### Stage 2: metadata in the first response (gate Worker)

The gate Worker (`apps/gate/src/index.ts`) already sits in front of every request. Run it first for page requests too, and have it:

- **Write the page's own tags into the shell** with `HTMLRewriter` before it leaves: title, description, canonical, `og:title`, `og:description`, `og:url`, and the JSON-LD. It reads the same table the web app does, so the two can't disagree. For a course page it asks the API (the `API` binding it already has) for the title, description and word count.
- **Answer a real 404** for a path that matches no route, and for a course that doesn't exist. The body is still the app, so the visitor sees the same "Page not found" screen.
- **Serve `/sitemap.xml`**, built from the list of published courses.
- **Add `X-Robots-Tag: noindex`** to `/api/*` answers.

This is a small step on purpose. It doesn't render page content. If Phase 3 (#178) lands first and public pages arrive as static HTML, the same table feeds that build and this step is dropped.

Costs to check when building: a page request the Worker handles counts toward the Workers Free allowance (100,000 requests a day), where a plain static asset request does not. Each course page also costs one API call, which can be cached at the edge.

Built on 2026-12-22, in `apps/gate/src/pages.ts`. What it does, and where it differs from the list above:

- **The table decides.** `seoForPath` in `apps/web/src/lib/seo.ts` matches an address the way the router does (any case, with or without a last slash). The gate writes that entry's tags into `index.html` and marks each with `data-first-response`. The app removes the marked tags as it starts, because each route's `head` writes the same ones and keeps them right as the visitor moves between pages.
- **Status.** A page is 200. An address with no page is 404 with the "Page Not Found" tags. A course the API says doesn't exist is 404 with the "Course Not Found" tags. A course the API can't answer for is 503 with `Retry-After: 60`, so a search engine comes back instead of dropping the page. Each still sends the app, and each carries `X-Robots-Tag: noindex` and `Cache-Control: no-store`.
- **The course lookup** goes through the `API` binding as a visitor: it sends the caller's address for the rate limit, and no cookie or password. A found course is kept for 5 minutes and a missing one for 1, in the Worker's own Cache API. That is not Workers Cache, the product that sits in front of a Worker and that [architecture.md](./architecture.md) keeps off the gate. A course imported or removed shows in the tags within those minutes. The page itself always reads the API fresh.
- **A file of its own stays a file.** A search engine's ownership check is an HTML file in `apps/web/public`. The gate sends it as it is, at its exact address, and answers 404 for an HTML file that isn't there.
- **The allowance.** Nothing changed in where the Worker runs, so a page view costs what it did: one gate request for the page, plus the session check (2 for the home page, [security.md](./security.md)). A course page adds one call to the API through the binding when the course isn't in the cache. Cloudflare's pricing page says a request made through a service binding has no extra request fee. It doesn't say in so many words whether one counts toward the Free plan's daily 100,000, so the cache is there either way: at most one lookup per course every 5 minutes per data center. `/sitemap.xml` is one gate request and one binding call, and crawlers are told to keep it an hour.
- **Tested** in `apps/gate/src/pages.test.ts`, in the real Workers runtime with a stand-in API: each page's tags, the three statuses, the sitemap, the cache, the ownership file, and staging answering 401 for all of it without its password.

### Stage 3: content in the first response (Phase 3, decided in #178)

Not planned here. #178 decided (2026-12-11) that every public page becomes a static HTML file, built from the React app through TanStack Start ([architecture.md](./architecture.md), "What gets server-rendered"). When that is built:

- Bing, the AI crawlers and every link preview can read the page, not only its tags.
- The new pages (`/alternatives/*`, `/blog/*`) are built in `apps/web` like every other public page. They shipped client-rendered on 2026-12-24, so Google reads them today and Bing reads only their tags until Phase 3.
- When a second language arrives, each page's language links (`hreflang`, with an `x-default`) and the sitemap come from this plan's metadata table.
- The public word pages become possible.

### Stage 4: tell the search engines (needs the owner, and best after the domain)

- **Google Search Console. Done on 2026-12-23.** The URL-prefix property `https://lingoblack.com/` is verified by its ownership file in `apps/web/public` (`google6ea93807625fe9be.html`), which has to stay for as long as the property does. The sitemap is submitted, and Google read it the same day: Success, 8 pages. For the first minutes it said "Couldn't fetch", which was only the wait. The home page was indexed that day. Every page was checked with URL Inspection on 2026-12-31: 14 of the 15 in the sitemap are on Google, and 12 show the title this plan gives them ([Google's index](#googles-index-2026-12-31)).
- **Bing Webmaster Tools. Done on 2026-12-23.** The site is imported from Search Console. The sitemap did not come with it, because Google had none yet, so it was submitted by hand: Success, 8 pages. On 2026-12-31 it reads Success with 15 pages, last crawled on 2026-12-28. Search Performance shows no impressions and no clicks yet, and Site Explorer has no count of indexed pages. The keyword volumes were pulled the same day, and Bing has none for these phrases ([Bing's keyword volumes](#bings-keyword-volumes-2026-12-31)).
- **IndexNow. Built on 2026-12-31, and first runs with the next production deploy.** A key file at the site root, and one POST to `api.indexnow.org` after the production deploy. One request reaches every engine that takes part: IndexNow's FAQ lists Bing, Yandex, Seznam, Naver, Yep and Amazon. Google doesn't take part.
  - **The key** is `apps/web/public/indexnow-key.txt`. It is public on purpose: an engine reads it to check that the request came from the site. It sits at the root so it covers every page, and the request names it with `keyLocation`, so the file keeps a readable name.
  - **The job** is `tell-search-engines` in `production.yml`, after the deploy, with no secret. It runs `scripts/indexnow.ts`, which reads the key and the sitemap from the live site and sends the sitemap's pages.
  - **Only when a page changed.** IndexNow's FAQ says "Do not resubmit unchanged URLs", and may answer 422 for a page sent again with nothing new. So the script compares the commits before and after the push, and sends nothing unless a file a public page is made from changed: the web app, the tags the gate writes, or the shared packages. A deploy of the API alone, or the weekly dependency update, sends nothing.
  - **Every page or none.** The pages are one client-rendered app, so a change to shared code changes them all. Sending each page by its own changes waits on Phase 3, when a page is a file that can be compared.
  - **A course import is not a deploy.** After one, `bun run indexnow /courses/spanish-starter /courses` sends those pages by hand ([maintenance-plan.md](./maintenance-plan.md)). `bun run indexnow` alone sends every page in the sitemap.
  - **Rejected:** sending the whole sitemap on every deploy (it resends unchanged pages), and Cloudflare's Crawler Hints, a zone setting that sends IndexNow by itself. Cloudflare describes it as working from what its cache sees, and these pages are written by the Worker and never cached, so the plan doesn't lean on it. It was not tried.
  - **A failure never fails the deploy.** The job is marked and the run stays green. 200 means received, and 202 means received with the key still to be checked.
- **Brave. Done on 2026-12-31.** The home page was submitted through [Brave's URL form](https://search.brave.com/submit-url), which answered "Success" and says a change can take up to 3 days to show. Brave finds the other pages from there, and from its own users' visits.
- **The domain. Done.** `lingoblack.com` has been the address since 2026-11-29 (#215). The origin constant in `apps/web/src/lib/seo.ts` names it, and the sitemap both engines read is the one it serves. Search Console's Change of Address tool was not needed: it moves a verified property, and the `workers.dev` address was never one. The old address answered 301 from the move until its Workers were deleted on 2026-12-10 (#223), which is shorter than the year Google suggests for a site it already knows.

---

## Measuring results

| Question | Measured by | Where |
| --- | --- | --- |
| Are the pages indexed? | Indexed pages against pages in the sitemap | Search Console (Pages), Bing Webmaster Tools, and a `site:` search |
| Do we show up for the 14 keywords? | Impressions and average position per query | Search Console (Performance), Bing (Search Performance) |
| Do people click? | Clicks and click-through rate per page | The same reports. A page with impressions and few clicks needs a better title or description |
| Do Google's AI answers send people? | Clicks, impressions and average CTR in AI Overviews, AI Mode and the AI features in Discover. Clicks and CTR were added on 2026-12-01 ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights)) | Search Console (Generative AI performance report). Query groups and impression share are in its Insights report ([aeo.md](./aeo.md#free-first-party-reports)) |
| Which engine sends learners who study? | Visits by referrer (google, bing, duckduckgo, search.brave, chatgpt.com, perplexity.ai), through to `session_started` | PostHog (#211), "LingoBlack marketing" dashboard. Its "Visitors by channel" tile counts daily visitors by referring domain, so each engine is its own line there. Checked on 2026-12-31: the first visit from a search engine was one from `www.google.com` on 2026-12-28, and none yet from Bing, DuckDuckGo, Brave or an AI answer engine |
| Where do we rank elsewhere? | A monthly check of the 14 keywords on DuckDuckGo and Brave, in a private window | [The monthly keyword check](#the-monthly-keyword-check) |
| Is the page fast enough? | LCP within 2.5 s, INP under 200 ms, CLS under 0.1 | PageSpeed Insights. Lab numbers only, until there is enough traffic for field data. [The baseline](#the-speed-baseline-2026-12-31) |
| Do link previews work? | Paste a course link in Discord, Slack and iMessage | By hand, after Stages 1 and 2. Done: [Link previews](#link-previews-2026-12-31) |
| Is the structured data valid? | Google's Rich Results Test on `/` and one course page | By hand, after Stage 2 |

Search Console marks its newest data as preliminary, and its 24-hour view runs a few hours behind. Bing's data shows after about 48 hours.

Impression share needs more than 100 impressions in a query group ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights), 2026-12-01), and the query groups are still rolling out, so a blank one isn't a fault.

### The brand search, 2026-12-31

The word `lingoblack` on three engines, in the owner's own Chrome window, signed in to Google, which said its results were personalised. A private window may show Google differently.

| Engine | Where `lingoblack.com` is | First result | What else is on page one |
| --- | --- | --- | --- |
| Google | 1, and also 2, 3 and 6: the home page, `/signin`, `/about` and `/courses` | `lingoblack.com` | An AI Overview that describes LingoBlack correctly and cites the site. Blacklingual, a lens filter, a leather shoe, and the musician Lingo Black on Amazon Music |
| Bing | Not on page one | The GitHub repository. The rename issue (#215) is fourth | The musician's Instagram and Facebook pages, an X account named @LingoBlack, a YouTube track, Lingokids, Black Belt Lingo |
| DuckDuckGo | Not on page one | The GitHub repository. The rename issue is fifth, under the repository's old address | The same accounts as Bing, and Lingocubes |

- **No engine rewrote the word.** In November Google answered it with "Did you mean". It doesn't now.
- **No other software or company is called LingoBlack.** The name is shared with a South African musician, Lingo Black, whose pages have a few hundred to about 1,200 followers, with an unrelated X account from 2011, and with products that use "Lingo Black" as a color or model name. Bing's related searches were all about slang, so it reads the word as two.
- **Google shows the domain as the site name,** `lingoblack.com`, not "LingoBlack". The `WebSite` markup on the home page names it, and Google says a site name can take time to show.
- **Bing and DuckDuckGo know the project through GitHub, not the site.** That is the gap Stage 4 is there to close, and the 30 day target below is the check.

### The monthly keyword check

Each of the 14 keywords on DuckDuckGo (all regions) and on Brave Search (United States), safe search on moderate, the first page only: 10 results on DuckDuckGo, about 20 on Brave. Ads, AI answers and the video and discussion blocks don't count. A cell reads DuckDuckGo's position, then Brave's, and "none" is not on the first page. Each month adds a column.

| # | Keyword | 2026-12-31 |
| --- | --- | --- |
| 1 | learn vocabulary with mnemonics | none / none |
| 2 | spaced repetition vocabulary app | none / none |
| 3 | spanish mnemonics app | none / none |
| 4 | first spanish words to learn | none / none |
| 5 | beginner spanish vocabulary | none / none |
| 6 | french visual mnemonics | none / none |
| 7 | first french words to learn | none / none |
| 8 | beginner french vocabulary | none / none |
| 9 | app like old memrise | none / none |
| 10 | memrise community courses alternative | none / none |
| 11 | anki alternative for language learning | none / none |
| 12 | how to remember spanish words | none / none |
| 13 | how to remember french words | none / none |
| 14 | fsrs algorithm | none / none |

The first check is the baseline: 8 days after the sitemaps were read, the site is on neither engine's first page for any keyword. It was run in the owner's normal browser window, not a private one. Who holds the first three places today:

| # | DuckDuckGo | Brave |
| --- | --- | --- |
| 1 | studycardsai.com, wikihow.com, wordbyword.io | mnemonicdictionary.com, memrise.com, masterofmemory.com |
| 2 | ling-app.com, tomaruai.app, weavewords.org | play.google.com, mochi.cards, vocarium.app |
| 3 | keymagine.app, apps.apple.com, keymagine.app | spanish-vocab-b1.netlify.app, apps.apple.com, play.google.com |
| 4 | tellmeinspanish.com, lingopie.com, spanish.academy | spanish.academy, sarahsspanishschool.com, berlitz.com |
| 5 | tellmeinspanish.com, spanish.academy, spanishdict.com | spanish.academy, duocards.com, tellmeinspanish.com |
| 6 | keymagine.app, comprenders.com, artofmemory.com | keymagine.app, reddit.com, forum.artofmemory.com |
| 7 | frenchlearner.com, lingwell.ca, lingopie.com | ecolefrench.org, learnfrenchwithclemence.com, institutdefrancais.com |
| 8 | frenchlearner.com, lingopie.com, youfrench.com | lawlessfrench.com, frenchlearner.com, lingopie.com |
| 9 | g2.com, fluentu.com, alternativeto.net | reddit.com, reddit.com, alternativeto.net |
| 10 | g2.com, fluentu.com, deckbase.co | reddit.com, learnthewords.app, reddit.com |
| 11 | atlasruna.com, taalhammer.com, lingokeep.com | lingosive.com, lingounify.com, bubblegum.la |
| 12 | fluentu.com, springlanguages.com, breakthroughspanish.com | spanishobsessed.com, reddit.com, springlanguages.com |
| 13 | commeunefrancaise.com, private-frenchlessons-paris.com, talkinfrench.com | reddit.com, private-frenchlessons-paris.com, learnfrenchwithalexa.com |
| 14 | github.com, github.com, expertium.github.io | help.remnote.com, github.com, github.com |

- **Reddit owns Brave's first page for the two Memrise keywords:** 14 of 20 results for keyword 9 and 16 of 20 for keyword 10. That is where those learners are, which is the case for taking part there (Off the site).
- **AlternativeTo is third on both engines for "app like old memrise",** the listing planned under Off the site.
- **One app, keymagine.app, is first for both mnemonic app keywords** (3 and 6) on DuckDuckGo. It was not in the November research.
- **Brave put an AI answer above the results** for 13 of the 14 keywords.

### Google's index, 2026-12-31

Search Console, URL Inspection of the 15 pages in the sitemap. The sitemap reads Success with 15 pages, last read on 2026-12-26.

| Pages | What Google has |
| --- | --- |
| `/`, `/courses`, `/privacy`, `/code-of-conduct`, `/about`, `/alternatives/memrise`, `/alternatives/anki`, `/blog`, the three guides, `/courses/french-starter` | Indexed, crawled between 2026-12-26 and 2026-12-30, with the title from the metadata table and the page's own address as the canonical |
| `/signin`, `/terms` | Indexed from crawls on 2026-12-01 and 2026-12-14, before Stage 1 shipped, so the title is still the bare "LingoBlack" and no canonical is declared. A live test of each shows the right title today. They fix themselves at the next crawl |
| `/courses/spanish-starter` | Not indexed: "Discovered - currently not indexed", never crawled. A live test finds nothing wrong: the right title, the canonical, and both kinds of structured data |

- **Structured data.** On `/courses/french-starter` Google found the breadcrumbs (valid) and the Education Q&A item (valid, with one optional field missing, `educationalAlignment`). No other page lists any. That is as planned: only the home page and the course pages carry JSON-LD, and the home page's `WebSite` and `Organization` are not kinds this report shows.
- **The private pages stay out.** Google found a `/signup` address with a `redirect` in it and left it out for its `noindex`. It also knows `/courses?welcome=true`, as a page that links to a course. The canonical on `/courses` is what keeps that one from being indexed as its own page.
- **Two `<title>` elements after JavaScript runs.** The one in `index.html`, which the gate fills in, stays when the route's own arrives. In Google's rendering both hold the same text, so the title it reads is right, and on production the tab's title still follows the visitor from page to page. A page should have one, so this is a small fix to make, not a fault a learner sees.
- **Indexing requested.** The owner asked Google to crawl the three pages above on 2026-12-31, and each showed "Indexing requested". Google gives no date for it. The next look is on 2027-01-04 (#435).

### Bing's keyword volumes, 2026-12-31

Bing Webmaster Tools, Keyword Research, set to the United States, all languages and devices, over three months (29 September to 27 December 2026). The figure is impressions on Bing.

**All 14 keywords came back with no data.** Bing said it "doesn't have enough data" for each, and listed no related keywords. The tool itself was working: shorter phrases around them have figures.

| Phrase | Impressions, all countries | In the United States |
| --- | --- | --- |
| anki | 353.9K | 55.8K |
| memrise | 39K | 4K |
| learn spanish | 7K | 3.5K |
| spaced repetition | 3.4K | 948 |
| fsrs | 1.6K | 353 |
| spanish vocabulary | 1.1K | 620 |
| french vocabulary | 991 | 201 |
| anki alternative, memrise alternative | No data | No data |

- **The 14 are long phrases, each too rare on Bing to count.** That is the trade the plan made: a phrase a new site can rank for, not one with a big number. Search Console and Bing's Search Performance will say which of them real people type, once there are impressions.
- **"fsrs" alone is mostly something else on Bing:** its top results are a US government reporting system with the same initials. Keyword 14 keeps the word "algorithm" for that reason.
- **The two brand names are where the volume is,** 39K for Memrise and 354K for Anki. The comparison pages are the way to that audience, even though Bing has no figure for "memrise alternative" or "anki alternative" themselves.

### Link previews, 2026-12-31

`https://lingoblack.com/courses/french-starter`, pasted by the owner into a Discord direct message, a Slack message to himself, and iMessage on an iPhone.

| App | Title | Description | Image | Also shown |
| --- | --- | --- | --- | --- |
| Discord | "French Starter: French Vocab with Mnemonics · LingoBlack", as the link | The whole description | The default picture, large, under the text | "LingoBlack" as the site name, above the title |
| Slack | The same title, in bold | The whole description | The default picture, as a small square at the right, cropped to its middle | "LingoBlack" with the site's icon, under the text |
| iMessage | The same title | None | The default picture, large, above the title | `lingoblack.com` under the title |

- **All three read the gate's tags.** The title and the description are the course's own, from the first response, and the picture is `og/default.png`. None of these apps runs JavaScript for a preview, so this is Stage 2 at work.
- **Discord and Slack show the description. iMessage doesn't,** and neither did X or LinkedIn ([marketing.md](./marketing.md#link-previews-checked-2026-12-24)). A link has to make sense from its title and picture alone.
- **Slack crops the picture to a square,** which cuts the wordmark to "LingoBla" and loses most of the line under it. The mark is still clear. A picture with the mark and the name inside its middle square would survive the crop, if the picture is ever redrawn.
- **Every course shows the same picture,** the default one. No course has its own.

### The speed baseline, 2026-12-31

PageSpeed Insights (Lighthouse 13.9.0), lab numbers. There is no field data yet for either page, so INP, which is only measured on real visits, has no value.

| Page | Device | Performance | LCP | CLS | Total Blocking Time | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | Mobile | 100 | 0.9 s | 0 | 10 ms | 100 | 96 | 100 |
| `/` | Desktop | 100 | 0.4 s | 0 | 0 ms | 100 | 96 | 100 |
| `/courses/french-starter` | Mobile | 100 | 0.9 s | 0 | 20 ms | 100 | 96 | 100 |
| `/courses/french-starter` | Desktop | 100 | 0.2 s | 0 | 0 ms | 100 | 96 | 100 |

Both pages are well inside the limits in the table above (LCP within 2.5 s, CLS under 0.1). Which audit costs Best Practices its 4 points was not looked at. The reports: [home](https://pagespeed.web.dev/analysis/https-lingoblack-com/owtewv87ynor30q0xsw58q), [French Starter](https://pagespeed.web.dev/analysis/https-lingoblack-com-courses-french-starter/iss209swnowezvm4z99m9u).

### Targets

Honest ones for a new site with no links. Google says a change takes from "a few hours" to "several months" to show.

| When | Target |
| --- | --- |
| Stage 1 shipped | URL Inspection shows the right title and description on every public page. On 2026-12-31: 12 of 15 in Google's index, and all 15 in a live test |
| Stage 2 shipped | `curl` shows a different title on every public page, and a 404 for a path that doesn't exist |
| 30 days after Stage 4 | Every sitemap URL indexed on Google and on Bing. A search for "lingoblack" shows the site on the first page of both |
| 90 days after Stage 4 | Impressions for at least 5 of the 14 keywords. The first click from a search that isn't the brand name |

### Review

Monthly, with the analytics review. Compare the keyword list against the real queries in Search Console and in Bing's Search Performance, and add a column to [the monthly keyword check](#the-monthly-keyword-check). Bing's Keyword Research has no volumes for these phrases, so it is worth a look again only when a keyword changes. A keyword with no impressions after 90 days is replaced. A query that shows up and isn't on the list gets a page or a paragraph.

---

## Limits and dependencies

- **Phase 3 (rendering, decided in #178).** Until public pages arrive as HTML, only Google reads LingoBlack's content. Stage 2 gets the metadata out, not the page.
- **The domain.** `lingoblack.com` is the address to promote. The move in #215 has been live since 2026-11-29.
- **The brand.** Decided on 2026-11-28: LingoBlack (#215). Before the rename, Google answered "lingoblack" with "Did you mean" and listed unrelated products ([the name research](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/research.md)). On 2026-12-31 the site is first on Google for its name, and not yet on the first page of Bing or DuckDuckGo, where the GitHub repository is first ([the brand search](#the-brand-search-2026-12-31)). The rename shipped on 2026-11-29, before Stage 4's off-site work.
- **Invite-only sign-up (#191).** Search visitors can browse but not join. During the beta, the goal of SEO is to be indexed and to learn which keywords work, not sign-ups. #193 (study a course's first words before signing up) would give a search visitor something to do.
- **No volumes.** The keyword list is built on autocomplete, not numbers, and Bing has no figure for any of the 14 ([Bing's keyword volumes](#bings-keyword-volumes-2026-12-31)). Impressions in Search Console and Bing are the only numbers there will be, so the monthly review may change the list.
- **Third-party facts.** That AI crawlers don't run JavaScript comes from one 2024 study, not from the crawlers' own docs. The subreddit rules come from aggregator sites, because Reddit blocked the fetch.

---

## Open questions

| Question | How it gets answered |
| --- | --- |
| Does Search Console verify a `workers.dev` URL-prefix property? | No longer needed. `lingoblack.com` was verified on 2026-12-23 |
| Is "LingoBlack" free of a bigger brand in search results? | Answered 2026-12-31: yes. No other software or company uses the name. It is shared with a musician with a small following and with a few products named "Lingo Black" ([the brand search](#the-brand-search-2026-12-31)) |
| Block the training-only AI crawlers (GPTBot, ClaudeBot) in `robots.txt`? | Answered 2026-12-23: no, they are allowed. The course content is CC BY 4.0, which already allows reuse with credit ([aeo.md](./aeo.md#training-crawlers-allow-them)) |
| Does the "Education Q&A" flashcard markup produce a result for a course page? | Waiting on Google. The markup is valid in the Rich Results Test (2026-12-22), and Search Console lists it as a valid item on `/courses/french-starter` (2026-12-31). Whether Google shows it in results needs impressions, which the monthly review will see |
| Should `/courses?language=fr` become a real page ("French vocabulary courses")? | When a language has three or more courses. Until then it canonicals to `/courses` |
| How does AlternativeTo accept a new app? | Answered 2026-12-24: free to suggest, approved at the admins' discretion, with a queue that is usually months long and a paid fast track whose price is shown only at checkout. An app in closed or early access is not accepted. See [How AlternativeTo accepts a new app](#how-alternativeto-accepts-a-new-app) |
| Does Cloudflare's Crawler Hints (automatic IndexNow) work for LingoBlack? | No longer needed (2026-12-31). The production deploy sends IndexNow itself (Stage 4), so nothing depends on the zone setting. It was not tried |

---

## Sources

Read on 2026-11-27.

- Google Search Central: [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [title links](https://developers.google.com/search/docs/appearance/title-link), [snippets](https://developers.google.com/search/docs/appearance/snippet), [meta tags Google supports](https://developers.google.com/search/docs/crawling-indexing/special-tags), [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview), [robots.txt](https://developers.google.com/search/docs/crawling-indexing/robots/intro), [canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes), [structured data gallery](https://developers.google.com/search/docs/appearance/structured-data/search-gallery), [Course list](https://developers.google.com/search/docs/appearance/structured-data/course), [Education Q&A](https://developers.google.com/search/docs/appearance/structured-data/education-qa), [site names](https://developers.google.com/search/docs/appearance/site-names), [favicons](https://developers.google.com/search/docs/appearance/favicon-in-search), [helpful content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content), [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals), [AI features](https://developers.google.com/search/docs/appearance/ai-features), [documentation updates](https://developers.google.com/search/updates)
- Google Search Console help: [verification](https://support.google.com/webmasters/answer/9008080), [Performance report](https://support.google.com/webmasters/answer/7576553), [Change of Address](https://support.google.com/webmasters/answer/9370220). Read on 2026-12-23: [clicks and CTR for generative AI features](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights) (2026-12-01)
- Bing: [Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a), [how Bing delivers search results](https://support.microsoft.com/en-us/topic/how-bing-delivers-search-results-d18fc815-ac37-4723-bc67-9229ce3eb6a3), [add and verify a site](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b), [IndexNow](https://www.indexnow.org/documentation)
- Other engines: [StatCounter](https://gs.statcounter.com/search-engine-market-share/all/united-states-of-america), [DuckDuckGo sources](https://duckduckgo.com/duckduckgo-help-pages/results/sources), [Brave Search index](https://search.brave.com/help/index), [Ecosia providers](https://support.ecosia.org/article/579-search-results-providers), [Kagi sources](https://help.kagi.com/kagi/search-details/search-sources.html)
- AI crawlers: [OpenAI bots](https://developers.openai.com/api/docs/bots), [Perplexity bots](https://docs.perplexity.ai/guides/bots), [Anthropic subprocessors](https://trust.anthropic.com/subprocessors), [Vercel and MERJ crawler study](https://vercel.com/blog/the-rise-of-the-ai-crawler), [Ahrefs llms.txt study](https://ahrefs.com/blog/llmstxt-study/)
- Link previews: [Open Graph protocol](https://ogp.me/), [Meta image sizes](https://developers.facebook.com/docs/sharing/webmasters/images/), [Discord](https://docs.discord.com/developers/link-previews/overview), [Apple TN3156](https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages), [WhatsApp](https://developers.facebook.com/docs/whatsapp/link-previews/)
- Keyword tools: [Ahrefs pricing](https://ahrefs.com/pricing), [Semrush pricing](https://www.semrush.com/pricing/), [Keyword Planner](https://support.google.com/google-ads/answer/7337243), [Google Trends](https://support.google.com/trends/answer/4365533), [search intent (Ahrefs)](https://ahrefs.com/blog/search-intent/)
- Reddit: [Q3 2025 shareholder letter](https://s203.q4cdn.com/380862485/files/doc_financials/2025/q3/Q3-25-Shareholder-Letter.pdf), [Ahrefs on "Discussions and forums"](https://ahrefs.com/blog/discussions-and-forums-serps/)
- Read on 2026-12-31: IndexNow's [FAQ](https://www.indexnow.org/faq), for the key file, the answers and "Do not resubmit unchanged URLs"
- Measured by hand on 2026-12-31: the brand search, the 14 keywords on DuckDuckGo and Brave, PageSpeed Insights, Search Console's URL Inspection and Bing's Keyword Research, all in the owner's browser
- Read on 2026-12-24: AlternativeTo's [terms of service](https://alternativeto.net/terms/) (2026-10-07) and [FAQ](https://alternativeto.net/faq/)
- Measured by hand on 2026-11-27: production responses with `curl`. Autocomplete from `suggestqueries.google.com`, `api.bing.com/osjson.aspx` and `duckduckgo.com/ac`. Titles and descriptions of anki, memrise, duolingo, wanikani, clozemaster, lingvist, mochi, brainscape, linkword and drops
