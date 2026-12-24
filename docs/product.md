# Product

Who LingoBlack is for, the problem it solves, and what it competes with. [product-ux.md](./product-ux.md) has the rules the screens follow, [marketing.md](./marketing.md) how learners hear about it, and [roadmap.md](./roadmap.md) the order things get built.

This started as the project proposal of June 2026, when the product was called Mnemno. The audience, the problem and the competition have held since. The architecture it described has not: see [architecture.md](./architecture.md).

## In one paragraph

LingoBlack is a web app for learning vocabulary with mnemonics and spaced repetition. Words come with a memory hook (a picture, a story or a joke), and FSRS decides when each word comes back. The plan is for learners to write and share their own hooks, the way old Memrise's community "mems" worked before Memrise removed them in 2022. Memrise brought Mems back in its web app in May 2026, in a new form. That part is not built yet (#187). Today the starter mnemonics are credited to Klopo, and the plan is one on every word: 140 of the two starter courses' 258 words have one.

## Who it is for

Motivated, independent adult language learners, polyglots and students preparing for language exams (JLPT, TOPIK, the CEFR levels), mostly 18 to 35. They are comfortable with technology, often students or young professionals in tech or international business, and they spend their spare time on self-improvement and in online communities such as Reddit and Discord.

They are not the casual learner who is happy with a streak. LingoBlack asks for more effort than Duolingo and gives more back. The name says so: a black diamond is the expert run (see [rebranding/decision.md](./rebranding/decision.md)).

The second market, once the interface is translated, is Latin America: Spanish-speaking learners, with the interface in `es-419` ([i18n.md](./i18n.md)).

### Persona: Alex

- 26, junior software engineer, sometimes working abroad. B.S. in Computer Science
- Wants conversational Korean within a year, to get around and to connect with the culture
- Studies in 15-minute breaks, so the tool has to be fast and has to respect his time
- Loved old Memrise for its user-made mems, which made abstract words stick at once, and has felt left out since they went
- Finds Duolingo slow, too gamified and too rigid. Tried Anki and found it complicated and boring

## The problem

Mainstream language apps moved away from community content toward fixed, pre-made tracks that are the same for everyone. Memrise removed user-generated mnemonics in 2022, and only brought Mems back, in a new form, in May 2026. Without a hook that fits the learner, abstract foreign words turn into rote memorization: it is tiring, it does not stick, and people quit on the intermediate plateau.

Three pain points follow from it:

1. **No personal hooks.** Learners can't tie a new word to something they already know: a film, an inside joke, a picture.
2. **Friction.** A slow app or a slow card breaks the flow that fast review depends on.
3. **The good tools are hard.** Anki's scheduling is excellent, but its interface, its syncing and its shared decks have a steep learning curve, and sharing a hook with other learners isn't part of the app.

## What LingoBlack does about it

- **A mnemonic on every word** (the plan), and later a gallery of hooks from other learners for each word, so a learner can pick the one that works for their brain.
- **FSRS scheduling,** the open algorithm Anki also ships, through `ts-fsrs` in `@workspace/core`. Nothing to configure.
- **Typed answers.** The learner types the meaning, and LingoBlack tells a typo from a miss, then asks how it went in plain words.
- **In the browser, with nothing to set up.** No deck to import, no sync to configure.

## How it is used

**Study a course (built).** The learner picks a course, sees a word, types what it means and presses Enter. LingoBlack checks the answer, shows the mnemonic when it helps, and records the review. FSRS picks the next due word, and the dashboard shows the progress.

**Write a mnemonic (planned, #187).** On a word that isn't sticking, the learner writes their own hook ("A *gong* sounds in the *hangar* when you arrive at the airport" for 공항, airport), adds a picture if they want, and keeps it for themselves or shares it with everyone studying the course. Other learners can pick it and upvote it.

## Days of study

The dashboard counts days of study, not a streak. Decided on 2026-11-14 in #151.

1. **Any study counts.** A day counts when the learner reviewed or learned at least one word. Reaching the daily goal is not required: the goal is about today's effort, the count is about showing up.
2. **Never miss twice.** One day with no study does not reset the count. A second day off in a row starts a new count. Missing once is an accident, missing twice is the start of a new habit (James Clear, *Atomic Habits*).
3. **Only study days are counted.** A forgiven day off is not added to the number.
4. **Today is never a miss yet.** Today becomes a day off only once it ends with no study.

The line reads "{count} days of study", never "in a row", because a forgiven gap makes "in a row" untrue. It hides at zero, and it is never red. `daysOfStudy` in `packages/core` implements the count.

Each day in the week shows how much work it saw, so a partial day looks different from a day off:

| Mark | Meaning | Screen reader |
| --- | --- | --- |
| Filled check | The goal was reached, or everything to review was cleared | `{day}, goal reached` |
| Partly filled ring | Some words studied, goal not reached. The ring fills by words over the goal | `{day}, {count} of {target} words` |
| Empty circle, solid line | No study, on a past day or today | `{day}, no study` |
| Empty circle, dashed line | A day still to come | `{day}` |

Today adds ", today" to its label, and its day name is in the strongest text color.

## Competition

| Product | Where it is strong | Where LingoBlack differs |
| --- | --- | --- |
| [Anki](https://apps.ankiweb.net/) | The scheduler (FSRS), and total control | Hard to set up and to learn. Shared decks live on a separate site, and there is no way to share a hook inside a card |
| [Memrise](https://www.memrise.com/) | Had the community mems this product is modeled on, and brought Mems back in its web app in May 2026, with pictures an AI can make | Retired mems in 2022, moved community courses to a separate site in 2024, and teaches a fixed path. LingoBlack starts from a written story on the words of a ready course |
| [Duolingo](https://www.duolingo.com/) | Habit, polish, reach | Built for casual learning and streaks. Most of its users are not this audience |
| [Quizlet](https://quizlet.com/) | Fast, simple term practice | No real spaced repetition out of the box, and no mnemonics |

## Sources

- Grand View Research, [Online Language Learning Market (2025 to 2030)](https://www.grandviewresearch.com/industry-analysis/online-language-learning-market-report), May 2025: the market's size and growth
- Eurolinguiste, [Memrise is doing away with user-generated content… now what?](https://eurolinguiste.com/memrise-is-doing-away-with-user-generated-content-now-what): what learners lost when the mems went
- Memrise, [Changes to the Memrise app](https://www.memrise.com/blog/changes-to-the-memrise-app), read 2026-12-24: community courses on their own site since 2024, and Mems back in the web app since May 2026
- Valamis, [Microlearning: what it is, benefits, and examples](https://www.valamis.com/hub/microlearning), April 2025: why short sessions suit this learner
