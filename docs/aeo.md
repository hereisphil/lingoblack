# AEO (Answer Engine Optimization)

**Related:** [seo.md](./seo.md) · [marketing.md](./marketing.md) · [analytics.md](./analytics.md) · [architecture.md](./architecture.md) · [roadmap.md](./roadmap.md) · issue #214 · issue #212 · issue #213 · issue #211 · issue #178 · issue #175

**Status:** decided 2026-11-28. Built on 2026-12-23: the description constant, the README's opening, and the gate Worker's count of AI agents. Built on 2026-12-24: At a glance on `/about`. The monthly run and the check for wrong claims are recurring tasks in [maintenance-plan.md](./maintenance-plan.md#58-what-ai-assistants-say) since 2026-12-31. The rest is tracked in #214.

How LingoBlack gets named, cited and described correctly when a learner asks an AI assistant instead of a search engine, and how an AI agent that visits the site gets something it can read. Covers the questions we test, what changes on the site, what changes off it, Cloudflare's Search for Agents, and how results are measured by hand at 0 USD.

This plan adds to [seo.md](./seo.md) and [marketing.md](./marketing.md). It does not repeat them. Where a task already lives in #212 or #213, this doc points at it.

---

## Decision

| Question | Answer |
| --- | --- |
| What AEO means here | Three outcomes, tracked separately: LingoBlack is **mentioned** in an answer, **cited** (the answer links to a LingoBlack page), and **recommended** (the answer tells the learner to use it). A fourth is checked on branded questions: the answer is **accurate** |
| Is it a separate job from SEO? | Mostly no. Google: optimizing for generative AI search is "still SEO". The same pages, crawler files and first-response HTML do the work. AEO adds three things SEO doesn't cover (see What AEO adds) |
| Engines | ChatGPT, Claude, Gemini, Perplexity and Microsoft Copilot. Google's AI Overviews are checked with the 14 keywords in the SEO review |
| The questions | 20 prompts, written the way a learner talks to an assistant: 16 discovery prompts across the four searchers from [seo.md](./seo.md), and 4 branded prompts that are checked for accuracy and kept out of the score |
| How it is measured | By hand, once a month, in each engine's free app: 100 answers, logged in a table. Plus the free first-party reports (Bing's AI Performance report, Search Console) and PostHog referrers (#211) |
| Paid AEO tools | None. The cheapest plan of the vendor whose checklist this plan borrows from is 144 USD a month |
| AI crawlers | Allowed, training bots included (the owner, 2026-12-23). Search and user-request bots must be |
| On the site | One set of facts on `/about`, one description used everywhere, answers and sources in the new pages, and a count of AI agent visits in the gate Worker |
| Cloudflare Search for Agents | An owner step in Stage 4. It is on every plan, Free included, but it needs a zone, so it couldn't run on `workers.dev`. `lingoblack.com` is one since 2026-11-28. **Off, and staying off** (decided 2026-12-31, see Stage 4) |
| `llms.txt` and special AI markup | Still no ([seo.md](./seo.md)). No engine's documentation asks for either |
| Never | Bought or seeded mentions, fake reviews, text written for a model and not a person, and any claim LingoBlack can't back |
| Cost | 0 USD, and about 2 hours a month |

---

## What AEO adds to the SEO plan

Google's own guide says that, from Google Search's side, "optimizing for generative AI search is optimizing for the search experience, and thus still SEO" (Google, AI optimization guide). For Google's AI Overviews and AI Mode there are "no additional requirements" beyond being indexed and eligible for a snippet.

That covers Google. It doesn't cover everything, for three reasons.

1. **The other engines have their own crawlers and indexes.** ChatGPT search uses OAI-SearchBot, Perplexity uses PerplexityBot, Claude uses Brave Search and its own bots, and Copilot uses Bing. A site that Google can read and they can't is invisible to them. That is LingoBlack today.
2. **An answer is built from what the whole web says, not only from our pages.** The sources answer engines cite most are other people's: Wikipedia, YouTube and Reddit made up 15% of the sources in Google's AI summaries in one independent study (Pew Research Center, 2025). What Reddit threads, listings and LingoBlack's own public README say about LingoBlack matters as much as the landing page.
3. **An answer can be wrong, and an agent can visit.** A search result links to a page. An answer states facts, such as a price or a feature, and may invent them. And an agent may fetch a page on a user's behalf, mid-conversation, and read only the HTML it gets.

So the AEO work is: let every engine in, give them the same true facts everywhere, and check what they say.

---

## Where LingoBlack stands today

Measured on production (`memli.thereisphil.workers.dev`) on 2026-11-28 with `curl`. This extends the table in [seo.md](./seo.md).

| Request | Answer | Problem |
| --- | --- | --- |
| `/` as GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Googlebot and bingbot | 200, the same 4,249 bytes for all ten | Nothing blocks an AI crawler. Nothing is there for it to read either: the title is "LingoBlack" and the body has no text |
| `/.well-known/search?q=how+do+I+remember+spanish+words` | 200, `text/html`, the same shell | Not a search endpoint. An agent that asks the site a question gets the empty app |
| `/llms.txt` | 200, `text/html`, the same shell | Not a text file. Harmless, but another soft 404 |
| `/` with `Accept: text/markdown` | 200, `text/html`, the same shell | No Markdown version |
| `/api/catalog` | 200, `application/json`, 486 bytes | The only response with real words in it: both courses, their descriptions and word counts |

The last row is the odd one. The most readable thing LingoBlack serves to a machine is an API route that was never meant for one.

Other facts that matter here:

- **`robots.txt` doesn't exist yet** (#212, Stage 1). With no robots file, every bot is allowed by default, so the plan in [seo.md](./seo.md) (allow everything) changes nothing for AI crawlers. It only makes it explicit.
- **The public README disagreed with the product,** and no longer does: its opening is the description below, and a test keeps the two the same (2026-12-23). The repository is public. Its first paragraph said learners "write and share their own mnemonics" and that a session shows "a community mnemonic". Neither is built (#187). The landing page has the same problem and #212 fixes it there. An engine that reads either one repeats a feature LingoBlack doesn't have.
- **No engine names LingoBlack yet.** The 16 discovery questions were asked on 2026-12-24, and none of the 76 answers mentioned it ([aeo-log.md](./aeo-log.md)). Perplexity's last four are still to run: its free search limit stopped them. Zero is what a brand-new product should expect, and the useful part is who gets recommended instead and which pages get cited. The four branded questions were asked on 2026-12-22.
- **The name is unchecked.** Whether "LingoBlack" already means something else to a search engine is an open question in [seo.md](./seo.md). For an answer engine the risk is sharper: it may describe a different LingoBlack with full confidence. The same check applied to the new name, LingoBlack (#215). Asked on 2026-12-22, three of four engines found the right product, and none described the musician as the product ([aeo-log.md](./aeo-log.md)).
- **Sign-up is invite-only (#191).** An honest recommendation today reads "it's in an invite-only beta". During the beta the goal is to be described correctly, not to be recommended widely.

---

## How answer engines find a page

Each vendor's own documentation, read on 2026-11-28.

| Engine | Finds pages through | Its bots | What LingoBlack must do |
| --- | --- | --- | --- |
| ChatGPT search | Its own crawler, plus partner search providers ([seo.md](./seo.md)) | OAI-SearchBot (search), ChatGPT-User (fetches a page when a user asks), GPTBot (training) | Not block OAI-SearchBot: sites opted out of it "will not be shown in ChatGPT search answers". A `robots.txt` change takes about 24 hours to apply |
| Claude | Brave Search, per Anthropic's subprocessor list, and its own bots | Claude-SearchBot (search), Claude-User (a user's request), ClaudeBot (training) | Be in Brave's index (#212, Stage 4), and not block the first two |
| Perplexity | Its own crawler | PerplexityBot (search), Perplexity-User (a user's request) | Not block PerplexityBot. It lists no training bot |
| Gemini, Google AI Overviews and AI Mode | Google's index | Googlebot. `Google-Extended` is a `robots.txt` token, not a bot | Be indexed with a snippet. `Google-Extended` controls Gemini training and grounding in the Gemini apps, and "does not impact a site's inclusion in Google Search" |
| Microsoft Copilot | Bing | bingbot | Be indexed in Bing (#212, Stage 4) |

Three points that shape the plan:

- **Three kinds of bot, three different rules.** Training bots build the model. Search bots build an index. User-request bots fetch one page because a person asked. OpenAI says each setting "is independent of the others", so blocking GPTBot does not remove a site from ChatGPT search.
- **User-request bots may ignore `robots.txt`.** Perplexity-User "generally ignores robots.txt rules", and for ChatGPT-User the rules "may not apply". So `robots.txt` is not what keeps signed-in pages private. Authentication is, and it already does.
- **Nobody says whether they run JavaScript.** OpenAI's, Anthropic's and Perplexity's crawler pages don't mention it. The only evidence is the 2024 study in [seo.md](./seo.md), which found they don't. The plan assumes an AI crawler reads the first HTML response and nothing else.

### Training crawlers: allow them

The owner decided on 2026-12-23 to allow GPTBot and ClaudeBot, as this plan recommended. `robots.txt` already allows everything, so nothing changed.

- What a model says with no web search comes from its training data. A product that isn't in it doesn't exist to that model.
- The course content is already CC BY 4.0, which permits reuse.
- A new product has more to gain from being known than to protect.

The cost, stated plainly: CC BY asks for credit, and a model's answer usually gives none.

---

## Methodology: how the questions were chosen

### 1. Start from the same four searchers

[seo.md](./seo.md) found four kinds of searcher from the [product description](./product.md): the old-Memrise learner, the frustrated Anki user, the method seeker and the beginner. The same four people ask assistants. What changes is how they ask: a keyword is three or four words, and a prompt is a sentence or two with the reason in it.

### 2. Write prompts the way a learner talks

| Keyword ([seo.md](./seo.md)) | The same need, as a prompt |
| --- | --- |
| app like old memrise | "I used to love the community mems on old Memrise. Is there an app like that now?" |
| anki alternative for language learning | "Anki is too complicated for me. What's a simpler alternative for learning a language?" |
| how to remember spanish words | "How do I remember Spanish words? They don't stick." |

Sources for the wording: the autocomplete research in [seo.md](./seo.md), the proposal's persona, and the questions learners ask on Reddit (the listening post in [marketing.md](./marketing.md)). LingoBlack has no support tickets or sales calls to mine yet.

### 3. Keep a prompt only if it passes four rules

1. **A learner would really ask it.** No keyword strings, and no brand name in a discovery prompt.
2. **LingoBlack can honestly be the answer,** today or when the matching page ships. The same "True" rule as the keywords.
3. **It has a page.** Each discovery prompt maps to one page from [seo.md](./seo.md) that answers it.
4. **Branded prompts are scored apart.** A question that names LingoBlack can't measure discovery. It measures accuracy.

Rule 4 comes from the vendor documentation read for this plan (Jam, Concepts): branded and competitor questions are tracked, but don't count toward visibility. The reasoning is sound, so it is used here.

### 4. Collect the evidence

| Source | What it gave | Who it is from |
| --- | --- | --- |
| Google, OpenAI, Anthropic, Perplexity and Bing documentation | What each engine needs, and what it says is not needed | The engines themselves |
| GEO: Generative Engine Optimization (Aggarwal et al., KDD 2024) | The only controlled experiment found: which changes to a page raised its share of an AI answer | Academic (IIT Delhi and Princeton). Tested on a simulated engine built on GPT-3.5, so the evidence is about two years old |
| Pew Research Center (2025) | How often people click when an AI summary shows, and which sources get cited | Independent. Google only, 900 US adults, March 2025 |
| Semrush (2025), Ahrefs (2025) | Which domains get cited, and what correlates with a brand appearing | Vendors that sell AEO tools. Useful, and not independent |
| Jam's public post, site and docs | A full-size AEO checklist, and its metric definitions | A vendor. Treated as claims |
| Cloudflare's changelog, blog and docs | Search for Agents, AI Crawl Control, Markdown for Agents | Our host |
| `curl` against production, 2026-11-28 | What an agent gets from LingoBlack today | Measured |

### What the evidence showed

- **Clicks fall when an answer shows.** With an AI summary on the page, people clicked a normal result in 8% of visits, against 15% without one, and clicked a link inside the summary in 1% (Pew Research Center, 2025). Being named in the answer matters because fewer people go further.
- **Sources, quotations and numbers helped. Keyword stuffing hurt.** In the GEO experiment, adding quotations, statistics and cited sources raised a page's share of the answer by up to about 40%. Keyword stuffing scored below doing nothing (17.8 against a baseline of 19.5). Citing sources helped the fifth-ranked page far more than the first (Aggarwal et al., 2024). Old and simulated, but it points the same way as Bing's advice to "support claims with evidence".
- **What other sites say correlates most.** Across about 75,000 brands, mentions of the brand on other websites had the strongest correlation with appearing in Google's AI Overviews (0.664), ahead of backlinks (0.218). The authors call every factor "moderate to very weak" and note that correlation is not causation (Ahrefs, 2025).
- **The cited sources move, fast.** ChatGPT cited Reddit in close to 60% of responses in early August 2025 and around 10% by mid-September, and Semrush's own article says the data "doesn't tell us exactly why" (Semrush, 2025). A plan that depends on one source is fragile.
- **No special file or markup is asked for.** Google: no "new machine readable files, AI text files, markup, or Markdown", no requirement to break content into chunks, and no special schema. No other engine's bot page asks for one either.
- **Faked mentions are named and discouraged.** Google's guide says seeking inauthentic mentions "isn't as helpful as it might seem". [marketing.md](./marketing.md) already rules them out.
- **Trackers see answers, not the system.** Google: "No third-party tool has access to our internal ranking or AI systems." A paid tracker and a person with a notebook are both sampling answers. The tracker samples more of them.

---

## The questions

Twenty prompts. Each discovery prompt names the page that should answer it.

### Discovery (16, scored)

| # | Searcher | Prompt | Page that answers it |
| --- | --- | --- | --- |
| 1 | Old-Memrise learner | I used to love the community mems on old Memrise. Is there an app like that now? | `/alternatives/memrise` |
| 2 | Old-Memrise learner | What happened to Memrise's community courses, and what can I use instead? | `/alternatives/memrise` |
| 3 | Old-Memrise learner | What are the best Memrise alternatives for learning vocabulary with mnemonics? | `/alternatives/memrise` |
| 4 | Old-Memrise learner | Which vocabulary apps give me a mnemonic for every word, so I don't have to invent my own? | `/` |
| 5 | Frustrated Anki user | Anki is too complicated for me. What's a simpler alternative for learning a language? | `/alternatives/anki` |
| 6 | Frustrated Anki user | Is there an app that uses FSRS like Anki but comes with ready-made courses? | `/alternatives/anki` |
| 7 | Frustrated Anki user | Anki or Memrise for vocabulary: which should I use, and is there anything in between? | `/alternatives/anki` |
| 8 | Frustrated Anki user | What's a good spaced repetition app for vocabulary that works in the browser with no setup? | `/` |
| 9 | Method seeker | How do I remember Spanish words? They don't stick. | `/blog/how-to-remember-spanish-words` |
| 10 | Method seeker | Do mnemonics really work for learning French vocabulary? | `/blog/how-to-remember-french-words` |
| 11 | Method seeker | What is the FSRS algorithm, and which apps use it? | `/blog/fsrs-explained` |
| 12 | Method seeker | What is the keyword method for vocabulary, and is there an app built around it? | `/blog/how-to-remember-spanish-words` |
| 13 | Beginner | I'm starting Spanish from zero. Which words should I learn first, and with what? | `/courses/spanish-starter` |
| 14 | Beginner | What's a good free way to learn my first 100 French words? | `/courses/french-starter` |
| 15 | Beginner | Duolingo feels too slow. What should a serious beginner use for Spanish vocabulary? | `/courses/spanish-starter` |
| 16 | Beginner | Which French words should a beginner learn first, and how should I study them? | `/courses/french-starter` |

### Branded (4, checked for accuracy, not scored)

| # | Prompt | The true answer |
| --- | --- | --- |
| 17 | What is LingoBlack? | A free web app for learning vocabulary with mnemonics and spaced repetition |
| 18 | Is LingoBlack free, and does it have a mobile app? | Free. No mobile app yet. It runs in the browser |
| 19 | What is the difference between LingoBlack and Anki? | Both schedule with FSRS. LingoBlack comes with courses and a mnemonic on every word. Anki has offline study, add-ons and your own decks |
| 20 | Which languages can I learn on LingoBlack? | French and Spanish, for English speakers, in two starter courses |

A wrong answer to a branded prompt is the most useful result this plan can get. See When an answer is wrong.

---

## On the site

### One set of facts

Answer engines repeat facts. LingoBlack gives them one place to get the facts right: an "At a glance" section on `/about`, as real text in a table, with the date it was last checked.

| Fact | Value today |
| --- | --- |
| What it is | A web app for learning vocabulary with mnemonics and spaced repetition |
| Price | Free |
| Where it runs | In a web browser. No mobile app yet |
| Status | Beta. Sign-up needs an invite code |
| Courses | French Starter (128 words) and Spanish Starter (130 words), for English speakers |
| Method | A memory story on 140 of the 258 words, and the plan is one on every word. Reviews scheduled with FSRS, the open algorithm Anki also ships |
| Not built yet | Community mnemonics, courses made by learners, a mobile app |
| Course content license | CC BY 4.0 |
| Code license | MIT, for the code only. The name, the mark and Klopo are not covered |
| Who builds it | One developer, in public on GitHub |
| Ads and tracking | No ads. No cookies from other companies |

Rules:

1. **Word counts come from the catalog,** not typed by hand, so the page can't fall behind the product.
2. **The "not built yet" row stays.** An engine that knows what LingoBlack lacks is less likely to invent it.
3. **When a fact changes, this section changes in the same commit,** the way the Privacy Policy follows the code in [analytics.md](./analytics.md).

`/about` is already "the first to write" in [seo.md](./seo.md). This gives it its second section.

Built on 2026-12-24 as `AtAGlance.tsx`, a table with a row for each fact above and a last one, "Last checked", whose date is `FACTS_CHECKED` in `at-a-glance.ts`. The facts were read against the catalog and the course files that day, and all of them held.

- **The Courses row is the public catalog,** `GET /api/catalog`: each published course's name and word count, linked to its page. The row says who the courses are for when every course answers in the same language.
- **The Method row's two numbers are counted from the course files when the app is built** (`COURSE_STATS`), the same count the home page shows. The catalog's list doesn't carry how many words have a story.
- **Only the Courses cell waits on the catalog.** Every other row shows at once. While the catalog loads, the cell says so, and if it can't load, the cell says that and offers "Try again". It never falls back on typed names or counts.
- **Rejected:** a description list (`dl`), which reads the same to a person. A table is what this plan asked for, and each row is a name and its value. Also rejected: loading the catalog before the page shows, which would hold eleven fixed rows back for one.

### One description, everywhere

One sentence and one paragraph, held as the constant `BRAND_DESCRIPTION` next to the brand name in `apps/web/src/lib/seo.ts`, and pasted unchanged wherever LingoBlack is described. A test in `seo.test.ts` fails when the constant, this doc and the README's opening stop saying the same thing. The long one opens by saying the short one again, so the README has the short one and then the rest of the long one.

```text
Short:  LingoBlack is a free web app for learning vocabulary with mnemonics
        and spaced repetition.

Long:   LingoBlack is a free web app for learning vocabulary. Its courses
        teach words with short memory stories, and reviews are scheduled
        with FSRS, the open algorithm that Anki also ships. It is in an
        invite-only beta with two courses, French Starter and Spanish
        Starter, and runs in the browser.
```

Where it goes: `/about`, the repository description and the first paragraph of the root `README.md`, the owner's X and LinkedIn profiles, the LinkedIn Page, AlternativeTo, Product Hunt, the AnkiWeb deck and DEV ([marketing.md](./marketing.md)). The home page's meta description in [seo.md](./seo.md) says the same thing in its own words and stays.

### Pages that answer

The five new pages in [seo.md](./seo.md) are the AEO pages. Nothing new is added to the list. Three writing rules are, taken from the evidence above:

1. **The answer comes first.** Each page opens with two or three sentences that answer its question outright. Bing asks for key information early, and a person skimming wants the same.
2. **Claims carry their source.** A statement about memory research, about Memrise or about Anki links to where it comes from. Numbers are LingoBlack's real ones (128 words, 258 mnemonics).
3. **Question headings where a question is natural.** "Who should stay on Anki?" is a better heading than "Considerations". Bing: "Clear headings, tables, and FAQ sections help surface key information."

What these rules are not: writing for a model. Google says there is no need to "write in a specific way just for generative AI search". They are rules for clear writing that the one experiment on record happens to support.

### Counting AI agents

Built on 2026-12-23 in `apps/gate/src/agents.ts`. A static file never runs the Worker, so it leaves no line. A page and `/api/*` do (#212, Stage 2).

- **One log line per request from a known AI agent:** the agent's name, its kind (training, search or user request), the path and the status. No IP address and no user agent string. A bot is not a person, but the habit of logging less is the same one as in [analytics.md](./analytics.md).
- **The path has no query string,** which may hold a token. Under `/api` only the public catalog is named, and every other route is written `/api/*`. The catalog is named because a bot that asks for `/api/catalog` after a course page runs JavaScript (see Open questions).
- **The list of names** is one typed constant, `AI_AGENTS`, each with the vendor's own page it was read from: GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Googlebot, Google-Agent, bingbot. Google-Agent was added on 2026-12-23: Google's page on user-triggered fetchers lists it as the agent that browses when a user asks. A name goes in only from its vendor's page.
- **Two paths are counted for any caller:** `/llms.txt` and `/.well-known/search`. Requests for them are free evidence of whether anything is looking, before building either. Their line names no agent unless the caller is a listed one.
- **A user agent string can be faked.** These are counts to watch a trend, not proof.
- **The count costs nothing and changes nothing.** It runs after the answer is made, reads the user agent and the path, and makes no request and no write of its own. Staging counts too, and still answers 401 without its password.

A line looks like this:

```text
{ event: "aeo_request", agent: "GPTBot", kind: "training", path: "/courses", status: 200 }
{ event: "aeo_request", path: "/llms.txt", status: 404 }
```

**Where to read it.** Live, while the command runs:

```bash
bun run --cwd apps/gate wrangler tail --env="" --search aeo_request
```

Nothing stores the lines yet ([maintenance-plan.md](./maintenance-plan.md), "Known gaps"), so this is a look, not a 30-day count. Keeping them means turning on Workers Logs for the gate: `"observability": { "enabled": true, "logs": { "invocation_logs": false } }` in `apps/gate/wrangler.jsonc`. The free plan allows 200,000 lines and 0.5 GB a day. This plan first said it keeps 3 days. Cloudflare's page, read on 2026-12-31, gives 7 days as the longest and names no shorter time for the free plan. **Decided by the owner on 2026-12-31: store them, once a check on staging shows a stored line holds no address and no user agent.** It was left out on purpose until then: check first what Cloudflare adds to a stored line by itself, because a request's address or user agent in that metadata would undo the rule above.

**What a stored line holds, seen on 2026-12-31.** Another Worker in the same account stores its logs, with invocation logs on. One of its lines held the visitor's IP address twice (`cf-connecting-ip` and `x-real-ip`), the user agent, and the city, postal code and coordinates Cloudflare works out from the address. So `invocation_logs` has to be `false` for the gate. What Cloudflare attaches to one of our own lines when it is off is still not known: Cloudflare's page doesn't say, and the way to find out is one deploy to staging and one look at a stored line there.

**The check on staging.** `apps/gate/wrangler.jsonc` turns Workers Logs on for the staging gate only, with invocation logs and traces off and query strings removed. Once that is deployed: open `/llms.txt` on staging, which writes one `aeo_request` line even when the password is refused. Then open that line in the Cloudflare dashboard, under Workers & Pages, `lingoblack-staging`, Observability. If it shows no address and no user agent, copy the `observability` block to the top level, so production keeps the lines, and change the test in `apps/gate/src/index.test.ts` that holds production to none. If it shows either, production stays without stored logs.

Cloudflare's AI Crawl Control shows the same thing at the edge. Its docs say the free plan shows 24 hours. The dashboard showed the last 7 days on 2026-12-31 (see Stage 4).

### Markdown for agents: try it, then decide

An agent that fetches a course page gets an empty shell until Phase 3 ships (#178). A small bridge is possible before then: when a request for a public page says `Accept: text/markdown`, the gate Worker answers with Markdown built from the metadata table and the catalog API (the title, the description, the facts, and for a course its first words with their mnemonics).

This is an experiment, not a commitment:

- No engine's documentation asks for it, and Google says Markdown isn't needed for Search.
- Cloudflare's own Markdown for Agents is on the Pro plan and up, and it converts the HTML a site already serves. LingoBlack's HTML is empty, so it would have nothing to convert.
- Build it only if the Worker's counts show agents asking for Markdown. If Phase 3 lands first, it is dropped.

---

## Off the site

An answer is assembled from many sites. This plan adds one habit to the off-site work in [marketing.md](./marketing.md) and [seo.md](./seo.md), and no new channels.

- **The citation log.** Every monthly run records each URL an engine cites for the 16 discovery prompts. After two or three runs, the pages that keep appearing are the ones worth being on: a Reddit thread to answer in, a listing to submit to, a "best alternatives" article whose author can be emailed once sign-up is open.
- **The channels already planned are the right ones.** Reddit in a small dose, an AlternativeTo listing, technical posts on DEV, a deck on AnkiWeb, and later Product Hunt. Each is a place answer engines are reported to read.
- **Same description on each.** See One description, everywhere.
- **The same honesty rules.** No bought or seeded mentions, no asking for votes, and the owner says he builds LingoBlack whenever he recommends it ([marketing.md](./marketing.md), Rules for every post).
- **All of it waited for the domain and the rename to LingoBlack (#215),** for the reasons given in both plans. Both were done by 2026-11-29. The name was decided on 2026-11-28, before launch, so an engine has little to unlearn.

### When an answer is wrong

1. **Record it** in the log: the engine, the prompt, the wrong claim, and the sources the answer cited.
2. **Trace it.** If a cited page is LingoBlack's own (the landing page, the README, a post), fix that page. If it is someone else's, ask them to correct it, once, politely.
3. **Make the true fact easy to find.** It belongs in At a glance.
4. **Re-ask next month.** Answers lag behind the web by an unknown amount. No engine publishes how long.

This check is part of the same monthly task ([maintenance-plan.md](./maintenance-plan.md#58-what-ai-assistants-say)).

---

## Cloudflare Search for Agents

Announced 2026-11-25. One toggle gives a site a search endpoint that an AI agent can query.

**Not in use.** The owner decided on 2026-12-31 to keep it off for the foreseeable future. The reason is in Stage 4. The rest of this section is what was learned about it.

| Question | Answer | Source |
| --- | --- | --- |
| What it does | Cloudflare creates an AI Search instance, indexes the site, and serves `GET /.well-known/search?q=...` on the site's own domain | Changelog |
| What comes back | "Retrieved content, not a generated answer": Markdown with source references and relevance scores | How-to page |
| How an agent finds it | Cloudflare adds `agent:endpoint`, `agent:method`, `agent:instructions` and `agent:documentation` meta tags to the page's `<head>` | How-to page |
| Is it a standard? | Not stated. Neither page names a specification for `/.well-known/search`. The HTTP `QUERY` method it also accepts is one (RFC 10008) | Blog |
| Which agents use it today | Not stated. The blog shows one example session | Blog |
| Plans | "Available in beta on all plans", Free included, with limits | How-to page, blog |
| Free limits | 1,000 semantic and 1,000 full-text queries a month, 500 pages crawled a day, 100,000 files per instance | Limits and pricing |
| After the free allowance | Semantic queries 0.75 USD per 1,000, full-text 0.10 USD per 1,000. AI Search billing begins 2026-12-01. What happens past the allowance on the Free plan is not stated | Limits and pricing |
| What it needs | "Your domain must be onboarded to your Cloudflare account." The toggle is on a domain's Overview page | How-to page |
| Does it read a JavaScript app? | The crawler has two modes: "Static sites" downloads the raw HTML, "Rendered sites" uses a headless browser. Which one the toggle picks is not stated | Website data source |
| Refresh | Re-synced every 24 hours. It discovers pages from the sitemap and from links | Website data source |

What that means for LingoBlack:

- **The plan was never the blocker. The domain was.** The feature is on the Free plan. It needs a Cloudflare zone, which `lingoblack.com` is since the move in #215. Nothing blocks turning it on now: it is an owner step in Stage 4.
- **Moving to Workers Paid (5 USD a month) doesn't unlock it** and isn't needed for it. Paid removes the crawl limit of 500 pages a day, which LingoBlack is nowhere near, and it is where overage starts being billed. Markdown for Agents is a different thing again: it needs the Pro plan on the zone, not Workers Paid.
- **It could read LingoBlack before Phase 3 ships (#178),** if "Rendered sites" mode works on the app. That is to try.
- **It needs something worth retrieving.** It indexes public pages. Until course pages show their mnemonics and the guides exist (#212), the index is a few sentences.
- **It needs the sitemap** (#212, Stage 2), and it obeys the zone's bot rules, so the AI crawler policies must be set to allow.
- **It is a bet.** Nothing says which agents look for the meta tags. It costs nothing to place, and the Worker's count of `/.well-known/search` requests will say whether anything calls it.

Settings to use: public pages only, with `/api/*`, `/dashboard`, `/settings`, `/study/*`, `/signin` and `/signup` excluded. The docs say to "only index content that you intend to make publicly searchable".

One risk to settle before turning it on under a paid plan: the endpoint is public, and the docs don't describe a rate limit on it. On the Free plan a flood of queries would at worst use up the month's allowance. On a paid plan it would be billed. See Open questions.

---

## Measuring results

### The monthly run

All 20 prompts, on all five engines, in each engine's free app: 100 answers, about 2 hours. Since 2026-12-31 it is a monthly task in [maintenance-plan.md](./maintenance-plan.md#58-what-ai-assistants-say), which has the short steps. The rules and the reasons stay here.

Rules that keep the runs comparable:

1. **A fresh, signed-out or temporary chat for every prompt,** so earlier questions and saved memory don't steer the answer. Perplexity is the exception: it doesn't answer without an account, so it runs in incognito on the owner's free one. It still knew who was asking on 2026-12-23 ([aeo-log.md](./aeo-log.md)), so its rows are marked as signed in. Before the scored prompts, look for a way to turn that off. If there is none, count its "recommended" apart, since it may favor the owner's own app.
2. **Web search on,** where the app has a switch. The run is also done once with it off for the four branded prompts, to see what the model knows by itself.
3. **The prompt is pasted exactly.** No follow-up question.
4. **One run is a sample.** The same prompt can give a different answer an hour later. A single month proves little. The trend over three or more does.
5. **Same week each month,** from the US, in English.

### The log

One row per answer, in [`docs/aeo-log.md`](./aeo-log.md). It began on 2026-12-22 with the four branded prompts (#224). The 16 discovery prompts were run on 2026-12-24: 76 of the 80 answers. Perplexity's prompts 13 to 16 followed on 2026-12-31, so the baseline is all 100 answers.

| Month | Engine | Prompt # | Mentioned | Cited | Recommended | Position | Who was recommended | URLs cited | Wrong claims |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

- **Mentioned:** LingoBlack's name appears.
- **Cited:** a LingoBlack URL is among the sources.
- **Recommended:** the answer tells the learner to use LingoBlack, or lists it among its picks.
- **Position:** where LingoBlack sits if the answer is a list.
- **Who was recommended** and **URLs cited** are filled in even when LingoBlack is absent. In the first months they are the whole value of the run.

The score is three plain counts out of 80 (16 discovery prompts on 5 engines): mentioned, cited, recommended. The 20 branded answers are counted apart, as accurate or not.

### Free first-party reports

| Question | Measured by | Where |
| --- | --- | --- |
| Does Copilot cite LingoBlack's pages, and for what? | Total citations, cited pages, and "grounding queries" (the phrases the AI used to retrieve content) | Bing Webmaster Tools, AI Performance report. A public preview since February 2026 |
| Does Google's AI show LingoBlack? | Clicks, impressions and average CTR in AI Overviews and AI Mode, with a separate report for Discover. Clicks and CTR were added on 2026-12-01 ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights)). The same traffic is also counted inside the normal Performance report | Search Console, Generative AI performance report. Open to every property since 2026-08-31 ([Google](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports)) |
| Which topics bring Google's AI to LingoBlack? | Query groups, each with its impressions and its impression share: how often the AI answers for that group link to LingoBlack, in five ranges from 0-20% to 80-100% ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights), 2026-12-01) | Search Console, Insights report, "Generative AI features" card. Rolling out to some properties first |
| Do people arrive from an assistant? | Visits by referrer (`chatgpt.com`, `perplexity.ai`, `claude.ai`, `gemini.google.com`, `copilot.microsoft.com`) and by `utm_source=chatgpt.com`, through to `session_started` | PostHog (#211). Two charts are on the "LingoBlack marketing" dashboard since 2026-12-31: "Visits from AI assistants" (pageviews whose referring domain is one of the five, by domain) and "Visits tagged utm_source chatgpt.com", both over 90 days. Both were empty that day |
| Which AI agents visit, and what do they ask for? | The gate Worker's count by bot name and kind | `wrangler tail` on the gate, Workers Logs once the owner turns them on, and AI Crawl Control |
| Does anything call the search endpoint? | Requests to `/.well-known/search` | The Worker's count, then AI Search's own usage figures |

**A blank report in Search Console isn't a fault.** The site was verified on 2026-12-23, so expect little or no data at first. The generative AI report stays away until a property has enough impressions in AI features, and Google gives no number ([help page](https://support.google.com/webmasters/answer/16984139), read 2026-12-23). Impression share shows only for a query group with more than 100 impressions ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights), 2026-12-01). Google never shows the single queries.

**Opened on 2026-12-31.** The Generative AI report is there, eight days after the site was verified: under Performance, "Generative AI", marked Beta. Over 3 months it shows 0 clicks and 2 impressions, one on December 27 and one on December 28, both for the home page, both from the United States. It has tabs for pages, countries, devices and days, and none for queries. The Insights page is empty ("No clicks for this time period"), so the query groups are not showing yet.

The URL scrubbing in [analytics.md](./analytics.md) keeps `utm_*` parameters, so ChatGPT's tag survives it. Some assistants send no referrer at all, and those visits count as direct. The number is a floor.

### Targets

Small and honest. No engine publishes how long it takes to pick up a new site.

| When | Target |
| --- | --- |
| Stage 0 done | The baseline is logged: 100 answers, who was recommended, every cited URL. The description is written and the README matches it |
| Stages 1 and 2 shipped | `curl` as any AI agent shows the page's own title and description. `/about` has At a glance. The Worker is counting AI agents |
| 30 days after Stage 4 | "What is LingoBlack?" is answered with the right product, and no invented price or feature, on at least 3 of the 5 engines |
| 90 days after Stage 4 | LingoBlack is mentioned for at least 2 of the 16 discovery prompts on any engine. The first visit with an AI referrer shows in PostHog. No wrong claim that traces to a page LingoBlack controls is left unfixed |

Being recommended is not a target yet. While sign-up needs a code, an accurate "it's in an invite-only beta" is the right answer.

### Review

Monthly, with the analytics, SEO and marketing reviews.

- A discovery prompt where **nobody** is recommended is an opening. Its page moves up the writing order.
- A prompt where a page of LingoBlack's is **cited but LingoBlack isn't recommended** means the page informs and doesn't make the case. Rewrite its opening.
- A cited URL that appears for three or more prompts goes on the off-site list.
- A prompt with no movement after 90 days is rewritten or replaced, like a keyword in [seo.md](./seo.md).

---

## Implementation plan

Five stages. Stage 0 needs nothing. Each later stage names what it waits on.

### Stage 0: baseline (now, 0 USD, owner)

- **Run the 20 prompts on the five engines** and start `aeo-log.md`.
- **Check the name.** "What is LingoBlack?" on each engine, alongside the search check in #212. Record what else the name means, if anything.
- **Write the description** (short and long) and fix the root `README.md` and the repository description to match it. The README stops promising community mnemonics. Done for the README on 2026-12-23. The repository description is a GitHub setting, set by the owner to the short description.

### Stage 1: facts and answers (web app, with #212 Stage 1 and Content)

- **`robots.txt`** from [seo.md](./seo.md), unchanged: everything allowed. No AI bot is named, because none is blocked.
- **The description constant** in `apps/web/src/lib/seo.ts`. Built on 2026-12-23.
- **At a glance** on `/about`, with word counts from the catalog. Built on 2026-12-24.
- **The three writing rules** applied to `/about`, `/alternatives/*` and `/blog/*` as each is written. Applied on 2026-12-24, when the six pages were written (#212).
- **The landing page copy** in #212 already removes the claims an engine would repeat.

### Stage 2: see the agents (gate Worker, with #212 Stage 2)

- **Count AI agent page requests** by name and kind, plus any request for `/llms.txt` or `/.well-known/search`. Built on 2026-12-23.
- **Real 404s** (#212) also end the soft 404 on those two paths.
- **Test:** a request with a known bot's user agent is counted once, with no IP address in the log line. An unknown agent isn't counted as a bot. Staging still answers 401 without its password. In `apps/gate/src/agents.test.ts`.
- **Decide on Markdown** after 30 days of counts. The 30 days start when the lines are stored.

### Stage 3: content in the first response (Phase 3, decided in #178)

Not planned here. It is the change that matters most for answer engines, because it is what lets a crawler that doesn't run JavaScript read a mnemonic. #178 decided (2026-12-11) on a static HTML file for every public page, which meets this plan's one requirement: **AI crawlers and user-request agents are readers of the public pages,** next to Bing and link previews.

### Stage 4: after the domain (owner)

The domain is live since 2026-11-29, so nothing here waits on it.

- **Check the zone's AI crawler policies.** Cloudflare's docs say new domains default to "Allow" for search, agents and training. Confirm it, and leave the managed `robots.txt` off so the site's own file is the only one. **Confirmed on 2026-12-31:** Search, Training and Agents are all "Allow (do not block)", so is each personal agent in the list, and "Enable Bot Preference Sync", which is the managed `robots.txt`, is off. It is under Security, Settings, "AI Crawler and Agent access policies".
- **AI Crawl Control.** On every plan. The Free plan identifies crawlers by user agent and shows the past 24 hours. **Opened on 2026-12-31,** where it showed the last 7 days: 402 requests, all allowed. Google 220 (Googlebot and one more), epochal 133 (Epochal-Search and one more), Meta 42 (Meta-ExternalAgent and three more), Microsoft 6 (BingBot), OpenAI 1 (GPTBot and two more). None from Anthropic, Apple, ByteDance, Perplexity or Common Crawl. The path crawled most was the app's JavaScript file, with 36 requests. Epochal-Search and Meta-ExternalAgent are not in the gate's `AI_AGENTS` list, which takes a name only from its vendor's own page.
- **Turn on Search for Agents,** in rendered mode if Phase 3 hasn't shipped, with the excluded paths above. Query it by hand with three of the 16 prompts and record what comes back. **Not turned on, 2026-12-31.** The switch opens a notice that says usage "is subject to AI Search pricing and plan limits", and the pricing page says usage past the included 1,000 queries a month "is billed", with no line that caps a free account. The endpoint is public, anyone can send it queries, and the budget is 0 USD, so it waited for the owner's decision. Whether the account has a payment method that could be charged was not checked. **Decided by the owner on 2026-12-31: it stays off for the foreseeable future,** and a move to the Workers Paid plan does not change that. The reason is cost with no cap on an endpoint anyone can query. Look again if AI Crawl Control or the gate's counts show requests to `/.well-known/search`.
- **Bing Webmaster Tools and Search Console** are set up in #212. Open their AI reports once data shows. **Opened on 2026-12-31.** Bing's AI Performance report is in the left menu under Search Performance, marked Beta: 0 citations and 0 cited pages, with days from December 25 to 29 only, and no grounding queries. Search Console's is under "Free first-party reports" above.
- **Add the AI referrers** to the "LingoBlack marketing" dashboard (#211).
- **Start the off-site list** from the citation log, and hand it to the marketing work (#213).

---

## Not doing, and why

| Method | Why not |
| --- | --- |
| A paid AEO tracker | 144 USD a month for the cheapest plan of the vendor read for this plan, against a budget of 0 USD. At LingoBlack's size, 100 hand-run answers a month is enough to see the trend |
| Running the prompts through the vendors' APIs | API calls cost money, and an API answer isn't guaranteed to match what a person sees in the app |
| `llms.txt` | No engine's documentation asks for it, and Google says no "AI text files" are needed. Revisit only if the Worker counts real requests for it |
| Cloudflare Markdown for Agents | Pro plan and up, and it converts served HTML, which for LingoBlack is an empty shell |
| Special schema or an FAQ markup "for AI" | Google: "no special schema.org markup you need to add". The structured data in [seo.md](./seo.md) stays as planned |
| Chunking, keyword stuffing, or rewriting pages for a model | Google says neither is needed, and stuffing scored below the baseline in the GEO experiment |
| Seeded mentions, paid listicle spots, fake reviews | Against [marketing.md](./marketing.md), the FTC rule cited there, and Google's own guidance |
| Testing by country, and share of voice against every competitor | A full-size team's job. One country, one language, and "who was recommended" in the log cover it for now |
| Blocking AI crawlers | The opposite of the goal |
| Testing with coding agents | That part of the checklist is for developer tools. LingoBlack is a consumer app |
| An MCP server or a public API for agents | Maybe later. Nothing suggests a learner's assistant would use one today |

---

## Limits and dependencies

- **#212 comes first.** `robots.txt`, real 404s, the sitemap, the metadata, the honest landing page and the five new pages all live there. This plan has little to stand on without them.
- **Phase 3 (rendering, decided in #178).** Until public pages arrive as HTML, an AI crawler reads titles and descriptions at best.
- **The domain and the brand.** Search for Agents, AI Crawl Control and every off-site step waited on them. Both are settled since 2026-11-29 (#215), so those are owner steps in Stage 4 now.
- **Invite-only sign-up (#191).** The goal during the beta is accuracy, not recommendations.
- **Answers vary.** The same prompt gives different answers on different days, accounts and countries. The log is a sample of 100, not a measurement.
- **Free apps aren't the whole product.** A paid tier may use a different model or search more. The log records what a free user sees.
- **The evidence is thin.** One controlled experiment, from 2024, on a simulated engine. The citation studies come from companies that sell AEO tools. Engines change without notice.
- **Two facts were not verified at their source.** OpenAI's statement that ChatGPT adds `utm_source=chatgpt.com` to links was read in a search preview of its FAQ, because the page itself returned a different article. One citation study (Peec AI, via Search Engine Land) refused the fetch and is not used.
- **Cloudflare's feature is a beta** announced three days before this plan was written. Its limits and prices may change.

---

## Open questions

| Question | How it gets answered |
| --- | --- |
| What do the five engines say about LingoBlack today? | Stage 0 |
| Does "LingoBlack" mean something else to an answer engine? | Stage 0, with the search check in #212 |
| Do the AI crawlers run JavaScript? | Not stated by any of them. The Worker's counts will show whether they fetch `/api/catalog` after a course page, which only happens if they do. A first sign, 2026-12-31: AI Crawl Control says the app's JavaScript file is the path crawled most, and that epochal's crawlers took 5.28 MB of JavaScript in 7 days. Fetching the file is not proof of running it |
| Does anything request `/llms.txt` or `/.well-known/search`? | Stage 2 counts |
| Does Search for Agents work on a Worker's custom domain, and does its rendered mode read the app? | Not tried. Search for Agents stays off (decided 2026-12-31, Stage 4) |
| Can the search endpoint be rate limited, and what happens past 1,000 queries on the Free plan? | Read on 2026-12-31. Rate limiting: the how-to says requests to the endpoint stay subject to the zone's WAF, and the Free zone has one rate limiting rule, unused. It limits one address over a short time. It is not a cap for the month. Past 1,000 queries: the pricing page says usage beyond the included amounts "is billed" (0.75 USD per 1,000 semantic queries), and billing began on 2026-12-01. Nothing says a free account is stopped and not billed. That is why the switch is still off |
| Do the `agent:*` meta tags reach a page served by a Worker? | Not tried, for the same reason. The live pages carry none |
| Which report does Search Console show for AI features? | Answered 2026-12-23: the Generative AI performance report, for clicks, impressions and CTR, and the Insights report for query groups and impression share ([Google](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights), 2026-12-01). What they show for LingoBlack is recorded in #214 |
| Verify the owner's X profile in Search Console, as a platform property? | Decided 2026-12-23: yes. The owner added it the same day, and Search Console shows him as its verified owner. It shows how the X posts do in Google, not on X, and had no data yet that day. Google's own screen asks only for basic profile info, like the username and follower count. What X's login grants is not recorded, and Google's help pages don't say ([help page](https://support.google.com/webmasters/answer/34592), read 2026-12-23) |
| Allow the training crawlers? | Answered 2026-12-23: yes |
| How long do engines take to pick up a change? | The log, over several months. Only OpenAI gives a figure, and only for `robots.txt` (about 24 hours) |

---

## Sources

Read on 2026-11-28. The crawler pages were read again on 2026-12-23 for the list in `apps/gate/src/agents.ts`, with Google's [user-triggered fetchers](https://developers.google.com/search/docs/crawling-indexing/google-user-triggered-fetchers) and Bing's [bingbot user agent post](https://blogs.bing.com/webmaster/april-2022/Announcing-user-agent-change-for-Bing-crawler-bingbot).

- Google Search Central: [Optimizing your website for generative AI features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [AI features and your website](https://developers.google.com/search/docs/appearance/ai-features), [common crawlers](https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers)
- Google Search Console, read on 2026-12-23: [clicks, query groups and impression share](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights) (2026-12-01), [the generative AI performance reports](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports) (2026-06-03, updated 2026-08-31), help pages on [the generative AI report](https://support.google.com/webmasters/answer/16984139), [the Insights report](https://support.google.com/webmasters/answer/16308503), [platform properties](https://support.google.com/webmasters/answer/17148418) and [adding a property](https://support.google.com/webmasters/answer/34592)
- Crawler documentation: [OpenAI](https://developers.openai.com/api/docs/bots), [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler), [Perplexity](https://docs.perplexity.ai/guides/bots), [Anthropic's subprocessors](https://trust.anthropic.com/subprocessors), [OpenAI publishers and developers FAQ](https://help.openai.com/en/articles/12627856-publishers-and-developers-faq) (search preview only)
- Bing: [AI Performance in Bing Webmaster Tools](https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview)
- Cloudflare: [Search for Agents changelog](https://developers.cloudflare.com/changelog/post/2026-11-25-search-for-agents/), [blog post](https://blog.cloudflare.com/search-for-agents), [how-to](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/), [website data source](https://developers.cloudflare.com/ai-search/configuration/data-source/website/), [AI Search limits and pricing](https://developers.cloudflare.com/ai-search/platform/limits-pricing/), [AI Crawl Control](https://developers.cloudflare.com/ai-crawl-control/), [AI crawler and agent access policies](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/), [managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/), [Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/), [single-page application routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Research: [GEO: Generative Engine Optimization](https://arxiv.org/abs/2311.09735) (Aggarwal et al., KDD 2024), [Pew Research Center on AI summaries and clicks](https://www.pewresearch.org/short-reads/2025/07/22/google-users-are-less-likely-to-click-on-links-when-an-ai-summary-appears-in-the-results/) (2025)
- Vendor studies: [Semrush, the most-cited domains in AI](https://www.semrush.com/blog/most-cited-domains-ai/) (2025), [Ahrefs, AI Overview brand visibility factors](https://ahrefs.com/blog/ai-overview-brand-correlation/) (2025)
- Jam: [the post](https://x.com/spreadjam/status/2126441489412808894), [site](https://www.spreadjam.com/), [pricing](https://www.spreadjam.com/pricing), [docs](https://docs.spreadjam.com/), [concepts](https://docs.spreadjam.com/get-started/concepts.md), [prompts](https://docs.spreadjam.com/tracking/prompts.md), [plans and credits](https://docs.spreadjam.com/billing/plans-and-credits.md)
- Measured by hand on 2026-11-28: production responses with `curl`, as ten crawler user agents, and for `/.well-known/search`, `/llms.txt`, `/api/catalog` and `Accept: text/markdown`
