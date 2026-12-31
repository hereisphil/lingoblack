# Study before signing up

**Related:** [product-ux.md](../product-ux.md) · [roadmap.md](../roadmap.md) · [analytics.md](../analytics.md) · [security.md](../security.md) · issue #193

**Status:** decided 2026-12-23, as proposed. The catalog's words (#385), the session page (#386), saving the answers (#387) and the counts (#388) are built, and the page is switched off. What is built is described in [product-ux.md](../product-ux.md#the-first-words-before-an-account-193). The rest of this note is as it was written before the build. The build issues are #385 to #390, listed [below](#what-was-decided).

Should a visitor study a course's first words before making an account? This note answers that from two kinds of evidence, kept apart: what our own code does, cited by file, and what others publish or show, cited by link. Every link was read on 2026-12-23 unless it says otherwise.

---

## The decision

**Yes. Let a visitor study the first round of a course, its first 5 words, then ask for the account on the summary.**

| Question | Decision | Rejected |
| --- | --- | --- |
| What a visitor gets | The real first round: 5 words met with their stories, then practiced | A shorter taste, or only the home page demo. The whole day's 10 words |
| Where answers live | In the browser's `localStorage`, for 3 hours at most | A guest account on the server. `sessionStorage`. Keeping nothing |
| How they join the account | One `POST /api/reviews` with every answer, once the new account has a session | One request per answer. A new API field for the time sent |
| When we ask | On the round's summary, with a quiet link before it | After the first word. A prompt when they leave |
| Before consent | Nothing new on the server. 13+ and the Terms stay at sign-up | An age question first |
| How we know it helps | Five watched first visits, then daily counts | An A/B test, which needs years at the traffic we plan for |
| Where it runs | A client-rendered session page. The public pages stay static | A prerendered session |

It stays off until sign-up opens. That was decided on 2026-12-23 and is not reopened here.

---

## 1. What does a visitor get?

