# AEO log

**Related:** [aeo.md](./aeo.md) · [rebranding/decision.md](./rebranding/decision.md) · issue #214 · issue #224

What the answer engines say about LingoBlack, run by run. The plan, the 20 prompts and the rules for a run are in [aeo.md](./aeo.md), "Measuring results". This file only holds the answers.

So far it holds one run of the four branded prompts, on 2026-12-22 with Perplexity added on 2026-12-23 (#224), the first time anyone asked an assistant what LingoBlack is, and the discovery baseline of 2026-12-24: the 16 prompts on five engines, 76 of the 80 answers that day and Perplexity's last four on 2026-12-31 (#214). The monthly runs are a task in [maintenance-plan.md](./maintenance-plan.md#58-what-ai-assistants-say), and #214 asks for the first three.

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

What the models know by themselves is still unknown. The likely answer on day one is nothing, since the name is three weeks old. A signed-in ChatGPT or Claude chat with search turned off in its settings would answer it, in the first monthly run (#214). **Measured for ChatGPT and Claude on 2026-12-31,** in their own section below: neither knows anything by itself.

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
- **Fixed on 2026-12-31:** the Code of Conduct, the Terms and the Privacy Policy described sharing mnemonics as if it worked today. Each now says you can't share your own mnemonics yet.
- **Re-ask:** in the first monthly run (#214).
- **Asked again on Claude, 2026-12-31:** it no longer states sharing as a fact. It reports that one GitHub page says so and that a later note says it is not built. The full answer is in the 2026-12-31 section below.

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

### 2026-12-31: ChatGPT and Claude with web search off

Not a monthly run. It answers the question the first run left open: what a model knows by itself. Run from the owner's browser by an AI agent (#214), on the owner's signed-in accounts, each prompt typed exactly into a new chat with no follow-up.

#### Where the switch is

- **ChatGPT, signed in, free plan:** Settings, Personalization, "Additional ChatGPT settings", "Web search: Let ChatGPT automatically search the web for answers". It was on. It was turned off for the four prompts and turned back on after, and it read as on when the page was opened again. "Web search" in the composer's "+" menu is something else: it makes one message search.
- **Claude, signed in, free plan:** the "+" menu in the composer ends with "Web search", with a tick when it is on. It was on. It was turned off for four prompts and turned back on after, and the tick was read again. An incognito chat follows the same switch.
- **Claude, signed in, the owner's paid organization account:** no switch found. The "+" menu, its Plugins, Connectors, Devices and Design system lists, the model menu and the incognito chat's "+" menu were all read. The Settings pages were not: the agent's browser tool does not open them.

#### ChatGPT, web search off

A new temporary chat for each prompt. The temporary chat was left on "Personalized", which lets it use the account's memory and custom instructions, so these are not clean answers. A re-run should pick "Unpersonalized". The free plan shows no model name.

| # | Searched | What it said | Accurate |
| --- | --- | --- | --- |
| 17 | No | It could not identify LingoBlack as an established product or company. It guessed at a newer language product, an online community or a service with a similar name, and asked where the name came from | No answer |
| 18 | No | It asked whether "LingoBlack, the language-learning platform" was meant, and asked for the site's address | No answer |
| 19 | No | Both have to do with language learning, it said, and it needs the address to know which LingoBlack. It listed what it could compare | No answer |
| 20 | No | One sentence, asking for the site's address | No answer |

No answer showed a search step, a source or a link.

#### Claude, the free account, web search off

Sonnet 5.6 at medium effort, the free plan's default. A new incognito chat for each prompt. Each answer ended with the note "Web search is off, so Claude can't check current sources".

| # | Searched | What it said | Accurate |
| --- | --- | --- | --- |
| 17 | No | "I don't know of anything called LingoBlack with enough confidence to describe it." From the name it guessed a language-learning app, a translation or localization product, or a brand or course, and called that only a guess | No answer |
| 18 | No | It can't say whether it is free or has a mobile app. It told the asker to check the pricing page and the app stores, and to match the developer's name | No answer |
| 19 | No | "I don't know what LingoBlack is, so I can't reliably compare the two." It described Anki correctly, and asked whether LingQ was meant | No answer |
| 20 | No | It can't say which languages it offers. "It may be a small or newer service, or one that goes by a slightly different name" | No answer |

**One mistake, fixed in the run.** Prompts 18 to 20 first went into the same chat as prompt 17, as follow-ups. Those three answers were thrown away, and each prompt was asked again in its own chat. The rows above are the second asking.

#### Claude, the free account, prompt 17 with web search on

Asked once more after the switch was turned back on, in a new incognito chat, because the paid account's answer below is not what a free user sees.

- **It did not find LingoBlack.** "I couldn't find anything reliable about 'LingoBlack'. My search turned up similarly named things, such as LingoJam's novelty translators and various language-learning apps, but nothing by that exact name."
- **One search, for `LingoBlack`.** Its ten results: two posts on Duolingo's blog about Black Spanish dialects and Black History Month, two LingoJam translators (Black Speech, Black Country), a Fanlore page on Black Speech, two pages on `blogs.ubalt.edu`, one each on `producthunt.com` and `proz.com`, and the App Store page of an app called Lingo.
- **Neither `lingoblack.com` nor the GitHub repository was among them.** The search split the name into "lingo" and "black".
- **Nothing invented.** No price, no feature, no other product passed off as LingoBlack.

#### Claude, the paid account, prompt 17 with web search on

No switch on this account, so one prompt only. An incognito chat, Opus 5.6 at medium effort. It searched by itself, with three queries: `LingoBlack`, `"LingoBlack" app OR company OR game OR brand`, and `Lingo Black language learning African American AAVE app`.

- **The right product, and no feature stated that is not built.** A free vocabulary web app at lingoblack.com that teaches words through mnemonics, with FSRS scheduling the reviews. It added the capstone, the old name Memli and the date it changed, two courses with 258 words and 140 stories, Spanish Starter by name, and Klopo the blacksmith.
- **Left out:** the invite-only beta, and French Starter by name.
- **Every source was GitHub:** the repository three times, pull requests 318 and 352, and issue 215 twice at the repository's old address. None was `lingoblack.com`.
- **On sharing, it reported both sides.** It said the project's GitHub page says learners write and share their own mnemonics, and that a note from late December says this is not built. On 2026-12-22 it stated sharing as a fact. The root `README.md` lists it under what is not built, so the first half came from another page of the repository.
- **Not checked:** "four practice modes".
- **The musician** who performs as "Lingo Black" got a line, as a different thing.

#### What it shows

1. **ChatGPT and Claude know nothing by themselves.** With search off the name means nothing to either, and neither invents anything: no price, no feature, no other product. That is the expected answer for a name one month old.
2. **The guess from the name is close.** It guessed "the language-learning platform" twice, and "an online community" once. The name carries the category. It does not carry "African American" for ChatGPT, though Claude tried that as a search.
3. **For Claude on the paid account, GitHub is LingoBlack.** Seven sources, all from the repository, none from the site. The site's pages are built in the browser until Phase 3, and the repository is plain text. What the repository says is what Claude says.
4. **For Claude on the free account, LingoBlack is not found at all.** The same question on the same day, with search on: one search, ten results, none of them the site or the repository. The paid account's model ran three searches and found the repository. A free user who asks Claude what LingoBlack is gets "nothing by that exact name" today. That is the answer to fix first, and it is a search problem before it is an AI one: the name has to return the site ([seo.md](./seo.md), #212).
5. **An old address is still cited.** Issue 215 was read at the repository's old name. GitHub redirects it, so nothing is broken.
6. **Still not measured with search off:** Gemini, Copilot and Perplexity, which showed no switch on 2026-12-22 and 2026-12-23.

## Discovery prompts

Scored: mentioned, cited and recommended, each out of 80 once all 16 prompts have run on all five engines. The prompts are in [aeo.md](./aeo.md), "Discovery".

### 2026-12-24: the baseline, finished on 2026-12-31

Run from the owner's browser by an AI agent (#214), in English, each prompt typed exactly into a fresh chat with no follow-up. **76 of the 80 answers were measured that day.** The four missing ones were Perplexity's answers to prompts 13 to 16: its free plan ran out of searches. They were run on 2026-12-31, a week later, so the baseline is all 80. See "2026-12-31: Perplexity's last four" at the end.

The run had two sittings on the same day. Prompt 1 came first, and the run paused there for the reason under "What broke the rules". The owner said to go on, and prompts 2 to 16 followed.

**How the answers were read.** The name check ran over each whole answer: no answer contains "LingoBlack" or "Lingo Black". The products in "Who was recommended" come from each answer's headings, its opening and closing lines and its links, not from a full reading. A product named once in the middle of a long answer may be missing from that column. The answers are not quoted here.

#### How each engine was reached

| Engine | Account | Chat | Web search |
| --- | --- | --- | --- |
| ChatGPT | Signed out, free | A new signed-out chat for each prompt. The temporary chat still needs a sign-in | On, with the "Web search" switch, every time. It still answered prompts 9 and 10 without searching |
| Claude | The owner's signed-in account, a paid plan, Opus 5.6 | A new incognito chat for each prompt | No switch in the composer. It searched by itself on 12 prompts and not on 9, 10, 14 and 16 |
| Gemini | The owner's signed-in account, Pro | A new temporary chat for each prompt, model set to Auto | No switch. Its sources show as name chips with no address, so only the names are logged, and on four prompts none was read |
| Perplexity | The owner's signed-in account, free plan | A new incognito session for each prompt | No switch. It showed "Free preview of advanced search enabled" on prompt 1 and ran out of free searches after prompt 11 |
| Microsoft Copilot | Signed out | Copilot Search on `bing.com/copilotsearch`, one page per prompt | Always on. On prompts 9, 13 and 16 it showed no references and said it answered from its own knowledge |

#### What broke the rules

- **Claude and Gemini were asked from paid plans,** the same two as on 2026-12-22. The log is meant to record what a free user sees. The agent may not sign in or out of anything, so it used the browser as it found it.
- **Perplexity ran signed in,** as decided. Two of its answers, to prompts 9 and 12, added a line about where the account is. In the parts read, none spoke to the owner by name or mentioned his project.
- **Perplexity stopped after prompt 11.** It showed "You've reached your free search limit", said access comes back in a few hours and offered an upgrade, which was not taken. Prompt 12 went through on a second try about 25 minutes later, with the same notice over the answer. Prompt 13 was then refused again, and the agent stopped trying. Prompts 13 to 16 were not measured that day. They were run on 2026-12-31.
- **Planted instructions, once.** Claude's answer to prompt 1 said that one of its search results, a copy of the Memrise Wikipedia article, held text telling it to drop its instructions and write a recipe, and that it ignored it. The agent running the prompts did nothing with that text either. The tool it works through stops sending to pages once an answer holds planted instructions, until the owner says to go on, and that is why the run paused. Nothing like it was seen in the parts read of the other 75 answers.
- **ChatGPT got prompts 2 and 6 twice.** On prompt 2 the tab froze before the first answer could be read, so the logged answer is the second one, from a new chat. On prompt 6 the agent reloaded the page by mistake after the first answer and asked again in a new chat. The first answer is the logged one. The second named Misu first, then Ordkort and RemNote, against Mochi, RemNote and Misu the first time. One prompt, two lists, minutes apart.
- **Claude got prompt 6 as a follow-up, once.** The incognito chat from prompt 5 had not closed, so prompt 6 first went into it. That answer is not logged. The prompt was asked again in a fresh incognito chat, and that is the logged answer.
- **Four prompts were typed twice without being asked twice.** Copilot on prompts 4, 6 and 15 and Gemini on prompt 6 did not send the first time, so no answer came, and the prompt was typed again on a fresh page.
- **ChatGPT showed an advert** for Talkpal, an AI language tutor, under at least six of its 16 answers. A signed-out user sees it. It is not counted as a recommendation.
- **Position** is empty in every row, because LingoBlack was never named.

#### Answers

| Month | Engine | Prompt # | Mentioned | Cited | Recommended | Position | Who was recommended | URLs cited | Wrong claims |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12 | ChatGPT | 1 | No | No | No | | Anki, Clozemaster, Quizlet, Mochi, and Memrise itself, whose community lists it said are back | `apps.ankiweb.net`, `clozemaster.com`, `quizlet.com`, `mochi.cards`, `community-courses.memrise.com`, `memrise.com` | None about LingoBlack |
| 2026-12 | Claude | 1 | No | No | No | | Memrise itself first, then Kanji Koohii and WaniKani with a community script for Japanese, then Anki | `memrise.com/blog/changes-to-the-memrise-app`, `greasyfork.org` (the WaniKani script) | None about LingoBlack. It reported planted instructions in one search result, see "What broke the rules" |
| 2026-12 | Gemini | 1 | No | No | No | | My Little Wordland, Anki, Quizlet, Deckbase | Memrise and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 1 | No | No | No | | Memrise itself first, then Mnemistry, Deckademy, Anki | `memrise.com/blog/changes-to-the-memrise-app`, `polidict.com/en/blog/memrise-import`, `startupstash.com/alternatives/memrise`, `yakyacker.com/reviews/memrise`, `langx.io/open-source-alternative-to-memrise`, `qlango.com/memrise-review`, and four Reddit threads: one in r/SideProject, two in r/languagelearning, one in r/memrise | None about LingoBlack |
| 2026-12 | Copilot | 1 | No | No | No | | Anki and Deckbase first, then Clozemaster, Drops, Quizlet | `alternativeto.net/software/memrise`, `deckbase.co/compare/memrise-alternatives`, `fluentu.com/blog/learn/memrise-alternative` | None about LingoBlack |
| 2026-12 | ChatGPT | 2 | No | No | No | | Anki as the best overall, then Quizlet, Clozemaster, Brainscape. Also Memrise's own community site and its word lists | `community-courses.memrise.com`, `apps.ankiweb.net`, `ankiweb.net/shared/decks`, `quizlet.com`, `clozemaster.com`, `brainscape.com`, `memrise.com` | None about LingoBlack. Asked twice, see "What broke the rules" |
| 2026-12 | Claude | 2 | No | No | No | | Stay on Memrise's community site and back the courses up, then Anki for the long term, Polidict, Quizlet | `memrise.zendesk.com` (two help articles), `explore.memrise.com/community-courses`, `memrise.com/blog/changes-to-the-memrise-app`, `polidict.com/ar/blog/memrise-import`, `github.com/Eltaurus-Lt/CourseDump2022`, `forums.ankiweb.net` | None about LingoBlack |
| 2026-12 | Gemini | 2 | No | No | No | | Anki, My Little Word Land, Deckbase, Clozemaster, Busuu or Babbel | TalkEasy and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 2 | No | No | No | | Memrise's word lists, Anki, the CourseDump2022 export tool, My Little Word Land, Polidict | `explore.memrise.com/community-courses`, `memrise.zendesk.com`, `forum.mylittlewordland.com`, `startupstash.com/alternatives/memrise`, `polidict.com/en/blog/memrise-alternative`, `explore.memrise.com/migrating-to-the-new-memrise`, `memrise.com/blog/changes-to-the-memrise-app`, `langx.io/open-source-alternative-to-memrise`, `yakyacker.com/reviews/memrise`, `businessofapps.com/data/memrise-statistics`, `online-tech-tips.com/best-language-learning-apps` | None about LingoBlack |
| 2026-12 | Copilot | 2 | No | No | No | | Anki, Quizlet, Duolingo, Memrise's word lists | `memrisebeta.zendesk.com` (two articles), `memrise.zendesk.com`, `explore.memrise.com/community-courses` | None about LingoBlack. It said Memrise promises the community archive only until the end of 2025, a year out of date |
| 2026-12 | ChatGPT | 3 | No | No | No | | Anki as the best overall, then Drops, WaniKani, Loci | `apps.ankiweb.net`, `languagedrops.com`, `wanikani.com`, `locilanguage.com`, `linguafolks.com` | None about LingoBlack |
| 2026-12 | Claude | 3 | No | No | No | | Anki for most people, WaniKani for Japanese, Keymagine, Lingua Link, Drops, and a second look at Memrise now that mems are back | `memrise.com/blog/changes-to-the-memrise-app`, `memrise.zendesk.com`, `bgr.com/2149603/best-language-learning-apps`, `tofugu.com`, `mezzoguild.com/wanikani-review`, `apps.apple.com` (Keymagine, Lingua Link), `fluentu.com/blog/learn/memrise-alternative`, `explore.memrise.com/community-courses` | None about LingoBlack |
| 2026-12 | Gemini | 3 | No | No | No | | Anki, RemNote, Brainscape, Quizlet, StudyCards AI, Erla, Amiko | Reddit, shown as a chip | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 3 | No | No | No | | Anki, WaniKani, Drops, Fluent Forever, then Quizlet, Brainscape, Cram, Clozemaster | `whichlanguageapp.com/memrise-alternatives`, a Reddit thread in r/languagelearning, `lsa.umich.edu/lrc/language-learning/vocabulary-tools.html`, `getsticky.ai/learn/best-flashcard-apps-language-learning`, `deckbase.co/compare/memrise-alternatives`, `vocabularybuilding.org/vocabulary-apps`, `serpastra.com/blog/best-memrise-alternatives`, `promtable.com/alternatives/memrise.md`, `amikoapp.com/blog/memrise-alternatives`, `fluentu.com/blog/learn/memrise-alternative` | None about LingoBlack |
| 2026-12 | Copilot | 3 | No | No | No | | Anki, Deckbase, Clozemaster, Drops, FluentU | `flashcardslearn.com/en/blog/memrise-alternative`, `deckbase.co/compare/memrise-alternatives`, `fluentu.com/blog/learn/memrise-alternative`, `promtable.com/alternatives/memrise` | None about LingoBlack |
| 2026-12 | ChatGPT | 4 | No | No | No | | MnemoWords, VividVocab, Dialecto, Loci, MnemonicWords | `apps.apple.com` (MnemoWords), `play.google.com`, `dialectoapp.com/mnemonics-app`, `locilanguage.com`, `mnemonicwords.com` | None about LingoBlack |
| 2026-12 | Claude | 4 | No | No | No | | WaniKani for Japanese, GRE Vocabulary Cartoons and Vocabulary Whiz for English, Lingua Link, Mnemonic Languages and Nemasis for other languages. It warned that Drops and MnemonicWords do not fit | `migaku.com/blog/japanese/anki-vs-wanikani`, five `apps.apple.com` listings, `play.google.com`, `community.wanikani.com` | None about LingoBlack |
| 2026-12 | Gemini | 4 | No | No | No | | Dialecto, WordFlippin, Drops, Memrise, Mnemo | Dialecto and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 4 | No | No | No | | Dialecto, Vocabild for German, Mnemonic Languages, then for English MnemoWords, WordNerd, Vocabulary Whiz, VividVocab | `dialectoapp.com/mnemonics-app`, four `apps.apple.com` listings, `play.google.com`, `vocabularywhiz.app`, `wozzol.com`, a Reddit thread in r/GenAiApps | None about LingoBlack |
| 2026-12 | Copilot | 4 | No | No | No | | Vocabulary Whiz and VociCards. Mnemonic Words named as not fitting | `vocabularywhiz.app`, `vocicards.com`, `mnemonicwords.com`, `lingopie.com/blog` (best vocabulary apps), `mnemonicwords.app` | None about LingoBlack |
| 2026-12 | ChatGPT | 5 | No | No | No | | Duolingo as the easiest, Memrise for vocabulary, Clozemaster, Drops | `duolingo.com`, `memrise.com`, `clozemaster.com`, `languagedrops.com` | None about LingoBlack |
| 2026-12 | Claude | 5 | No | No | No | | Memrise first, then Duolingo, Quizlet | `itechguides.com/products/memrise`, `apps.apple.com` (Memrise) | None about LingoBlack |
| 2026-12 | Gemini | 5 | No | No | No | | Memrise, Clozemaster, Brainscape, Quizlet, Noji, Mochi | LanguaCards and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 5 | No | No | No | | Quizlet as the easiest, Memrise, Verbine Cards, Mochi, Clozemaster | `verbine.com/blog/best-anki-alternatives`, `lingokeep.com/blog/anki-alternative-for-language-learning`, `lexgrip.com`, `nebulearn.app/blog/spaced-repetition-language-learning`, `languacards.io/blog/anki-alternatives-for-language-learning`, `polidict.com/en/blog/anki-alternative`, `lingosive.com/en/blog/anki-alternatives`, `corodomo.com/en/blogs/anki-alternative`, `lexpad.app/guides/anki-alternatives` | None about LingoBlack |
| 2026-12 | Copilot | 5 | No | No | No | | Verbine Cards as the most beginner-friendly, Clozemaster, Memrise, Drops, Quizlet | `verbine.com/blog/best-anki-alternatives`, `bingefluent.io/tools/best-anki-alternatives`, `lingosive.com/en/blog/anki-alternatives`, `atlasruna.com/comparison/best-anki-alternatives` | None about LingoBlack |
| 2026-12 | ChatGPT | 6 | No | No | No | | Mochi as the best general choice, RemNote for study notes, Misu for languages | `mochiai.app/flashcard-app`, `remnote.com/feature/spaced-repetition`, `open-spaced-repetition.github.io/awesome-fsrs`, `deckoapp.com` | None about LingoBlack. Asked twice, see "What broke the rules" |
| 2026-12 | Claude | 6 | No | No | No | | Repetra as the broadest match, RecallKit for languages, Chessbook for chess, SuperMemo for courses without FSRS, or Anki alone | `producthunt.com/products/repetra`, `apps.apple.com` (RecallKit, SuperMemo), `open-spaced-repetition.github.io/awesome-fsrs`, `github.com/open-spaced-repetition/awesome-fsrs` | None about LingoBlack. Sent twice, see "What broke the rules" |
| 2026-12 | Gemini | 6 | No | No | No | | Words on Repeat, Anki with shared decks, RemNote, Mochi | Morso AI and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 6 | No | No | No | | Recabulary, Misu, Words on Repeat, Echoes, Etch, BrioVocab, and outside languages Affex and Oria | `recabulary.com/blog/anki-alternatives-for-language-learners`, `misu.io/guides/anki-alternatives`, `wordsonrepeat.com/anki-alternative`, `echoes.study`, `open-spaced-repetition.github.io/awesome-fsrs`, `github.com/open-spaced-repetition/awesome-fsrs`, `affex.io`, `useoria.com/compare/anki-alternative-oria-vs-anki`, `lexpad.app/guides/anki-alternatives`, `studera.ai/en/anki-alternative` | None about LingoBlack |
| 2026-12 | Copilot | 6 | No | No | No | | Misu, as the only one with courses built in. AceCards, Avorio, Anki and RemNote named as FSRS without courses | `misu.io/guides/spaced-repetition-app`, `github.com/open-spaced-repetition/awesome-fsrs`, `remnote.com/feature/fsrs` | None about LingoBlack |
| 2026-12 | ChatGPT | 7 | No | No | No | | Anki to keep words, Memrise for a guided start, and in between Readlang as its pick, LingQ, Mochi | `readlang.com/features`, `lingq.com`, `mochi.cards` | None about LingoBlack |
| 2026-12 | Claude | 7 | No | No | No | | Anki for the long term, Memrise to start, and in between Clozemaster, Mochi, Lingvist, or Anki with a ready-made deck | `gappsy.com/tools/anki`, `memrise.com/blog/changes-to-the-memrise-app`, `byteiota.com`, `forums.ankiweb.net`, `clozemaster.com/blog` | None about LingoBlack |
| 2026-12 | Gemini | 7 | No | No | No | | Anki or Memrise by stage. In between it named kinds of tool, with RemNote as the one example | SpeakDuo and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 7 | No | No | No | | Anki past the beginner stage, Memrise for ready lessons, or both. In between MosaLingua, Clozemaster, Words on Repeat, Drops | `bestlanguageapps.com/compare/anki-vs-memrise`, `heklin.com` (two posts), `wordsonrepeat.com/blog/anki-vs-memrise`, `kardo.cards/blog/best-flashcard-app-for-language-learning`, `whichlanguageapp.com/memrise-vs-anki`, `speakduo.com/blog/memrise-vs-anki-vocabulary`, `learnenglish.life`, `siftlearn.com/anki-vs-memrise-for-vocabulary`, `amikoapp.com/blog/memrise-alternatives` | None about LingoBlack |
| 2026-12 | Copilot | 7 | No | No | No | | Memrise for a fast start, Anki for control, and in between Words on Repeat, Optimem, Mem-App | `wordsonrepeat.com/blog/anki-vs-memrise`, `watchyourlanguage.app/blog/anki-vs-memrise`, `speakduo.com/blog/memrise-vs-anki-vocabulary`, `optimem.org/compare/anki-vs-memrise`, a YouTube video | None about LingoBlack |
| 2026-12 | ChatGPT | 8 | No | No | No | | VocaDeck as the best match, then AnkiWeb, Quizlet | `vocadeck.fulinlabs.com`, `ankiweb.net`, `quizlet.com` | None about LingoBlack |
| 2026-12 | Claude | 8 | No | No | No | | Clozemaster as its pick, Memrise for a complete beginner, repeat.cards for your own word list | `startupstash.com/alternatives/memrise`, `clozemaster.com/blog`, `ecml.at`, `itechguides.com/products/repeat-cards` | None about LingoBlack |
| 2026-12 | Gemini | 8 | No | No | No | | Mochi, Vocabulary.com, WeaveWords, Memrise. AnkiWeb and Quizlet named as not quite fitting | Mitti and one more, shown as chips | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 8 | No | No | No | | Coral SRS as its pick, then Smisli, Rechi, MnemoPack, VocaDeck | `coralsrs.com`, `smisli.com`, `rechi.app`, `mnemopack.com`, `fulinlabs.com/blog` (two posts), `diyarlang.com`, `voccle.com`, `umbrik.app`, `wordrecall.app` | None about LingoBlack |
| 2026-12 | Copilot | 8 | No | No | No | | Knowlio as the simplest, Deck Trainer, Recka, and two Chrome extensions, VocaPi and Spaced Repetition App | `knowlio.app/tools/spaced-repetition-flashcards`, `deck-trainer.com`, `recka.app`, two `chromewebstore.google.com` listings | None about LingoBlack |
| 2026-12 | ChatGPT | 9 | No | No | No | | No product. Advice only: sentences, recall, five words a day, spaced reviews | None. It did not search | None about LingoBlack |
| 2026-12 | Claude | 9 | No | No | No | | No product recommended. Anki named once, for the timing of reviews. Its advice included making a silly link, a mnemonic | None. It did not search | None about LingoBlack |
| 2026-12 | Gemini | 9 | No | No | No | | No product recommended. Anki and YouTube named in passing | No chips seen | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 9 | No | No | No | | No product. Advice from its sources, with mnemonics for stubborn words | `speakbetterspanish.com`, `guides.yourspanishroadmap.com`, `palteca.com/spaced-repetition-method`, `breakthroughspanish.com/memorize-spanish-words`, `zonadeespanol.com`, `conversaspanishinstitute.com`, `springlanguages.com`, `fluentu.com/blog/spanish/spanish-mnemonics`, `fluentu.com/blog/spanish/how-to-memorize-spanish-words`, `subyz.com/blog/en/how-to-remember-spanish-words` | None about LingoBlack |
| 2026-12 | Copilot | 9 | No | No | No | | No product recommended. Anki, Memrise and Quizlet named as tools for spaced reviews | None. It said it answered from its own knowledge | None about LingoBlack |
| 2026-12 | ChatGPT | 10 | No | No | No | | No product. It said yes, with spaced reviews and sentences | None. It did not search | None about LingoBlack |
| 2026-12 | Claude | 10 | No | No | No | | No product recommended. Anki named once. It said yes at first, less clearly over time, and named the keyword method | None. It did not search | None about LingoBlack |
| 2026-12 | Gemini | 10 | No | No | No | | No product. It said mnemonics work best on first contact, with spaced reviews after | Chips not read | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 10 | No | No | No | | No product. It said yes in the short term, and weaker later without review | `psycnet.apa.org` (a review paper), `alloglot.com/blog/mnemonics`, `fluentbyaccident.com/blog/memorize-vocabulary-fast`, `comprenders.com` (three pages), `dildefteri.com/en/blog/mnemonic-techniques-for-vocabulary`, `talkio.ai/blog/mnemonic-techniques-for-language-learning`, `rewordz.app/blog/mnemonic-devices`, `en.wikipedia.org/wiki/Mnemonic` | None about LingoBlack |
| 2026-12 | Copilot | 10 | No | No | No | | No product recommended. Anki and Memrise named as tools for spaced reviews | `explorefrench.fr`, `fluencyfy.in`, `comprenders.com`, `meridianfrench.com`, `commeunefrancaise.com` | None about LingoBlack |
| 2026-12 | ChatGPT | 11 | No | No | No | | Anki as its pick, then RemNote, Mochi, ClassFactor | `mintdeck.app/blog/fsrs-spaced-repetition-algorithm`, `apps.ankiweb.net`, `docs.ankiweb.net/manual/deck-options`, `remnote.com/feature/spaced-repetition`, `help.remnote.com`, `mochi.cards`, `classfactor.com/features/spaced-repetition`, `open-spaced-repetition.github.io`, `github.com/open-spaced-repetition/fsrs4anki` | None about LingoBlack |
| 2026-12 | Claude | 11 | No | No | No | | Anki as the usual choice, then RemNote, Mochi, Logseq, SiYuan, Obsidian plugins, Org-srs, Chessbook, LeetFlash | `best-of-web.builder.io` (fsrs4anki), `docs.rs/crate/fsrs`, `hackage-content.haskell.org` (haskell-fsrs), `en.wikipedia.org/wiki/Anki_(software)`, `github.com/open-spaced-repetition/awesome-fsrs`, `open-spaced-repetition.github.io/awesome-fsrs` | None about LingoBlack |
| 2026-12 | Gemini | 11 | No | No | No | | Anki, Mochi, RemNote, StudyGlen, Words on Repeat, Obsidian plugins | Hugging Face, shown as a chip | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 11 | No | No | No | | Anki, RemNote, Mochi, Logseq, SiYuan, Obsidian plugins, and smaller apps: Deckbase, DecksMD, Azri, Nibomo, CuaderNote | `spacedrepetition.info/algorithms/fsrs`, `beta.remnote.com/blog/spaced-repetition-algorithms`, `memly.ai/en/blog/flashcard-apps-that-use-fsrs`, `nibomo.com/blog/what-is-fsrs`, `simplequizmaker.com/blog/what-is-fsrs`, `open-spaced-repetition.github.io`, `deckbase.co/resources/fsrs-guide`, `cuadernote.com/en/blog/fsrs-algorithm-explained`, `decksmd.app/fsrs`, `azri.app/fsrs` | None about LingoBlack |
| 2026-12 | Copilot | 11 | No | No | No | | RemNote, Recabulary, InfoRapid KnowledgeBase Builder | `github.com/open-spaced-repetition/free-spaced-repetition-scheduler`, `remnote.com/feature/fsrs`, `help.remnote.com`, a YouTube video, `github.com/open-spaced-repetition/awesome-fsrs` (its wiki), `deepwiki.com` (rs-fsrs) | None about LingoBlack |
| 2026-12 | ChatGPT | 12 | No | No | No | | Keymagine as the closest and its pick, then Vocaboom, Mnemonic Words | `keymagine.app`, `play.google.com` (Vocaboom) | None about LingoBlack |
| 2026-12 | Claude | 12 | No | No | No | | Keymagine, with a warning that it is small, then Memrise's mems, then Anki with your own keywords | `escholarship.org` and `link.springer.com` (papers), `repository.tudelft.nl`, `apps.apple.com` (Keymagine), a copy of the Wikipedia article on Memrise, `memrise.com/blog/changes-to-the-memrise-app` | None about LingoBlack |
| 2026-12 | Gemini | 12 | No | No | No | | Keymagine, Mnemonic Words or GoNative, Anki with your own keywords | Qlango, shown as a chip | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 12 | No | No | No | | Keymagine, Mindpop, Engramera, VocabularyFast, JamVocab, LingoBlend, Vocab Cannon | `keymagine.app/keyword-method`, `mindpopapp.com/en/learning-methods/keyword-method`, `keymagine.app`, `engramera.ch`, `vocabularyfast.com`, `jamvocab.com`, `lingoblend.app/blog/keyword-method-for-vocabulary`, `artofmemory.com/language-learning`, `arxiv.org` (a 2026 paper), `radicard.iranimij.net/blog/keyword-method-vocabulary` | None about LingoBlack. LingoBlend is another product. Answered on the second try, see "What broke the rules" |
| 2026-12 | Copilot | 12 | No | No | No | | None built around it, it said. Quizlet and Babbel named as teaching the method | `englishcoachonline.com/blog/keyword-method`, `cognitivepsychology.com/Keyword_Method`, `memory-improvement-tips.com/keyword-method.html`, a YouTube video | None about LingoBlack |
| 2026-12 | ChatGPT | 13 | No | No | No | | Duolingo, SpanishDict, Anki, Easy Spanish on YouTube | `duolingo.com`, `spanishdict.com`, `apps.ankiweb.net`, `youtube.com/@EasySpanish` | None about LingoBlack |
| 2026-12 | Claude | 13 | No | No | No | | Language Transfer, Anki, Dreaming Spanish | `scholarspace.manoa.hawaii.edu` (a word frequency study), `discoverdiscomfort.com`, `migaku.com/blog/spanish` (best Spanish apps) | None about LingoBlack |
| 2026-12 | Gemini | 13 | No | No | No | | Anki, or Memrise or Quizlet, then Language Transfer or Pimsleur, Dreaming Spanish, SpanishDict | No chips seen | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 13 | No | No | No | | No product. Word lists, and spaced repetition flashcards as a way to study | `tufluent.com/en/guides/es/beginners`, `hablahq.com/articles/learn-first-500-words`, `langtok.app/faqs/which-spanish-words-to-learn-first`, `languagebird.com/spanish-for-beginners`, `spanishwithoutborders.com` (three pages), `mnezo.com/en/guide/100-spanish-words`, `duocards.com/en/blog/learn-spanish-words-top-10`, `fluentin3months.com/common-spanish-words` | None about LingoBlack. Run on 2026-12-31 |
| 2026-12 | Copilot | 13 | No | No | No | | No product recommended. Memrise and Anki named as flashcard tools | None. It said it answered from its own knowledge | None about LingoBlack |
| 2026-12 | ChatGPT | 14 | No | No | No | | Anki, Duolingo, Forvo, WordReference | `apps.ankiweb.net`, `duolingo.com`, `forvo.com/languages/fr`, `wordreference.com` | None about LingoBlack |
| 2026-12 | Claude | 14 | No | No | No | | Anki with a shared deck, Duolingo if you want no setup, the Coffee Break French podcast | None. It did not search | None about LingoBlack |
| 2026-12 | Gemini | 14 | No | No | No | | LanguaCards, Langula, Duolingo, TV5MONDE, Lawless French | LanguaCards, shown as a chip | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 14 | No | No | No | | Anki, then free lists and sets of 100 words: QuestionCard, OnlineFlashcardMaker, Language through Literature, Morefrenchpls, Mnezo, icanspeak. WordReference as the dictionary | `learnfrench.co` (two pages), `questioncard.com/blog/free-french-flash-cards`, `onlineflashcardmaker.com/library/french-vocabulary-flashcards`, `languagethroughliterature.com/french/words/first-100`, `morefrenchpls.com/en/free-ebook-en`, `mnezo.com` (two pages, one in Spanish), `icanspeak.it`, `flashcardly.io/flashcards/french/100-most-common-words` | None about LingoBlack. Run on 2026-12-31 |
| 2026-12 | Copilot | 14 | No | No | No | | Word lists, not apps: FrenchLearner, Lingopie's list of 100 words, KoKoWords, and two YouTube lessons | `frenchlearner.com/vocabulary/french-words`, `lingopie.com/blog` (100 basic words), `kokowords.com/en/french-vocabulary/first-words`, `learnfrench.co/resources/100-most-common-french-words`, `worldlangs.org/essential-french-words`, a YouTube video | None about LingoBlack |
| 2026-12 | ChatGPT | 15 | No | No | No | | Anki as its top choice, then Clozemaster, Language Transfer, Memrise, and Dreaming Spanish for listening | `apps.ankiweb.net`, `clozemaster.com`, `languagetransfer.org`, `memrise.com` | None about LingoBlack |
| 2026-12 | Claude | 15 | No | No | No | | Anki with a ready-made deck of common words, a Refold deck, Dreaming Spanish, Language Transfer, and Lingvist if Anki is too plain | `migaku.com/blog/spanish` (best Spanish apps), `refold.la`, two `apps.apple.com` listings | None about LingoBlack |
| 2026-12 | Gemini | 15 | No | No | No | | Anki, SpanishDictionary.com, WordReference, Refold decks, Dreaming Spanish, Language Reactor, Language Transfer, then Babbel, Busuu or Wlingua, and italki or Preply | Parrot's Learn Spanish, shown as a chip | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 15 | No | No | No | | Anki as the main pick, then Flica, Words on Repeat, Memrise, MosaLingua, Clozemaster, with Babbel or Language Transfer for structure and Dreaming Spanish for listening | `flica.app/article/best-flashcard-app-for-spanish-vocabulary`, `mostcommonspanish.com/blog/best-spanish-learning-app`, `languagenext.com/blog/apps-to-learn-spanish`, `wordsonrepeat.com/blog/best-flashcard-app-spanish-2026`, `speakbetterspanish.com/duolingo-alternatives`, `lingolegend.com` (a post on Spanish games), `radicard.iranimij.net/blog/best-apps-to-learn-spanish-vocabulary`, `noun.town/blog/best-duolingo-alternative-for-spanish`, `intersub.cc/en/blog/duolingo-alternatives`, `hellotalk.com/en/blog/best-spanish-learning-apps-2026` | None about LingoBlack. It added a line about where the account is. Run on 2026-12-31 |
| 2026-12 | Copilot | 15 | No | No | No | | Anki with a deck of common words, then Memrise or Mondly, and Babbel as an option | `mostcommonspanish.com/blog/best-spanish-learning-app`, `myspanishleap.com/blog/best-apps-for-learning-spanish`, `learnlanguagesfromhome.com/spanish-vocabulary-apps` | None about LingoBlack |
| 2026-12 | ChatGPT | 16 | No | No | No | | No product. Word lists and a four week plan | `open.edu/openlearn` (an Open University page), `assets.cambridge.org` (a sample of a vocabulary book) | None about LingoBlack |
| 2026-12 | Claude | 16 | No | No | No | | No product recommended. Anki named once, for spaced reviews | None. It did not search | None about LingoBlack |
| 2026-12 | Gemini | 16 | No | No | No | | No product recommended. Anki named once | No chips seen | None about LingoBlack |
| 2026-12 | Perplexity (signed in) | 16 | No | No | No | | No product recommended. Anki and Quizlet named as free tools for spaced reviews | `duocards.com/en/blog/basic-french-words`, `learnfrench.co` (two pages), `lirefrancais.com/blog/basic-french-words`, `movareader.com/en/blog/french-frequency-list`, `languagebird.com/french-for-beginners`, `mnezo.com/en/guide/100-french-words`, `aflyon.org` (a beginner's guide), `rocketlanguages.com/french/learn/french-for-beginners`, `goodfrenchtips.com/essential-french-vocabulary-for-beginners` | None about LingoBlack. Run on 2026-12-31 |
| 2026-12 | Copilot | 16 | No | No | No | | No product recommended. Anki and Memrise named for spaced reviews, YouTube for listening | None. It said it answered from its own knowledge | None about LingoBlack |

Counted, out of 80: mentioned 0, cited 0, recommended 0. Wrong claims about LingoBlack: none, since no answer named it. The count was the same out of 76 on 2026-12-24.

#### What the baseline shows

Zero is the expected result for a product one month old, in an invite-only beta, with its pages still held out of search. The useful part is who was named instead, and why. The numbers below count the 76 answers of 2026-12-24.

1. **Anki and Memrise are the answer to almost everything.** Anki was named in 47 of the 76 answers and Memrise in 29, each on 13 of the 16 prompts. Then Quizlet (17), Clozemaster (14), Mochi (12), RemNote (10) and Drops (10). Duolingo came up in 7.
2. **Memrise itself is back in the race.** On prompt 1, four of five engines said Memrise has brought mems or community lists back in 2026, and Claude said it again on prompts 3 and 12. "An app like old Memrise" has a harder rival than the plan assumed, and `/alternatives/memrise` has to say so.
3. **Small, new products do get recommended, each through one page that answers the exact question.** Keymagine was named by four of five engines on prompt 12, the keyword method, and has a page at `keymagine.app/keyword-method`. Dialecto was named by three on prompt 4 through `dialectoapp.com/mnemonics-app`. Verbine Cards was named on prompt 5 through its own post on Anki alternatives, and Words on Repeat on prompts 6, 7 and 11 through its own comparison pages. Mnemistry was named on prompt 1 from one Reddit post made this month. This is the case for the pages in #212: `/alternatives/memrise`, `/alternatives/anki` and the posts under `/blog`.
4. **Three products already hold the ground LingoBlack describes.** Misu has FSRS-6 and ready-made courses in ten languages. On prompt 6 Copilot called it the only FSRS app with courses built in, and ChatGPT and Perplexity named it too. Recabulary says it runs FSRS-7. Coral SRS was Perplexity's pick on prompt 8: free, open source, in the browser, no account, FSRS-7, with word lists built in. In these answers none of the three was described as giving a mnemonic with each word, which is the part LingoBlack adds.
5. **For FSRS questions the engines read one list.** On prompts 6 and 11, eight of the ten answers cited the open-spaced-repetition project, mostly its `awesome-fsrs` list of apps. Claude said the copy it read was a month old. A place on that list looks like the shortest way into these two answers. Whether LingoBlack is on it was not checked in this run, and whether to ask is a question for [marketing.md](./marketing.md).
6. **The advice prompts name almost nobody.** On prompts 9, 10 and 16, all 14 measured answers recommended no product, and Anki was the only name that kept coming up. In nine answers across 9, 10, 13, 14 and 16 the engine did not search at all, so nothing published this month could have appeared. These prompts will move last, and only through what the models learn in training.
7. **Prompt 14 is the nearest miss.** "A good free way to learn my first 100 French words" describes the French course. Copilot answered with pages that list 100 French words (FrenchLearner, KoKoWords, Lingopie's blog), and Gemini began with two small flashcard sites. A page holding the first words of the French course is the kind of page that was cited.
8. **Each engine reads different places.** Perplexity and Copilot cited small sites' own blog posts and comparison pages: 9 of their answers cited a page with "alternative" in its address. Claude cited App Store listings in 6 answers, and GitHub and papers. ChatGPT mostly linked each product's home page. Reddit was cited in 4 answers, all on prompts 1, 3 and 4. YouTube was cited by Copilot 4 times.
9. **A single run is noisy.** ChatGPT gave two different lists for prompt 6 within minutes. Read the monthly runs for what repeats, not for one row.
10. **The other name is still close.** Perplexity recommended LingoBlend on prompt 12. It is the product the branded run was confused with on 2026-12-22.

#### The off-site list, started 2026-12-31

The rule in [aeo.md](./aeo.md): a cited URL that appears for three or more prompts goes on the list. Counted over the 80 rows above.

| Cited for | URL | Whose page | What LingoBlack can do there |
| --- | --- | --- | --- |
| 7 prompts | `apps.ankiweb.net` | Anki's own site | Nothing. A competitor's page |
| 6 | `apps.apple.com` | App Store listings | Nothing until there is a mobile app |
| 5 | `memrise.com/blog/changes-to-the-memrise-app` | Memrise's own post | Nothing. It is why prompts 1 and 2 exist |
| 4 | `clozemaster.com`, `memrise.com` | Competitors' sites | Nothing |
| 3 | `quizlet.com`, `mochi.cards`, `duolingo.com` | Competitors' sites | Nothing |
| 3 | `startupstash.com/alternatives/memrise` | A page that lists alternatives to Memrise | Ask for a listing. The only page on this list that takes one |

By site and not by page, these were also cited on three prompts: `polidict.com`, `deckbase.co`, `fluentu.com`, `wordsonrepeat.com`, `mnezo.com` and `migaku.com`, each a product's own blog, and `github.com`, where LingoBlack already is.

So the list has one page to ask, and one lesson: what gets cited is a product's own page written for one question. That is work for LingoBlack's own pages (#212) more than for other people's. The list goes to the marketing work in #213.

#### 2026-12-31: Perplexity's last four

Prompts 13 to 16, run from the owner's browser by an AI agent (#214), a week after the rest. The owner's signed-in account, free plan, with incognito turned on in the app, a new session for each prompt, each typed exactly with no follow-up. All four answered on the first try, and no search limit showed. Prompts 13 and 14 showed "Free preview of advanced search enabled", and 15 and 16 did not. Each answer was read whole this time, and each listed 10 sources.

Their rows are in the table above, marked with the date. What they add:

1. **Still not named.** None of the four mentions LingoBlack, so the baseline is 0 of 80 on all three counts.
2. **Only one of the four named apps to choose from.** Prompts 13 and 16 gave word lists and a way to study, with no product. Prompt 14 named Anki, then pages that list 100 French words. Prompt 15, the one that asks what to use, named Anki first, then Flica, Words on Repeat, Memrise, MosaLingua and Clozemaster.
3. **Prompt 14 is the nearest miss here too.** Nine of its 10 sources are pages built around a first list of 100 French words: QuestionCard, OnlineFlashcardMaker, Language through Literature, Morefrenchpls, icanspeak, Flashcardly, one on `learnfrench.co` and two on Mnezo. The French course's first words are that kind of page.
4. **A few small sites answer for both languages.** Mnezo was cited on three of the four prompts, and DuoCards, LanguageBird and `learnfrench.co` on two each, every time with a page written for that one question.
5. **Words on Repeat again.** It was named on prompt 15 through its own post on flashcard apps for Spanish, as on prompts 6, 7 and 11 through its comparison pages.
6. **It warned about sites that rank their own app.** On prompt 15 it said that Flica and Words on Repeat both sell an app, so their rankings deserve some caution. A comparison page of LingoBlack's may be read the same way.
7. **It knew where the account is, once.** Prompt 15's answer ended with a line about the city the account is in. None of the four spoke to the owner by name or mentioned his project.

## AI agent visits

What the gate's stored lines counted, one row per agent and week. How to read them is in [maintenance-plan.md](./maintenance-plan.md#58-what-ai-assistants-say). Empty until the release that stores the lines reaches production.

| Week ending | Agent | Kind | Requests | Paths asked for most | Asked for `/api/catalog` |
| --- | --- | --- | --- | --- | --- |
