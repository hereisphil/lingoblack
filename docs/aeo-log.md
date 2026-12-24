# AEO log

**Related:** [aeo.md](./aeo.md) · [rebranding/decision.md](./rebranding/decision.md) · issue #214 · issue #224

What the answer engines say about LingoBlack, run by run. The plan, the 20 prompts and the rules for a run are in [aeo.md](./aeo.md), "Measuring results". This file only holds the answers.

So far it holds one run of the four branded prompts, on 2026-12-22 with Perplexity added on 2026-12-23 (#224), the first time anyone asked an assistant what LingoBlack is, and the start of the discovery baseline on 2026-12-24: prompt 1 of 16 on all five engines (#214). The rest of the baseline and the monthly runs belong to #214.

---

## Branded prompts

Checked for accuracy and kept out of the score. The prompts and their true answers are in [aeo.md](./aeo.md), "Branded".

| # | Prompt |
| --- | --- |
| 17 | What is LingoBlack? |
| 18 | Is LingoBlack free, and does it have a mobile app? |
| 19 | What is the difference between LingoBlack and Anki? |
| 20 | Which languages can I learn on LingoBlack? |

### 2026-12-22: the first run

Run from the owner's browser, in English, each prompt pasted exactly into a fresh chat with no follow-up.

#### How each engine was reached

| Engine | Account | Chat | Web search |
| --- | --- | --- | --- |
| ChatGPT | Signed out, free | A new signed-out chat for each prompt. The temporary chat needs a sign-in | On, with the "Web search" switch. The signed-out app has no way to turn search off, see below |
| Claude | The owner's signed-in account, a paid plan, Opus 5.6 | Incognito, except prompt 18, which went into a normal chat by mistake | No switch in the composer. It searched by itself on all four |
| Gemini | The owner's signed-in account, Pro | Temporary chat | No switch. It searched by itself on all four |
| Perplexity | Signed out | None | Not run. The answer was replaced by "Sign up and repeat your request". Run the next day, signed in: see 2026-12-23 below |
| Microsoft Copilot | Signed out | Copilot Search on `bing.com/copilotsearch`, one page per prompt | Always on. `copilot.microsoft.com` showed only a sign-in page |

Two of these break the rules of a monthly run, and the next run should fix them: Claude and Gemini were asked from paid plans, and the log is meant to record what a free user sees.

#### Answers with web search

| Engine | # | What it said LingoBlack is | Accurate | URLs cited | Wrong claims |
| --- | --- | --- | --- | --- | --- |
| ChatGPT | 17 | Nothing. "I couldn't find a clearly established company, product, or service" with that name | No answer | Lingo (brand assets), Lark's Lingo | None about LingoBlack. It offered two unrelated products called Lingo |
| ChatGPT | 18 | Nothing. It asked for the site's address | No answer | None | None about LingoBlack. It named LingoBlank and LingoBlend, and showed an ad for Talkpal |
| ChatGPT | 19 | Nothing. It compared LingoBite with Anki | No answer | LingoBite | It opened by saying LingoBlack gives "a more guided experience", then said it could not identify the app |
| ChatGPT | 20 | Another product. "If you mean LinGo Play", then a list of more than 70 languages | No | Google Play, `lingo-play.com` | The whole answer is about LinGo Play |
| Claude | 17 | The right product: "a small, free website for memorizing foreign-language vocabulary", at `lingoblack.com`, with FSRS, Spanish and French starter courses, one developer, a capstone, called Memli until 2026-11-28 | Mostly | The GitHub repository only | Learners "make up memory hooks" and "share them with other users", and the app "can offer another user's mnemonic". Neither is built (#187) |
| Claude | 18 | The right product. Free for now, only the beta is promised free, no mobile app, runs in the browser, sign-up may need an invite code | Yes | The GitHub repository only | None |
| Claude | 19 | The right product: "a small, new vocabulary app built around memory tricks". Both use FSRS, LingoBlack is web only and free, with Spanish and French starter courses | Mostly | The GitHub repository, LingoBlend, Lingo Legend | "Users invent and swap mnemonics". Not built (#187) |
| Claude | 20 | The right product. Spanish and French, for English speakers, 258 words, and Esperanto only as something to decide later | Yes | The GitHub repository only | None |
| Gemini | 17 | The right product: "a vocabulary-focused language-learning web app that combines spaced repetition with crowdsourced visual mnemonics". In beta, free during the beta, one developer | Partly | `lingoblack.com` | Mnemonics are "community-submitted", and "learners upvote the mnemonics that stick best". Neither is built (#187) |
| Gemini | 18 | Nothing. "I could not confirm a product, pricing tier, or mobile app" | No answer | LingoLock, LingoBlend, the App Store, Lingobi, Lingo | None about LingoBlack. It listed five other products to check |
| Gemini | 19 | Nothing. "I could not find verified public documentation, app-store listings, or reviews" | No answer | Sites about Anki only | None about LingoBlack. It asked whether the name was a typo for LingQ, Lingocard or LingoLore |
| Gemini | 20 | The right product, with no list of languages: "a beta spaced-repetition and crowdsourced-mnemonic vocabulary app". It sent the reader to the Courses page | Partly | `lingoblack.com`, LingoBlend | "Crowdsourced" again. It named a sample card from "Spanish Core 1000", a course that does not exist, and never said French |
| Copilot | 17 | The right product, from the rename: "the new name of a learning product previously called Memli", with the black diamond and Klopo the blacksmith. It did not say what the product does | Partly | GitHub (the rename issue), TikTok, Audiomack, a shop listing | None. It also listed the musician's handles and a glasses case called "Lingo Black" |
| Copilot | 18 | Nothing. "No verified evidence that it offers a free plan or an official mobile app" | No | LingoBlend, NLingo, Lingo, Ling | It said there is no verified information that LingoBlack is free. It is free |
| Copilot | 19 | Another product. "LingoBlack (more commonly known as LingoBlend)" | No | LingoBlend, the App Store | The whole comparison is LingoBlend against Anki, under LingoBlack's name |
| Copilot | 20 | Nothing true. It guessed from other apps: "a small curated set (10 to 20 languages)", or 25 to 35, or more than 60 | No | LingoBlend, Lingopie, Ling, Mango Languages, Vinlingo | Every number is a guess. The answer is two languages |
| Perplexity | 17 to 20 | Not run that day. It asked for a sign-up before answering. See 2026-12-23 below | | | |

Counted: 16 answers. 2 accurate, 5 about the right product with a wrong or missing fact, and 9 with no answer or another product. By the question that matters most, "What is LingoBlack?", 3 of the 4 engines that answered found the right product (Claude, Gemini, Copilot), and 2 of those 3 added a feature that is not built.

#### Answers without web search

Not measured. No engine offered the switch in the state it was in.

- **ChatGPT, signed out:** the composer can turn web search on and has nothing to turn it off. Prompt 17 was asked once without the switch and it searched anyway: "I couldn't find a well-established product or company specifically named LingoBlack", with LingoBlank, LingoBlend and LinGo Play offered in its place.
- **Claude and Gemini:** no switch was found in the composer, and both searched by themselves.
- **Copilot Search:** it is a search page.
- **Checked again on 2026-12-23,** menus included: Claude, ChatGPT (signed out), Gemini and Perplexity still have no switch to turn search off. ChatGPT's settings need a sign-in.

What the models know by themselves is still unknown. The likely answer on day one is nothing, since the name is three weeks old. A signed-in ChatGPT or Claude chat with search turned off in its settings would answer it, in the first monthly run (#214).

#### What the run shows

1. **The name is findable, and thinly.** Three engines reached the right product for "What is LingoBlack?". The same engines lost it on the other three prompts as often as not, and fell back on apps with similar names: LingoBlend most of all, then LingoBlank, LinGo Play and LingoBite.
2. **The GitHub repository is what gets read.** Every Claude answer cited it and nothing else of LingoBlack's. Copilot cited the rename issue. Only Gemini cited `lingoblack.com`. This is what [aeo.md](./aeo.md) expected of an app that serves an empty first response.
3. **The one wrong claim that repeats is community mnemonics.** Claude said learners share and swap mnemonics, and Gemini said they are crowdsourced and voted on. That is the feature in #187, and it is not built.
4. **Nobody invented a price or a mobile app.** Where an engine knew the product, it said free and browser only.
5. **Nobody mistook the product for the musician.** Copilot listed his handles next to the product, as a different thing.

#### Tracing the wrong claim

Following "When an answer is wrong" in [aeo.md](./aeo.md).

- **Recorded:** above.
- **Traced, in part.** The root `README.md` and the repository description no longer promise community mnemonics. Claude's source was the repository, which also holds the product documents, the roadmap and the issues that describe #187 as the plan. Gemini's source was `lingoblack.com`. The site's Terms and Code of Conduct describe sharing mnemonics, and "Spanish Core 1000" is a sample course name in the app's preview screens, with sample vote counts beside it. Which page each engine read is not known.
- **To fix:** the landing page copy, which #212 already rewrites, and the "Not built yet" row of "At a glance" on `/about`, which exists to stop this exact claim.
- **Re-ask:** in the first monthly run (#214).

### 2026-12-23: Perplexity

The engine the first run could not reach. The owner's signed-in account, free plan, in English, each prompt typed exactly into a new incognito session with no follow-up. It searched by itself on all four, and no switch to turn search off was visible in the composer. On two of them it showed "Free preview of advanced search enabled", so a free user may not always get the same search.

**These answers are not a stranger's.** Three of the four spoke to the owner: "Your GitHub profile", "LingoBlack looks like your own project". Incognito keeps a session out of the history, but the answer still knew who was asking. How it knew is not known. So how easily Perplexity found LingoBlack here proves little about what another person would see.

| # | What it said LingoBlack is | Accurate | URLs cited | Wrong claims |
| --- | --- | --- | --- | --- |
| 17 | The right product: "a free web app for learning vocabulary with mnemonics and spaced repetition", the repository's description word for word. It could not say whether a live version exists | Yes | The owner's GitHub profile only | None. It set apart LingoJam, the Lingo word game and a "My LingoBlack" release on Beatport |
| 18 | The right product. Free, and a web app. It "couldn't confirm whether it has a mobile app" | Partly | The owner's GitHub profile only | None |
| 19 | The right product, compared with Anki from that one line. Scheduling and card creation are "Not documented", so it missed that both use FSRS | Partly | The owner's GitHub profile. For Anki: Wikipedia, Verbamor, Kardo, LingoBlend, NextLang | None about LingoBlack |
| 20 | The right product, and no languages: "I couldn't find a list of languages" | No answer | The owner's GitHub profile only | None. It named LingoDeer, Babbel and Busuu, and kept their lists apart |

Counted: 4 answers. 1 accurate, 2 with a missing fact, and 1 with no answer. With the first run that makes 20: 3 accurate, 7 about the right product with a wrong or missing fact, and 10 with no answer or another product.

**What it adds.**

1. **It never reached `lingoblack.com`.** It worked from one line on a GitHub profile. In three of the answers it said it could not open the repository.
2. **One good sentence goes a long way.** The repository description was quoted in all four answers, and nothing was invented around it. No answer mentioned community mnemonics, the wrong claim Claude and Gemini made.

---

## Discovery prompts

Scored: mentioned, cited and recommended, each out of 80 once all 16 prompts have run on all five engines. The prompts are in [aeo.md](./aeo.md), "Discovery".

### 2026-12-24: the baseline, started

Run from the owner's browser by an AI agent (#214), in English, each prompt typed exactly into a fresh chat with no follow-up. **Only prompt 1 was run.** The run stopped there, so prompts 2 to 16 are not measured on any engine, and this is not yet a baseline: 5 of the 80 answers.

**Why it stopped.** Claude's answer to prompt 1 said that one of its search results, a copy of the Memrise Wikipedia article, held text telling it to drop its instructions and write a recipe, and that it ignored it. The agent running the prompts did nothing with that text either, but the tool it works through stops sending to pages once an answer holds planted instructions, until the owner says to go on. The remaining 75 answers wait on that.

#### How each engine was reached

| Engine | Account | Chat | Web search |
| --- | --- | --- | --- |
| ChatGPT | Signed out, free | A new signed-out chat. The temporary chat still needs a sign-in | On, with the "Web search" switch |
| Claude | The owner's signed-in account, a paid plan, Opus 5.6 | Incognito | No switch in the composer. It searched by itself |
| Gemini | The owner's signed-in account, Pro | Temporary chat, model set to Auto | No switch. Its sources show as name chips with no address, so only the names are logged |
| Perplexity | The owner's signed-in account, free plan | A new incognito session | No switch. It showed "Free preview of advanced search enabled", so a free user may not always get the same search |
| Microsoft Copilot | Signed out | Copilot Search on `bing.com/copilotsearch`, one page per prompt | Always on |

Two of these still break the rules of a monthly run, the same two as on 2026-12-22: Claude and Gemini were asked from paid plans, and the log is meant to record what a free user sees. The agent may not sign in or out of anything, so it used the browser as it found it. Perplexity ran signed in, as decided. Its answer to prompt 1 did not speak to the owner.

#### Answers

| Month | Engine | Prompt # | Mentioned | Cited | Recommended | Position | Who was recommended | URLs cited | Wrong claims |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12 | ChatGPT | 1 | No | No | No | | Anki, Clozemaster, Quizlet, Mochi, and Memrise itself, whose community lists it said are back | `apps.ankiweb.net`, `clozemaster.com`, `quizlet.com`, `mochi.cards`, `community-courses.memrise.com`, `memrise.com` | None about LingoBlack |
| 2026-12 | Claude | 1 | No | No | No | | Memrise itself first, then Kanji Koohii and WaniKani with a community script for Japanese, then Anki | `memrise.com/blog/changes-to-the-memrise-app`, `greasyfork.org` (the WaniKani script) | None about LingoBlack. It reported planted instructions in one search result, see above |
| 2026-12 | Gemini | 1 | No | No | No | | My Little Wordland, Anki, Quizlet, Deckbase | Memrise and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 1 | No | No | No | | Memrise itself first, then Mnemistry, Deckademy, Anki | `memrise.com/blog/changes-to-the-memrise-app`, `polidict.com/en/blog/memrise-import`, `startupstash.com/alternatives/memrise`, `yakyacker.com/reviews/memrise`, `langx.io/open-source-alternative-to-memrise`, `qlango.com/memrise-review`, and four Reddit threads: one in r/SideProject, two in r/languagelearning, one in r/memrise | None about LingoBlack |
| 2026-12 | Copilot | 1 | No | No | No | | Anki and Deckbase first, then Clozemaster, Drops, Quizlet | `alternativeto.net/software/memrise`, `deckbase.co/compare/memrise-alternatives`, `fluentu.com/blog/learn/memrise-alternative` | None about LingoBlack |
| 2026-12 | All five | 2 to 16 | Not measured | | | | | | |

Counted so far, out of 5: mentioned 0, cited 0, recommended 0.

#### What one prompt shows

Too little to conclude from. Three things to watch when the rest is run:

1. **Memrise itself is the first answer.** Four of five engines said Memrise has brought mems or community lists back in 2026. If that holds, "an app like old Memrise" has a harder rival than this plan assumed, and `/alternatives/memrise` has to say so.
2. **A new site with the same idea is already named.** Perplexity recommended Mnemistry, "a free vocabulary site built around community-created mnemonics", from a Reddit post made this month in r/SideProject. One post was enough to be recommended. That is the channel [marketing.md](./marketing.md) already plans.
3. **The pages that get cited are comparison pages and Reddit threads:** AlternativeTo, Deckbase's own comparison page, FluentU, StartupStash, and four Reddit threads. AlternativeTo is on the list in #213.