**The real first round.** A learn session already teaches 5 new words and then tests them (`LEARN_BATCH_SIZE`, [product-ux.md](../product-ux.md#study-sessions)). That round is the smallest thing that shows the whole idea: a word, its story, and the word coming back.

**Our code**

- The catalog is public and needs no session: `GET /api/catalog/:courseId`, 300 requests a minute per address (`apps/api/src/routes/catalog.ts`).
- **It already sends the stories.** Each of the first five words comes with its term, part of speech, gender, answers, pronunciation and the text of its most upvoted story (`sampleWords` in `packages/schemas/src/api/catalog.ts`, `firstWords` in `apps/api/src/db/content.ts`). The course page draws them under "First words".
- **It does not send** the example sentence, the meaning picture, the story's picture, or the other words with the same meaning. A session uses all four. This is a small addition to a public answer, and all of it is course content.
- The session can run without the API. `apps/web/src/routes/_session/study.$courseId.tsx` has a path for fixtures, and a new word's progress can be made in the browser with `createProgress` from `packages/core`.
- The home page already has a one-word demo, "el gato" (#292, `apps/web/src/routes/_marketing/-components/word-demo-data.ts`).

**The issue's pitch is not what the round would show today.** It says "a mnemonic with a picture". All first five words in both courses have a story and an example, but **neither starter course has one mnemonic picture** (no `image` in any story in `apps/api/courses/french-starter.json` or `spanish-starter.json`). Only one of the first five Spanish words, "el agua", has a meaning picture, and none of the first five French words does. The first round would be a story in words. The frame says "Picture coming soon" instead. Pictures for those ten words would make it the pitch. They are their own issue (#389), and the launch doesn't wait for them.

**Rejected:** a shorter taste, because the home page has it and one word can't come back. All 10 daily words, because the account is worth asking for once the idea has landed.

## 2. Where do answers live before there is an account?

**In the browser.** Only what the API will need: the course, and for each answer the card, outcome, exercise, time, duration and review id. Never the text a visitor typed.

| | In the browser | A guest account (Better Auth's anonymous plugin) |
| --- | --- | --- |
| Database writes before sign-up | None | A user, a session, then 9 to 12 rows for each review saved |
| Left behind by a visitor who leaves | Nothing on the server | A user row for good, until we write a cleanup |
| Personal data before consent | None on the server | An IP address and user agent on the session row |
| The caps in #182 | Unchanged | Weakened, see below |
| Another device | Lost. The words are simply new again | Also lost: the guest's cookie is on the first device |
| Migration | None | A new column on `users`, and code to move the reviews |

**Our code**

- Every learner cap counts by user id: 60 review requests a minute and 1,000 reviews a day (`apps/api/src/lib/rate-limit.ts`, `apps/api/src/routes/reviews.ts`). A guest is a user, so each new guest brings a fresh 1,000. Better Auth's own default for sign-in paths is 3 requests per 10 seconds per address, which allows 25,920 guests a day from one address. A guest route would need its own, much lower cap.
- D1's free plan allows 100,000 rows written a day for the whole account ([maintenance-plan.md](../maintenance-plan.md)). Guests would spend the same budget as learners, and past it every learner's save fails.
- The daily cleanup deletes expired sessions, not users (`apps/api/src/lib/cleanup.ts`).

**Outside**

- [Better Auth's anonymous plugin](https://better-auth.com/docs/plugins/anonymous) (undated) makes a real user with a generated email. When the guest signs up, we move the data ourselves in `onLinkAccount`, and the guest is then deleted. The page gives no advice about guests who never sign up. The installed version, 1.7.23, does the same.

**Why `localStorage`, not `sessionStorage`.** Once account emails are on, a new learner confirms their address from a link, which often opens a new tab (`apps/web/src/routes/_auth/email-confirmed.tsx`). `sessionStorage` does not reach that tab. `localStorage` does, in the same browser. A mail app with its own browser, or another device, still loses the answers.

**Why 3 hours.** The confirmation link works for 1 hour, so the answers must outlast it. Longer than a few hours is harder to defend without asking (question 5), risks the next person on a shared computer, and makes FSRS more wrong (question 3).

## 3. How do the answers join the new account?

**`POST /api/reviews` can take them as it is.** Send every answer in one request, oldest first, as soon as the new account has a session.

**Does the API accept the time an answer was given?** Yes, but only to measure gaps. The client sends `reviewedAt` with each review (`packages/schemas/src/srs/review.ts`). `reviewTimes()` in `apps/api/src/lib/review-batch.ts` then stamps the **last** answer with the server's own time, and places each earlier one before it by the gap the client claimed, up to 24 hours. A client can't claim a review happened last week, or in the future.

**What does FSRS do with it?** The API schedules from those times with `applyOutcome` in `packages/core`. The client never sends a schedule. Measured with a throwaway test against `applyReviews()` in that file (not committed), on new words at the default 90% retention:

| Test | Result |
| --- | --- |
| A batch sent 10 minutes, 1 hour, 24 hours or 72 hours late | Same stability and same interval as one sent at once. Each word comes back later by exactly the delay |
| Four answers at minutes 0, 1, 2 and 5, in one request | The gaps are kept |
| A word missed, then remembered 4 minutes later, in one request | Comes back in about 52 minutes. Stability 0.49 |
| The same two answers in two requests, sent together after sign-up | Comes back in 10 minutes. Stability 0.11, because the gap is lost |

So one request matters more than speed, and at most 3 hours late means at most 3 hours of error on first intervals of 4 to 6 days for a remembered word.

**What stops a double save?**

- Every review has an id the client makes. The API skips an id it already saved for that learner, and a repeat inside one request (`recordedReviewIds` in `apps/api/src/db/reviews.ts`).
- The primary key is `(user_id, id)`, so two copies racing can't both save. The whole request is one D1 batch: all of it or none. `apps/api/src/routes/reviews.test.ts` covers a resend, a race and a repeat.
- **One gap to close when building.** Today the web app makes the ids in memory when it saves (`apps/web/src/routes/_session/-components/use-save-reviews.ts`). A visitor's answers must be stored **with** their ids. Otherwise a reload between sending and clearing makes new ids, and the answers save twice.

**Where it happens.** Two places know an account is new: a successful `/signup`, and `/email-confirmed` for email confirmations and new Google accounts. Save there, before opening `/study/$courseId`, or the learn session offers the same five words again. If the save fails, keep the answers and go on. A round is far under the limit of 100 reviews a request.

**Only a new account takes the answers.** Someone who signs in to an existing account on a shared computer may not be the person who studied. Their answers are dropped.

**Rejected:** a `sentAt` field so the server could work out each answer's real age. It would only fix an error of 3 hours or less.

## 4. When do we ask for the account?

**On the round's summary.** It reads as saving something they made, not as a gate. The words "Save your words" say so. A quiet **Create an account** link stays in the session's header for someone convinced early.

**Outside.** Duolingo's former growth lead described their tests in [First Round Review](https://review.firstround.com/the-tenets-of-a-b-testing-from-duolingos-master-growth-hacker) (2017-07-17):

- Moving the sign-up screen back a few steps raised daily active users by about 20%.
- Optional screens ("soft walls") and one required screen after several lessons, tuned together, gave another 8.2%.
- A red "Discard my progress" button became a quiet "Later".
- The advice is to ask right after a user first sees the value.

These are one company's numbers, at a scale we don't have, told by the person who ran the tests. They support the order, not a size of effect for us.

**What happens if they close the tab?**

- The answers wait in the browser for up to 3 hours. Signing up in that time, in that browser, saves them.
- A half-finished round is not resumed. Starting again replaces it. Resuming is more to build than five words are worth.
- No prompt on leaving. Browsers show their own text there, and it punishes someone who is only closing a tab.
- More words need an account.

This changes one rule's shape, not its point. Every account still starts from a course (#198), but the first words come before the form instead of after it.

## 5. What may happen before consent?

**A visitor may study the first round. The server stores nothing new about them.** This is a reading of the sources, not legal advice. UK rules were not checked.

**Our pages and code**

- The Terms already cover visitors: "By creating an account or using LingoBlack, you agree to them", and you must be 13 or older "to use LingoBlack" (`apps/web/src/routes/_marketing/terms.tsx`). They need no change.
- Privacy already lists request counts by IP address and cookieless visit counts for visitors (`privacy.tsx`). A first round adds neither a new kind of data nor a new receiver.
- Privacy needs two lines **in the same change that builds this**, not now: that a visitor's answers wait on their device for up to 3 hours and move to the account if they make one, and that we count whether visitors start and finish a session.

**Outside**

- **Storage on the device.** [EDPB Guidelines 2/2023](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) (version 2, 2024-10-07) treat local storage like cookies: the consent rule can apply, and sending the content brings it in. The exemption is for what is strictly necessary for a service the person asked for.
- [Opinion 04/2012](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2012/wp194_en.pdf) (WP194, 2012-06-07) puts input a person gives, such as a form or a shopping basket, under that exemption, for a session or "a few hours in some cases". Answers kept so they can be saved are close to a basket. This is the main reason for 3 hours instead of 30 days.
- **Children.** The FTC's [COPPA questions](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) (undated, and it notes the rule as amended in April 2025) say a general-audience site is covered when it has actual knowledge of a child under 13, and need not ask everyone's age. Asking before the first word would add a question and collect more, so 13+ stays at sign-up.

## 6. Does it fit a closed beta?

Decided 2026-12-23: no. It stays off until sign-up opens. A waitlist and an invite code field were rejected then.

## 7. How will we know it helps?

**The numbers**

| Number | Recorded by | Today |
| --- | --- | --- |
| Visitors who open a course page | PostHog `$pageview` | Yes |
| Start the first words | PostHog `session_started` | The event exists. It needs a property that says visitor or learner |
| Finish them | PostHog `session_completed` | The same |
| Make an account | PostHog `signup_completed` | The event exists. It needs a property that says it followed the first words |
| Come back the next day | The review log in D1 | Yes, by query |

Built in #388: the properties are `studied_as` and `after_first_words`, and the query is `db:new-accounts`. Where each number is read is in [analytics.md](../analytics.md#the-first-words-five-numbers).

PostHog connects steps only within one day, because the cookieless visitor id changes daily ([analytics.md](../analytics.md#reading-the-data)). Someone who studies tonight and signs up tomorrow counts as two people. Coming back is counted only for people with an account.

**Is an A/B test honest at our traffic? No.**

The repository records no measured traffic, so none is claimed here. The nearest number is a target: 100 visits with a known source and 25 sign-ups in the first 90 days ([marketing.md](../marketing.md#targets)).

Visitors needed in each version, for a two-sided test at 5% significance with 80% power and an even split:

```text
n = (1.96 + 0.8416)² × [p1(1 − p1) + p2(1 − p2)] / (p2 − p1)²
  = 7.849 × [p1(1 − p1) + p2(1 − p2)] / (p2 − p1)²

Example, 10% to 15%:
n = 7.849 × (0.09 + 0.1275) / 0.05² = 683 in each version, 1,366 in all
```

`p1` is the share of course page visitors who sign up today, and `p2` the share with the first words. We don't know `p1`, so the table tries three. A simulation of five of these rows (3,000 runs each) found the difference 78% to 81% of the time, as it should.

| Sign up now → then | Both versions | At 100 visitors in 90 days | At 1,000 a month | At 10,000 a month |
| --- | --- | --- | --- | --- |
| 5% → 6% | 16,310 | 40 years | 16 months | 7 weeks |
| 5% → 7.5% | 2,936 | 7 years | 3 months | 9 days |
| 10% → 12% | 7,678 | 19 years | 8 months | 3 weeks |
| 10% → 15% | 1,366 | 3 years | 6 weeks | 4 days |
| 25% → 30% | 2,496 | 6 years | 11 weeks | 8 days |
| 25% → 37.5% | 424 | 1 year | 2 weeks | 1 to 2 days |

It is worse than the table in two ways. The target counts all visits, and only some reach a course page. And coming back the next day is a smaller number still. With 50 visitors in each version, a 10% sign-up rate would have to reach about 32% before the test could see it.

There is a second reason. A test must show each visitor the same version every time. Remembering that on the device breaks our own rule that analytics stores nothing there ([analytics.md](../analytics.md#privacy-rules)). Whether PostHog's experiments work in cookieless mode was not confirmed: its docs pages didn't load in full.

Duolingo's growth lead gives the same advice from the other side, in the article above: have "at least 100,000 DAUs" before A/B testing.

**What to do instead**

1. **Watch five first visits** before switching it on, and five after. Ask each person to pick a course and learn something, then say nothing. Nielsen Norman Group's [model](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/) (2000-03-18) puts five users at about 85% of usability problems. That finds what is broken. It does not measure sign-ups.
2. **Read the counts weekly**, as counts ("7 of 31 finished"), not percentages.
3. **Don't compare the counts before and after.** The first words go on together with open sign-up, so there is no clean "before": the two changes can't be told apart. The watched visits are the only before and after.

Come back to an A/B test at about 1,000 course page visitors a month.

## 8. What do others do?

Seen on the desktop web in Chrome on 2026-12-23, as a new visitor choosing Spanish. No account was made. Each walk stopped where an account or an age was asked for.

| Product | Asks for the account | Shown by then | Evidence |
| --- | --- | --- | --- |
| **Duolingo** | After the first lesson, with a **Later** button | Setup questions, then a full lesson of about 12 exercises, then score, days in a row and rewards | Seen. "Time to create a profile! Create a profile to save your progress and continue learning for free." What **Later** leads to was not tried |
| **Babbel** | After a quiz, before any lesson | Questions on reason, level, goal, daily time and age, with praise from other learners between them | Seen as far as the age question, about half of the bar. The owner saw the rest on 2026-11-21: name, email and password, then pricing. [Babbel](https://www.babbel.com/test-babbel-for-free) says to register with an email address to try it (undated) |
| **Memrise** | Before any lesson | Sample videos on the home page, then a language choice, then an age | Seen as far as the age field, whose page says continuing accepts the Terms. Opening `/signup` directly shows email, Apple and Google |
| **Busuu** | Second screen | A language choice | Seen. "Sign up and start learning Spanish" |
| **Anki** | Not to study | Everything. The desktop app and a shared collection download without one | Seen: a shared collection's page offers **Download** signed out. AnkiWeb, the web version, opens on a login form. The [manual](https://docs.ankiweb.net/syncing.html) (undated) asks for an account when you sync |

Two of the five let a person study first: Duolingo with a lesson, Anki with everything. The other three ask first. So this would set LingoBlack apart from most, and the closest example, Duolingo, asks in the place chosen here. What we should not copy is the seven screens between its lesson and the question. We have one summary.

## 9. Does the rendering decision change it?

**No.** Public pages, course pages included, become static HTML in Phase 3, and the web app stays client-rendered ([architecture.md](../architecture.md), #178).

- The course page stays static. Its button is a link.
- The session is its own client-rendered page in the web app, next to `/study/$courseId`. It reads the public catalog in the browser, is not prerendered, and is marked `noindex`.
- It needs no per-request rendering, so it costs nothing extra on the free plan, and it can ship before or after Phase 3.

`/study/$courseId` itself keeps needing a session. A separate path keeps that rule simple.

**A naming note.** In our docs "the trial" already means the rendering trial (#299), and a post in [marketing.md](../marketing.md) says "no trial", in the paid sense. Call this **the first words**, on screen and in issues.

---

## What was decided

The owner said yes on 2026-12-23, to the proposal as written:

1. A visitor studies the first 5 words, and the summary asks for the account.
2. The answers wait in the browser for up to 3 hours.
3. Signing in to an existing account drops them.
4. Pictures for the first five words are their own issue. The launch doesn't wait for them.
5. Five watched visits before and five after, and the counts. No A/B test.
6. No separate period of open sign-up without the first words. Both go on together, so the counts have no clean "before". Opening sign-up waits until the first words are built (#385, #386 and #387).

**The build issues**

| Issue | What it does | Depends on |
| --- | --- | --- |
| #385 | The public catalog sends what a first round needs | Nothing |
| #386 | The session page for a visitor, and the ask on its summary | #385 |
| #387 | The answers are saved to the new account, once | #386 |
| #388 | The counts, and what Privacy says about them | #386, #387 |
| #389 | Mnemonic pictures for the first five words of each course | Nothing. Not required for launch |
| #390 | Five watched visits before, five after | The second five: #386 and #387 live |

## Not checked

- What Duolingo shows after **Later**, and any product's phone app.
- The rest of Babbel's quiz and its account pages, which come from the owner's visit.
- Whether PostHog's experiments work in cookieless mode.
- UK storage rules, and any lawyer's view.
- How the first round feels to a new visitor. Nothing was built or watched.
