# Changelog

What changed in [LingoBlack](https://lingoblack.com/), newest first.

From 21 December 2026 every entry is about the product: what a learner sees, or how the site is built, run and kept safe. Earlier entries also record the Full Sail University capstone LingoBlack began as, so some describe course milestones and deliverables. The course material they link to is kept at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/capstone).

**Writing an entry.** Add it under a date heading, such as `## 21 December 2026`, with one `###` heading for each change. The heading starts with a tag in backticks (`FEATURE`, `FIX`, `DESIGN`, `SECURITY`, `DX`, `DOCUMENTATION` or `RELEASE`), then says what changed in one sentence. A short paragraph follows on what it means for a learner or a developer, then bullets, the last one `Refs #N`.

## 31 December 2026

### `FIX` A phone shows Create an account at the end of the first words

The first words are still switched off. On a real phone, the button a visitor's round ends on started below the first screen, under four lines of text.

* The button now comes straight after "Save your words", and the text sits under it
* A screen reader reads that text as the button's description
* A browser test keeps the button on the first screen of a short phone, 375 by 667, with a word's picture above it
* Found by finishing a round on a real phone
* Refs [#386](https://github.com/hereisphil/lingoblack/issues/386)

### `FEATURE` A Contact page, and the Privacy Policy names the inbox

`/contact` was a line that said "coming soon". It now gives the address, `phil@lingoblack.com`, and says where each kind of message goes.

* A bug goes through **Send feedback** in the app, by email or to GitHub. A security problem goes to GitHub's private report form
* A data request and a copyright or conduct report go to the same address, with a link to the page that explains each
* The page is in the sitemap, with its own title and description in the first response
* The Privacy Policy says what is kept when you email LingoBlack, that Zoho Mail holds the inbox, and that it stays until you ask for it to be deleted
* Refs [#333](https://github.com/hereisphil/lingoblack/issues/333)

### `DX` A production deploy tells Bing which pages changed

Bing, and the search engines that share its IndexNow list, used to find a changed page whenever they next crawled it. Now the production deploy tells them, so a new title or a new guide is picked up sooner.

* A third job in `production.yml` sends the sitemap's pages to IndexNow after the deploy, and only when the deploy changed a file a public page is made from
* The key is a public file on the site, so the job holds no secret
* `bun run indexnow` sends the pages by hand, for example after a course import
* Refs [#212](https://github.com/hereisphil/lingoblack/issues/212)

## 24 December 2026

### `FEATURE` An About page, two honest comparisons and three guides

Six pages a learner can find in a search and read before signing up. Each one answers its question in the first lines, and links a source for every claim about another product or about memory research.

* `/about` says who builds LingoBlack, why, what it costs and what is not built yet
* `/alternatives/memrise` and `/alternatives/anki` compare each with LingoBlack, and say who should stay where they are. The Memrise page says Memrise brought Mems back in May 2026
* `/blog/how-to-remember-spanish-words` and `/blog/how-to-remember-french-words` each work through five stories from their course, and each course page links its guide
* `/blog/fsrs-explained` says what FSRS is and how LingoBlack uses it. `/blog` lists the guides
* All of them are in the sitemap, with their own title and description in the first response
* Refs [#212](https://github.com/hereisphil/lingoblack/issues/212)

## 23 December 2026

### `SECURITY` One command each to read feedback and to delete an account

Reading learners' feedback and deleting an account were long database commands copied from the maintenance plan and filled in by hand. Each is now one script, and what a learner typed is treated as plain text all the way.

* `bun run db:feedback` prints the newest notes, and `bun run db:account` shows an account, then deletes it by its id
* A feedback note is saved as plain text, and the notes already saved were cleaned once
* The maintenance plan says how to confirm that a deletion request came from the learner
* Refs [#399](https://github.com/hereisphil/lingoblack/issues/399)

### `SECURITY` Account emails are ready to be turned on in production

Confirming an email and resetting a password now behave the same way in every order, for every address and at any volume. Production still has account emails off. This is the list that had to be done before they go on.

* A confirmation link confirms the email and signs nobody in. The page asks for a sign-in, then goes on to the course the learner picked
* An account that was already waiting is confirmed by a link that lets its opener choose the password, so whoever reads the inbox decides it. Accounts made while account emails were off confirm this way at their next sign-in
* A new password ends every reset link asked for earlier, and every reset link opens the reset page
* One inbox gets at most 5 emails an hour of each kind, and the whole site sends at most 100 a day
* Signing up with Google needs an address Google has verified
* Refs [#393](https://github.com/hereisphil/lingoblack/issues/393)

### `FEATURE` Invite codes are made in labeled batches

The owner can now tell which channel brought learners. Invite codes are made in batches, one per meetup, class or thread, and a new script counts the sign-ups, first sessions and day 7 retention of each batch.

* `db:create-invites --batch <label>` labels the codes it makes, and `db:invite-batches` counts by label
* The Privacy Policy says a claimed code also records which batch it came from
* Migration `0029` adds `invites.batch`. Codes made before it have no batch
* Refs [#213](https://github.com/hereisphil/lingoblack/issues/213)

### `SECURITY` Sign out everywhere else, and a new password removes passkeys

The profile page has an **Other devices** section with one button, "Sign out everywhere else". A learner who signs in with Google has no password to change, so until now they had no way to do it.

* Changing or resetting a password now removes the account's passkeys as well as signing out its other devices. The page says so, and a learner adds their passkey again afterwards
* The address a sign-in or an emailed link lands on is checked more strictly, so it is always a page of LingoBlack
* One learner sending too many requests no longer slows down others on the same network, and the sitemap has a limit for each visitor
* Refs [#186](https://github.com/hereisphil/lingoblack/issues/186)

### `FIX` The phone's keyboard no longer covers the answer

On a phone, a typing card opened its keyboard by itself, and the keyboard covered the answer field. Now the card opens with no keyboard. The learner reads the word, taps the field, and the field moves above the keyboard.

* Resume after a pause, and an accent key pressed before the field, no longer open the keyboard either
* Switching from the Russian, Ukrainian, Greek or Korean keys to the phone's own keyboard keeps the field in sight on Android
* Nothing changes on a computer: the cursor is in the field as the card appears
* Checked on an Android phone with Chrome and in the iPhone simulator with Safari
* Refs [#239](https://github.com/hereisphil/lingoblack/issues/239)

### `DESIGN` A study session shows its keyboard shortcuts all the time

The keys on Next, Pause and the answer buttons showed only on hover, so a learner who never hovered never learned them. Now each button carries its key, in a thin outline beside the label. Phones and tablets show none, as before.

* The keys sit inside the button instead of floating over it, so a long label wraps and is never covered
* A card with an answer field shows **Alt+R** next to the speaker, where R would type a letter
* The session header is one row from 1024 px, where it was 768 px. Between the two, the course title was cut to its first letters. A phone held sideways keeps one row, with icons for controls, so the word keeps its room
* A browser test checks that the keys show at rest with a mouse, are absent on touch, and cover no text in long and right-to-left languages
* Refs [#314](https://github.com/hereisphil/lingoblack/issues/314)

### `FEATURE` Nouns carry their article: le fromage, l'eau, el libro

Every noun in French Starter and Spanish Starter shows its article, and the voice says it. The gender is the part learners forget, and the article is how native speakers carry it.

* A card that asks for the word expects the article. Without it, or with another, the answer is close: "Almost! Check the article." A learner with strict spelling on misses the word, and it comes back
* That card says "Noun" and waits to show the gender, which would give the article away. "Friend" still shows it, since it is *l'ami* or *l'amie*
* "The cheese" counts as "cheese", since that is what *le fromage* says
* Strict spelling takes a curly apostrophe for a straight one: the keyboard picks it, not the learner
* *La mañana* means "morning" only. "Tomorrow" is *mañana*, with no article, so it is no longer an accepted answer
* The homepage's word is *el gato*. The rule for new courses is in [docs/course-files.md](./docs/course-files.md)
* Refs [#311](https://github.com/hereisphil/lingoblack/issues/311)

### `FEATURE` A mistyped email no longer uses up an invite code

Someone on "Check your inbox" who gave the wrong address was stuck: the link went to an inbox they can't open, and their invite code was gone. Now **Use a different email** opens the form again with the code and the course kept. This applies where account emails are on, which is not production yet.

* A code is used up when an account made with it confirms its email, not at sign-up. Until then it allows 3 sign-ups, and each new one deletes the unconfirmed account before it
* The page still never says whether an address has an account. The code does the same either way, and both links show for everyone
* A profile image the API refuses no longer tells a new address from a registered one
* Migration `0028` adds `invites.tries` and `users.pending_invite`. Codes used before it stay used
* The [Privacy Policy](https://lingoblack.com/privacy) says how long the code and an unconfirmed account are kept, dated 23 December 2026
* Refs [#363](https://github.com/hereisphil/lingoblack/issues/363), [#175](https://github.com/hereisphil/lingoblack/issues/175)

### `SECURITY` A failed database query no longer writes its values to the server log

When a query failed, the API logged the values it was run with, so a sign-up that couldn't be saved put the new password's hash and the learner's email in the server log. Now the log keeps the SQL, the database's reason and the stack, and none of the values.

* It holds for LingoBlack's own routes, for work that finishes after an answer, and for everything Better Auth logs
* An unexpected error inside Better Auth now answers `INTERNAL_ERROR`, like every other route, where it answered an empty 500
* [docs/security.md](./docs/security.md#logs-and-privacy) says what each kind of failure used to carry, and its issue table says which issues are closed
* Refs [#186](https://github.com/hereisphil/lingoblack/issues/186)

## 22 December 2026

### `FEATURE` The welcome email comes from phil@lingoblack.com, and every reply goes there

The welcome email is signed by Phillip and asks for a reply, but it came from `no-reply@lingoblack.com`, and a reply went to `hello@phillipcantu.com`, an address on another domain. Now it comes from "Phil at LingoBlack" at `phil@lingoblack.com`, and a reply to any account email arrives there.

* Confirm, reset and "someone tried to sign up" still come from `no-reply@lingoblack.com`: they are automatic, and nobody signs them
* The [Privacy Policy](https://lingoblack.com/privacy), the [Terms](https://lingoblack.com/terms) and the [Code of Conduct](https://lingoblack.com/code-of-conduct) give the new address. `TERMS_VERSION` stays, since a contact address changes nothing a learner agreed to
* The Email Service binding allows the two senders and no other, in every environment
* Refs [#364](https://github.com/hereisphil/lingoblack/issues/364), [#333](https://github.com/hereisphil/lingoblack/issues/333), [#331](https://github.com/hereisphil/lingoblack/issues/331)

### `FIX` The app no longer says its mnemonics come from other learners

Learners can't write or share mnemonics yet, but two screens said they could. The study card's heading is **Mnemonic**, not "Community mnemonic", and a new learner's dashboard says "Courses are word lists with memory tricks."

* Refs [#187](https://github.com/hereisphil/lingoblack/issues/187), [#214](https://github.com/hereisphil/lingoblack/issues/214)

### `FIX` The marketing header keeps its place while the page loads

Refreshing the homepage showed the links centered with no Sign in, and about half a second later Sign in appeared and everything jumped left: up to 130 px for the links and 260 px for Theme. Now nothing moves. The header draws Sign in at once for a visitor, and holds the avatar's space for a learner, from the first paint.

* The browser remembers that the last visit was signed in, as a yes and nothing else, so the header can be drawn before the session answers. Signing out removes it, and the [Privacy Policy](https://lingoblack.com/privacy) says so, dated 22 December 2026
* The links start beside the mark now, where they were centered, and Sign in ends the row. The empty 165 px after Sign in is gone
* **Browse courses** fades in before Theme once the hero's button has scrolled away, and moves nothing
* Inter's Latin file is preloaded, and the fallback font is sized like Inter, so the font arriving no longer changes widths
* A browser test holds the session back and checks the header at 375, 1100 and 1440 px, for a visitor and a learner
* Refs [#330](https://github.com/hereisphil/lingoblack/issues/330)

## 21 December 2026

### `DOCUMENTATION` The code is MIT, and the Terms allow sharing the starter courses

Anyone may use, change and ship LingoBlack's code under the [MIT License](./LICENSE). The Terms of Service said no course could be copied or republished, while both starter courses were already CC BY 4.0. The Terms now say an open license wins, and that the starter courses can be shared and changed with credit.

* [NOTICE.md](./NOTICE.md) lists what MIT does not cover: the name, the mark, Klopo, course content, the mnemonic pictures and the documents
* The Terms are dated 21 December 2026. New learners accept that version, and learners who already signed up are not asked again
* Refs [#335](https://github.com/hereisphil/lingoblack/issues/335), [#345](https://github.com/hereisphil/lingoblack/issues/345)

## 15 December 2026

### `DX` The repository is reorganized for the handoff, and renamed `lingoblack`

The monorepo is the repository root now. It sat two folders down, in `dev/lingoblack/`, beside a second `docs/` that held the course material. The repository is `hereisphil/lingoblack`, where it was `2606-WDV349-CantuPhillip`, and the old address redirects. Nothing in the app changed, and nothing on Cloudflare changed: the Workers, the databases and the domain are as they were.

* One `docs/` folder: the product and architecture docs, with `docs/designs/` where it was and the course material in [`docs/capstone/`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/README.md). This file moved from `docs/changelog.md` to the root
* One [README](./README.md), with [CONTRIBUTING.md](./CONTRIBUTING.md), [SECURITY.md](./SECURITY.md), and issue and pull request templates. No license yet ([#335](https://github.com/hereisphil/lingoblack/issues/335))
* Every file moved with its history, and every relative link in every Markdown file resolves, the six that were already broken included
* The deploys run on every push except docs, where they listed the old folder, so a new root file can never be left out
* Left for later: the gate Worker moves out of the root `src/` into `apps/gate` ([#334](https://github.com/hereisphil/lingoblack/issues/334))
* Refs [#336](https://github.com/hereisphil/lingoblack/issues/336)

## 28 November 2026

### `BRANDING` Memli becomes LingoBlack

The product has a new name: **LingoBlack**, with **Klopodo** ("Klopo"), a blacksmith, as its mascot. "Black" is the black diamond, the sign for an expert run on a ski trail. FluentVine, the earlier planned name, is dropped. Nothing in the app has changed yet: the beta still says Memli until the rename ships.

* The research, the decision record and the six-stage plan are in [`docs/rebranding/`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/rebranding)
* Not checked yet: trademarks and social handles. The domain is not bought
* Refs [#215](https://github.com/hereisphil/lingoblack/issues/215)

## 23 November 2026

### `RELEASE` The Memli beta is live

[memli.thereisphil.workers.dev](https://memli.thereisphil.workers.dev/) runs the beta: the public course catalog, sign-up and sign-in, the study loop with FSRS scheduling and mnemonics, and the dashboard. It is the first production release since October. The production deploy ([run 45109624875](https://github.com/hereisphil/lingoblack/actions/runs/45109624875)) passed `validate`, migrated `memli-production`, deployed `memli-api-production`, then the gate Worker. Afterwards `/courses` and a course overview opened signed out on production, and staging still answered 401 without its password.

* `dev` → `stage` in **[PR #201](https://github.com/hereisphil/lingoblack/pull/201)**, then `stage` → `main` in **[PR #202](https://github.com/hereisphil/lingoblack/pull/202)**
* #202 first conflicted in four files, because `main` took October's release (#118) as a squash commit. **[PR #203](https://github.com/hereisphil/lingoblack/pull/203)** merged `main` into `stage` with stage's files kept exactly. Promotion PRs use merge commits from now on.
* Refs [#114](https://github.com/hereisphil/lingoblack/issues/114)

### `FEATURE` Sign-in and sign-up

`usr_prototype_01` is gone. Better Auth handles email and password sign-up, sign-in and sign-out, and every data route reads the learner from the session.

* Passwords have rules and a breached-password check. Sign-in, sign-up and `POST /api/reviews` are rate limited, and Memli's own writes check the `Origin` header. See merged **[PR #181](https://github.com/hereisphil/lingoblack/pull/181)** — Refs [#108](https://github.com/hereisphil/lingoblack/issues/108), [#169](https://github.com/hereisphil/lingoblack/issues/169)
* Measured the password hash on staging: about 120 ms of CPU per sign-up or sign-in, where Workers Free lists 10 ms. Nothing failed, but it's the reason the beta is invite-only until Workers Paid (#175). See merged **[PR #192](https://github.com/hereisphil/lingoblack/pull/192)** — Refs [#176](https://github.com/hereisphil/lingoblack/issues/176)
* **Invite-only.** Sign-up needs a single-use invite code. Only its SHA-256 hash is stored, two sign-ups racing one code make exactly one account, and a bad code always answers `INVITE_INVALID`. Staging and production have their own codes. See merged **[PR #199](https://github.com/hereisphil/lingoblack/pull/199)** and **[PR #204](https://github.com/hereisphil/lingoblack/pull/204)** — Refs [#191](https://github.com/hereisphil/lingoblack/issues/191)

### `FEATURE` Course catalog, and every sign-up starts from a course

* `/courses` and each course overview are public. A learner adds or removes courses, and the dashboard shows only the ones they added. Courses are JSON files loaded with `db:import-course`, and Spanish Starter (130 words) and French Starter (128 words) are live on staging and production. See merged **[PR #181](https://github.com/hereisphil/lingoblack/pull/181)** and **[PR #196](https://github.com/hereisphil/lingoblack/pull/196)** — Refs [#174](https://github.com/hereisphil/lingoblack/issues/174)
* The home page's one main action is **Pick your first course**. Sign-up opens from a course, and adds that course before the first session, so a new learner never lands on an empty dashboard. An invite link still works: it keeps the code for the form and sends the visitor to the catalog. See merged **[PR #200](https://github.com/hereisphil/lingoblack/pull/200)** — Refs [#198](https://github.com/hereisphil/lingoblack/issues/198)

### `COMPLIANCE` Terms, Privacy Policy and Code of Conduct

"Coming Soon" is gone. The Terms (13+, the license for shared mnemonics, DMCA notices), the Privacy Policy (what Memli keeps, for how long, and how to ask for a copy or a deletion) and a Community Code of Conduct are live and linked from the footer. Sign-up asks the learner to accept the Terms, and the API records which version. A daily cleanup deletes idle rate-limit rows and expired sessions, so the Privacy Policy's retention promises hold.

* See merged **[PR #188](https://github.com/hereisphil/lingoblack/pull/188)** — Refs [#170](https://github.com/hereisphil/lingoblack/issues/170)
* Still open on #170: registering a DMCA designated agent with the US Copyright Office.

### `DX` Beta Release audit and staging verification

* **Audit.** A dev-only guard fails `vite build` if preview fixtures or the router devtools reach the production bundle, a keyboard walk Tabs through every page, and a test fails CI if an API route is added without the session guard. Written up in [`docs/BetaReleaseAudit.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/BetaReleaseAudit.md). See merged **[PR #194](https://github.com/hereisphil/lingoblack/pull/194)** — Refs [#113](https://github.com/hereisphil/lingoblack/issues/113)
* **Staging verification.** The signed-in loop and the signed-out catalog → sign-up → course path both pass on staging. One wording bug fixed: "1 of 50 words today". Written up in [`docs/StagingVerification.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/StagingVerification.md). See merged **[PR #196](https://github.com/hereisphil/lingoblack/pull/196)** — Refs [#114](https://github.com/hereisphil/lingoblack/issues/114)
* **CI under its cap.** `validate` ran past 15 minutes once the browser suite reached 881 tests. It now runs 4 Playwright workers. See merged **[PR #190](https://github.com/hereisphil/lingoblack/pull/190)**
* **Board sync.** A `stage` merge no longer closes an issue with unchecked boxes. It had closed #187 and three others by mistake. See merged **[PR #199](https://github.com/hereisphil/lingoblack/pull/199)**

### `DOCUMENTATION` Research, postmortem and milestone summary

* [R10: Beta Release, Staging & Clean Code](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/research/R10-Notes.md): the four screen states, comments and CSS organization, linters, READMEs, and how Memli really ships.
* [Postmortem](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/Postmortem.md): what held up, what was tight, what was cut on purpose, and what comes after the beta.
* The `359 MS 4` description now says what shipped. Refs [#115](https://github.com/hereisphil/lingoblack/issues/115)

### `MONTH IN REVIEW` Project & Portfolio V (28 October to 23 November 2026)

The month started with a Change Order that put the learning loop first and pushed sign-in and image uploads later. It ended with that loop live in production.

| Week | Milestone | What shipped |
| --- | --- | --- |
| 1 | `359 MS 1` | Design primitives, the prototype sign-in bypass, the app shell and dashboard metrics |
| 2 | `359 MS 2` | The prioritized dashboard and the FSRS plan. The session layout and study card slipped a week. |
| 3 | `359 MS 3` | The full study loop, FSRS-7 in `@workspace/core`, the Hono API on D1, saved reviews, the dashboard redesign and the API on staging |
| 4 | `359 MS 4` | Real sign-in, the course catalog, the legal pages, the Beta Release audit, staging verification and the production release |

35 pull requests merged into `dev` this month, and `validate` grew to over 1,000 unit tests and more than 900 browser checks, run on every pull request and before every deploy. Next steps are in the [Postmortem](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/Postmortem.md#4-change-order-and-next-steps-elevate).

***

## 16 November 2026

### `FEATURE` Study session

`/study/$courseId` is a full study loop. A learner sees a word, types the answer or reveals it, sees a mnemonic, says how it went, and moves on until the session ends.

* **Session layout.** Study sessions drop the app sidebar. A sticky header holds Exit (and Escape), the course title, words left, a progress bar and the Theme menu. Refs [#48](https://github.com/hereisphil/lingoblack/issues/48) via [PR #145](https://github.com/hereisphil/lingoblack/pull/145)
* **Study card.** The term with its part of speech and a pronunciation button, a typed answer checked for typos and missing accents (Correct, typo, accent, Not quite), and a Reveal answer path on Space. Response time pauses while the tab is hidden. Refs [#49](https://github.com/hereisphil/lingoblack/issues/49) via [PR #150](https://github.com/hereisphil/lingoblack/pull/150)
* **Mnemonic frame.** Under the revealed answer: a 4:3 picture with a fallback, the story with the term and its sound-alike keyword highlighted, the author and upvotes, and arrows through each word's community mnemonics. Stories are stored as typed parts, never parsed markup. Refs [#50](https://github.com/hereisphil/lingoblack/issues/50) via [PR #155](https://github.com/hereisphil/lingoblack/pull/155)
* **Outcome dock and summary.** Plain, first-person choices instead of Anki grade names, each saying when the word comes back ("Back in 5 days"). Enter confirms the default and 1 to 4 pick by position. The session ends with "All done!", words studied, the share remembered the first time, active minutes and the next review. Refs [#51](https://github.com/hereisphil/lingoblack/issues/51) via [PR #159](https://github.com/hereisphil/lingoblack/pull/159)

### `FEATURE` FSRS scheduling in `@workspace/core`

`packages/core` is back with the logic the study loop runs on, so the browser and the API grade and schedule the same way.

* The Evaluator rates a typed answer exact, near or wrong. The Rating Mapper turns Memli's outcomes (missed, tough, got it, easy) into FSRS ratings. Scheduling is FSRS-7 through `ts-fsrs`, seeded so the same review always gives the same schedule. A pure session reducer sends a missed word to the back of the queue until it sticks.
* Response time only ever nudges silently and never lowers a grade. A lint rule keeps `ts-fsrs` out of `apps/web`.
* Node 26 LTS is pinned locally and in CI, because `ts-fsrs` v6 needs Node 24 or later.
* See merged **[PR #149](https://github.com/hereisphil/lingoblack/pull/149)** — Refs [#132](https://github.com/hereisphil/lingoblack/issues/132)

### `FEATURE` Hono API and saved reviews

Progress now survives a refresh. `apps/api` is a Hono app on a Cloudflare Worker with a Drizzle schema on D1, and the web app reads and writes through it.

* `GET /api/courses`, `GET /api/courses/:courseId/study`, `POST /api/reviews` and `GET /api/history` validate input and output with shared `@workspace/schemas` Zod contracts and answer errors as stable codes (`{ "error": { "code": "..." } }`). Vite proxies `/api/*`, so the browser stays same-origin.
* D1 holds four seeded courses (16 words, 6 mnemonics) for `usr_prototype_01`, all eleven FSRS-7 fields per word, and a `reviews` log written in the same batch as the progress. The server's clock decides when a review happened, and a client-made `reviewId` makes a retry count once.
* The dashboard's week, days of study, reviews remembered and new words this month come from real history in the learner's time zone. No prototype data is left on the live dashboard.
* "Deck" is now "course" in code, schemas, tables and docs, matching the UI.
* CI fails when the Drizzle schema changes without a migration, and a test guards against D1's cascade delete when a table is rebuilt.
* See merged **[PR #160](https://github.com/hereisphil/lingoblack/pull/160)** and **[PR #161](https://github.com/hereisphil/lingoblack/pull/161)** — Refs [#106](https://github.com/hereisphil/lingoblack/issues/106), [#112](https://github.com/hereisphil/lingoblack/issues/112)

### `ANNOUNCEMENT` Staging runs the API

[memli-staging.thereisphil.workers.dev](https://memli-staging.thereisphil.workers.dev/) now serves the whole Week 3 build. The gate Worker checks basic auth, then sends `/api/*` to `memli-api-staging` through a service binding, so the API has no public URL. The staging deploy applies D1 migrations, deploys the API, then deploys the gate. Production has no API yet and answers `/api/*` with a JSON 503.

* See merged **[PR #164](https://github.com/hereisphil/lingoblack/pull/164)**, **[PR #166](https://github.com/hereisphil/lingoblack/pull/166)** and **[PR #167](https://github.com/hereisphil/lingoblack/pull/167)** — Refs [#165](https://github.com/hereisphil/lingoblack/issues/165)

### `DX` Guardrails and upkeep

* **Accessibility and i18n in CI.** jsx-a11y rules, a ban on hard-coded UI strings and on formatting outside `Intl`, and Playwright + axe (WCAG 2.2 AA) on every preview in both themes. See merged **[PR #142](https://github.com/hereisphil/lingoblack/pull/142)**
* **Design floors.** Lint rules block text under 14 px, physical direction classes, CSS `order`, raw colors, buttons under 44 px and em dashes in UI copy. Specs check rendered sizes and retired words on every preview. See merged **[PR #157](https://github.com/hereisphil/lingoblack/pull/157)** — Refs [#156](https://github.com/hereisphil/lingoblack/issues/156)
* **Typecheck that checks.** `bun run typecheck` in `apps/web` had been checking no files. It now checks both of its projects. See merged **[PR #154](https://github.com/hereisphil/lingoblack/pull/154)** — Refs [#153](https://github.com/hereisphil/lingoblack/issues/153)
* **Shorter comments.** A lint rule caps comments at two lines, and every `useEffect` was reviewed. See merged **[PR #162](https://github.com/hereisphil/lingoblack/pull/162)** — Refs [#146](https://github.com/hereisphil/lingoblack/issues/146)
* **Dependencies.** Everything in range is updated, Worker types come from `wrangler types` (CI fails when they're stale), and a weekly workflow opens one update PR into `dev`. See merged **[PR #163](https://github.com/hereisphil/lingoblack/pull/163)** — Refs [#148](https://github.com/hereisphil/lingoblack/issues/148)

### `SECURITY` Module 3 compliance and security audit

Audited the API against the OWASP Top 10 and wrote down what it enforces in [`docs/security.md`](./docs/security.md). Research notes: [`docs/research/R9-Notes.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/research/R9-Notes.md).

* **Tighter input checks.** JSON bodies must be sent as `application/json`, which a cross-site form can't do. The `:courseId` path param goes through a schema too, and every id is capped at 64 characters.
* **Safer mnemonics.** Story parts, alt text and names have max lengths, and a picture must be a path on Memli's own origin, so `javascript:`, `data:` and other hosts are refused.
* **Sign-in checklist for Week 4.** Secrets, cookie and session rules, CSRF, rate limiting tuned for Workers (D1 storage, Cloudflare's client IP header), passwords, Google OAuth and passkeys, each to be proved by a test in #108 and #107.
* **Filed what's left:** security headers and a CSP ([#168](https://github.com/hereisphil/lingoblack/issues/168)), rate limiting and CSRF guards before sign-in ([#169](https://github.com/hereisphil/lingoblack/issues/169)), Terms, Privacy and a Code of Conduct ([#170](https://github.com/hereisphil/lingoblack/issues/170)), and pinned GitHub Actions ([#171](https://github.com/hereisphil/lingoblack/issues/171)).
* Refs [#111](https://github.com/hereisphil/lingoblack/issues/111)

### `DOCUMENTATION` Week 3 milestone summary

Replaced the `359 MS 3` plan with a summary of what landed. Both items that slipped from Week 2, the session layout (#48) and the study card (#49), shipped first. The mnemonic frame (#50), outcome dock (#51), FSRS core (#132), Hono API and D1 (#106) and saved reviews (#112) all shipped, and staging runs the API (#165). The Module 3 innovation research, the API compliance and security audit, and the security checklist for Week 4's sign-in are all done (below), which completes #111.

* Refs [#111](https://github.com/hereisphil/lingoblack/issues/111)

***

## 14 November 2026

### `FEATURE` Dashboard redesign

`/dashboard` now has one focal point. A navy study hero names the course, shows one large number ("16 words to review") and the time it takes, and holds the only amber button on the screen, "Start review". Its count always matches the session the button opens. Everything else got quieter and plainer.

* **Dark mode is real.** The app follows the device setting with no flash of the wrong theme, and a visible Theme control (Match my device, Light, Dark) sits at the foot of the sidebar and in the phone top bar. The old hidden `d` key is gone.
* **Color rebuilt.** Three-tier OKLCH tokens (primitives, light and dark roles, utilities) with a deep navy dark theme. A Vitest check measures every text and control pairing against WCAG 2.2 and APCA in both themes (216 checks). Focus is a solid 2 px outline everywhere.
* **Plain words.** Course, words, to review, learned and Dashboard replace deck, cards, due, mastered and Decks. The greeting is one line. About 84 words in the main area, down from 217.
* **Calmer page.** This week shows seven day marks (a check for a goal day, a ring for a partial day, an empty circle for no study) and "12 days of study", which forgives one day off ("never miss twice"). Other courses are compact rows with one status line and a 44 px Review or Learn link, five at a time; a Studying menu filters them when there are many. One warm tip card offers to practice the tricky words. "Your progress" is a closed disclosure with a table.
* **Built for everyone.** Links are links, every target is 44 px, a skip link comes first, the page title is "Dashboard · Memli", the hero fits a phone's first screen, and a DEV-only `?pseudo=long|cjk|rtl` switch checks layouts for translation. axe runs on every preview state in both themes at desktop and 375 px.
* Plan and research: [`docs/designs/REDESIGN.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/designs/REDESIGN.md) and [`docs/designs/redesign-research/`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/designs/redesign-research). See merged **[PR #152](https://github.com/hereisphil/lingoblack/pull/152)** — Refs [#151](https://github.com/hereisphil/lingoblack/issues/151)

***

## 07 November 2026

### `FEATURE` Study dashboard

`/dashboard` now answers "what should I study right now, and how long will it take?" instead of showing an equal-weight deck grid. A Today panel leads with the cards due, the time they take, and one primary action. The deck that needs attention most gets a larger card, and the rest sit in compact rows sorted by need. A This week aside shows the daily goal, the streak, and words that keep slipping. Learners with decks in two or more languages can filter by the language they're studying.

* The daily goal counts new cards as well as reviews, and finishing everything scheduled counts as meeting it, so a learner who remembers well isn't penalized when FSRS schedules fewer reviews. A caught-up learner can opt into 10 more new words or tricky-word practice.
* Strings are whole-sentence templates formatted through `Intl` (numbers, plurals, durations, relative times, weekday names), ready for an i18n library.
* Checked with axe in light and dark themes, a keyboard walk, 320 px and 200% zoom, and reduced motion. Dark muted text and the Pro badge now meet 4.5:1 contrast.
* The plan and a DEV-only `?preview=` switcher for each edge state live in [`docs/designs/dashboards/PLAN.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/designs/dashboards/PLAN.md). The data stays a typed prototype seed until the API lands (#112).
* See merged **[PR #140](https://github.com/hereisphil/lingoblack/pull/140)** — Refs [#47](https://github.com/hereisphil/lingoblack/issues/47)

### `DOCUMENTATION` Week 2 milestone progress

Recorded what `359 MS 2` actually shipped versus what slipped. The week landed the prioritized learner dashboard (#47 via PR #140) and the earlier FSRS plan reset in `@workspace/core` (#130). Dashboard metrics (#46) already closed under `359 MS 1`. Session layout (#48) and core study card display (#49) moved to `359 MS 3`; `/study/$courseId` stays a mode-aware placeholder (`review` / `learn` / `practice`) until those land. Module 2 business-case and product-metrics notes remain under [#109](https://github.com/hereisphil/lingoblack/issues/109).

* Refs [#109](https://github.com/hereisphil/lingoblack/issues/109)

***

## 01 November 2026

### `FEATURE` Dashboard metrics

`/dashboard` shows how many cards are due, terms learned, the daily goal, and progress for consistency, retention, new cards, and rank. Those counts stay a typed prototype seed until the API lands (#112). This work now sits in `359 MS 1`.

* See merged **[PR #128](https://github.com/hereisphil/lingoblack/pull/128)** — Refs [#46](https://github.com/hereisphil/lingoblack/issues/46)

### `DOCUMENTATION` Week 1 milestone summary

Replaced the `359 MS 1` plan with a short summary of what landed: `Section`, `Heading`, and `Text` (#105), the prototype sign-in bypass (#110), the dashboard shell and metrics overview (#45, #46), and the Change Order (#104).

* Refs [#104](https://github.com/hereisphil/lingoblack/issues/104)

***

## 2 November 2026

### `DX` Reset `@workspace/core`; adopt FSRS (`ts-fsrs`)

Cleared premature hand-rolled SM-2 scaffolding from `packages/core` (nothing in `apps/web` imported it yet). Left a plan-only README: wrap [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) inside `@workspace/core` when MS 3 needs grading. Aligned `docs/`, root course docs, and Cursor rules.

* Refs [#130](https://github.com/hereisphil/lingoblack/issues/130)

***

## 28 October 2026

### `DOCUMENTATION` WDV359 Change Order & Prototype-First Roadmap

Added `## Change Order` sections to [`docs/ProjectProposal.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/ProjectProposal.md) and [`docs/TechStack.md`](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/TechStack.md) for Project & Portfolio V (`1.4 Requirements - Change Order`), and aligned the 4 weekly milestones (`359 MS 1`–`359 MS 4`) around a **Prototype-First** sequence:

* **Weeks 1–3 (`359 MS 1`–`359 MS 3`)** focus entirely on the core language-learning prototype: reusable `<Section>`, `<Heading>`, and `<Text>` primitives in `@workspace/ui` (#105), a temporary `/signin` Prototype Mode bypass with a seeded test user (`usr_prototype_01`) via `useViewer()` (#110), the `/dashboard` shell and deck grid (#45–#47), the `/study/$courseId` flashcard & mnemonic session UI (#48–#51), and persistent FSRS review tracking via Hono + Drizzle + Cloudflare D1 (#106, #112) — SRS scheduler decision later recorded as `ts-fsrs` in `@workspace/core` (#130).
* **Week 4 (`359 MS 4`)** replaces the prototype bypass with real Better Auth Email/Password (#108) and Google OAuth / Passkeys (#107), gates `TanStackRouterDevtools` to development only (#113), and promotes the verified Beta release (`dev → stage → main`, #114–#115).
* Removed unused WDV349 boilerplate directories (`dev/portfolio/` and `.github/ISSUE_TEMPLATE/`) and updated repository and monorepo documentation (`README.md`, `docs/`, `.cursor/rules/`).

***

## 27 October 2026

### `DX` Verify before deploy

Pull requests into `dev`, `stage`, and `main` now run a `validate` check (`.github/workflows/verify.yml`): Prettier, TypeScript (app packages and the Worker entry, which Turbo does not typecheck), ESLint, Vitest, Knip, a production build, and a Wrangler staging dry-run. Staging and production deploys run that same check before they ship.

* The staging workflow records a GitHub deployment on the `staging` environment. It had been pointed at `stage`, so a required deployment on `main` could never succeed. Production records the `production` environment.
* `stage` requires the `validate` check, signed commits, and a linear history. Squash merges keep that history and let GitHub sign the commit it creates.

### `SECURITY` Ready for a public repo

The root README now leads with Memli and no longer includes a student number. Staging basic-auth credentials stay in Cloudflare only: `.cf` is untracked and gitignored, and this changelog no longer points at it.

***

## 26 October 2026

### `DX` Vite cache ignored

Ignored `.vite`. Vite writes that directory beside the app only when it cannot find `node_modules`. The optimizer cache already lives under `node_modules`.

* See merged **[PR #99](https://github.com/hereisphil/lingoblack/pull/99)**

***

## 18 September 2026

### `FEATURE` Homepage rhythm

Brought the hero to eye level, enlarged the type, added a secondary call to action and Why Memli cards, and softened the page surface.

* See merged **[PR #96](https://github.com/hereisphil/lingoblack/pull/96)** — Closes [#95](https://github.com/hereisphil/lingoblack/issues/95)

### `DOCUMENTATION` Product decisions written down

Added roadmap, architecture, product UX, i18n, and mobile notes under `docs/`, plus short Cursor rules so later work follows those decisions instead of re-deciding them in chat.

### `DX` Merged branches delete themselves

A workflow deletes a feature branch after its pull request merges, and leaves `main`, `dev`, `stage`, `research`, `changelog`, and `portfolio` alone.

* See merged **[PR #97](https://github.com/hereisphil/lingoblack/pull/97)** — Closes [#94](https://github.com/hereisphil/lingoblack/issues/94)

***

## 29 August 2026

### `DX` Shared Zod schemas

Added `@workspace/schemas` with the sign-in schema and web environment validation, so those contracts are not copied into the UI package.

* Closes [#83](https://github.com/hereisphil/lingoblack/issues/83)

### `DX` Spaced-repetition tests

Added `@workspace/core` and Vitest. The first tests cover SM-2 card grading. Domain logic stays out of React so a later API or mobile client can reuse it.

* Closes [#84](https://github.com/hereisphil/lingoblack/issues/84)

***

## 25 August 2026

### `DX` Knip

Added Knip to flag unused files, exports, and dependencies, and removed unused UI packages (`zod`, `geist`, `lucide-react`, and a few tooling deps that did not belong in `@workspace/ui`). CI runs it now; it is still not a local git hook.

* Closes [#82](https://github.com/hereisphil/lingoblack/issues/82)

***

## 02 August 2026

### `DX` One TypeScript config, format, and git hooks

* `@workspace/typescript-config` is the strict base that `web`, `ui`, and the Worker extend. Closes [#79](https://github.com/hereisphil/lingoblack/issues/79).
* Prettier has an ignore file and `format:check`. ESLint stays compatible with it. Closes [#80](https://github.com/hereisphil/lingoblack/issues/80).
* Lefthook formats and lints staged Memli files before commit, and typechecks before push. Hooks live at the repo root because Git hooks are repo-scoped. Closes [#81](https://github.com/hereisphil/lingoblack/issues/81).

***

## 01 August 2026

### `FEATURE` Marketing layout on a phone

Rebuilt the marketing nav with scroll-to-top and an accessible hamburger menu (animated open/close). Moved the Why Mnemonics heading and copy above the flashcard demo so the section reads on a narrow screen. The Vite dev server listens on the local network so a phone on the same Wi-Fi can open it.

### `DX` Shared ESLint and editor rules

Added `@workspace/eslint-config` and applied it to `web` and `ui`, including explicit return types. Added Cursor rules for this repo: branch names, commit messages, and no commit or push unless asked. Documented which GitHub account can access this repo.

* Closes [#78](https://github.com/hereisphil/lingoblack/issues/78)

***

## 29 June 2026

### `SECURITY` Staging Password Protection

Added HTTP Basic Auth in front of the **staging** environment so pre-release builds stay private. Production is unaffected and remains publicly accessible.

* Added a zero-dependency Cloudflare Worker guard at `src/index.ts` that intercepts staging requests and prompts for credentials before serving the Vite build.
* Updated `wrangler.jsonc` to register the Worker entrypoint, add the `ASSETS` binding, and scope `run_worker_first: true` to the staging environment so the guard runs *before* static assets are served (the default serves assets first and would bypass the gate).
* Credentials live only as Cloudflare secrets (`BASIC_AUTH_USER` / `BASIC_AUTH_PASS`). They are not stored in the repository.

### `ANNOUNCEMENT` Rebrand: Mnemno → Memli

Rebranded the entire web app from **Mnemno** to **Memli**. The name change had been flagged as likely in the README, and this resolves it.

* Renamed the monorepo directory from `dev/mnemno` to `dev/lingoblack`.
* Updated all user-facing brand text across the UI (nav, footer, sign-in, about page, page title, copyright).
* Updated the root package name and Cloudflare Worker names (`memli` / `memli-staging`) in `wrangler.jsonc`. Live URLs become [memli.thereisphil.workers.dev](https://memli.thereisphil.workers.dev/) and [memli-staging.thereisphil.workers.dev](https://memli-staging.thereisphil.workers.dev/) on next deploy.
* Refreshed the root README with the new name, paths, and URLs.

***

## 28 June 2026

### `FEATURE` Sign-In Page

Built out the sign-in screen using shadcn/ui Card, Input, and Label components. Added a Back to Home link and wired up a shared footer nav.

* See merged **[PR #64](https://github.com/hereisphil/lingoblack/pull/64)** (*Sign-in page*) — Closes [#44](https://github.com/hereisphil/lingoblack/issues/44)

### `FEATURE` Landing Page Sections

Finished the marketing landing page with Hero, Why Mnemonics, and Features sections in prototype order. Added a static FlashcardDemo component and updated Nav/Footer to use hash links instead of buttons.

* See merged **[PR #63](https://github.com/hereisphil/lingoblack/pull/63)** (*Hero component*) — Closes [#43](https://github.com/hereisphil/lingoblack/issues/43)

### `REFACTOR` Shared Footer Nav

Created `site-footer-nav.tsx` as a reusable footer link component. Refactored the marketing footer and sign-in page to use it.

***

## 27 June 2026

### `ANNOUNCEMENT` Cloudflare Deployment

Set up Wrangler and GitHub Actions for automatic deploys to Cloudflare Workers.

* **Staging:** [mnemno-staging.thereisphil.workers.dev](https://mnemno-staging.thereisphil.workers.dev/) — deploys on push to `stage`
* **Production:** [mnemno.thereisphil.workers.dev](https://mnemno.thereisphil.workers.dev/) — deploys on push to `main`

### `FEATURE` Nav & Footer

Built the marketing navbar with logo, main nav links, and a Get Started CTA. Scaffolded the footer with about, community, pricing, privacy, and terms links. Also stubbed out `/contact` and `/faq` routes to keep the build clean.

* See merged **[PR #58](https://github.com/hereisphil/lingoblack/pull/58)** (*Nav component*) — Closes [#42](https://github.com/hereisphil/lingoblack/issues/42)

### `FEATURE` Hero Section (WIP)

Completed the main heading, subtext, and CTA for the Hero. Slight variation from the prototype — no badge and no caption under the CTA.

### `DOCUMENTATION` README Update

Updated the repo README with live app URLs and deployment info.

* Closes [#52](https://github.com/hereisphil/lingoblack/issues/52)

***

## 26 June 2026

### `FEATURE` TanStack Router

Installed and configured TanStack Router with pathless layouts for marketing, auth, and app sections. Created the root layout wrapper and basic static routes. Set the app to default to light theme.

* See merged **[PR #55](https://github.com/hereisphil/lingoblack/pull/55)** (*TanStack Router*) — Closes [#41](https://github.com/hereisphil/lingoblack/issues/41)

### `DOCUMENTATION` R6 Research Notes

Finished notes on ESLint, Husky, and Git hooks.

* See merged **[PR #54](https://github.com/hereisphil/lingoblack/pull/54)** (*R6-Notes*)

***

## 25 June 2026

### `FIX` Prototype Image Display

Fixed a few prototype images that weren't showing on GitHub. The filenames had square brackets `[]` in them which broke the markdown image paths.

***

## 21 June 2026

### `ANNOUNCEMENT` Monorepo Initialized

I successfully launched the core project codebase architecture for Mnemno, bootstrapping a highly optimized modern monorepo build setup using the official **shadcn/ui** Vite installation instructions ([here](https://ui.shadcn.com/docs/installation/vite)).

* Deployed `dev/mnemno` structural repository.
* Updated the `globals.css` to match my prototype's style tile.
* All other configeration came pre-configured through the shadcn/ui installation.
  * See merged **[PR #39](https://github.com/hereisphil/lingoblack/pull/39)** (*Issue32 shadcnui scaffold*)

### `DOCUMENTATION` Milestone 3 Planning Backlog Published

I mapped out the front-end core features directly to GitHub Issues.

* **Frontend Issues Deployed:** Opened 6 dedicated system feature track issues detailing exact execution parameters:
  * `Routes #33`: Type-safe route parameters handled via TanStack Router.
  * `Component #34`: Marketing landing views and interactive concept layouts.
  * `Component #35`: Isolated client auth panels layout screens.
  * `Page #36`: Responsive user decks dashboard and statistics widgets.
  * `State #37`: Client identity session state wrapping Better Auth hooks.
  * `State #38`: Optimistic UI card caching filters using TanStack Query.
* See Milestone: [Front-end I](https://github.com/hereisphil/lingoblack/milestone/6), and Milestone: [Front-end II](https://github.com/hereisphil/lingoblack/milestone/7).

***

## 19 June 2026

### `DOCUMENTATION` Milestone 3 Design Theory & Production Planning Research Logs Merged

I finalized and compiled the deep structural research files exploring product delivery lifecycles, atomic components, and interaction behaviors.

* **Design Heuristics (R4-Notes.md):** Documented visual safety parameters targeting the mitigation of coercive dark design patterns, integration rules for accessible focus-trapped dialog modals, and the application of Laws of UX (Miller's and Fitts's Laws).
* **Plans for Production (R5-Notes.md):** Synthesized structural REST API mapping patterns, task scaling metrics using GitHub Issues, and modular layout rules matching Atomic Web Design configurations.
  * See merged **[PR #30](https://github.com/hereisphil/lingoblack/pull/30)** (*Research*) — Successfully resolves and **Closes [#23](https://github.com/hereisphil/lingoblack/issues/23) and [#25**](https://github.com/hereisphil/lingoblack/issues/25).

***

## 18 June 2026

### `DESIGN` Wireframe to Prototype Migration

I cleaned up of the project repository's design folder tree and created an interactive Figma Prototype of the Mnemo app.

* **Prototype Files:** Added 8 high-fidelity layout screens mapping core workspace views (`01 - Landing page.png` through `08 - Style Tile.png`) into a clean repository folder structure located at `docs/designs/prototypes/images/`.
  * See merged **[PR #29](https://github.com/hereisphil/lingoblack/pull/29)** (*Designs*).

***

## 12 June 2026

### `DOCUMENTATION` Milestone 2 Research Logs Merged

Finalized and merged the academic technical research files into the dev branch.

* **Structure & UI Flow (R2-Notes):** Data regarding low-fidelity wireframing strategies, anti-patterns within the "Greybox" philosophy, and responsive website constraints.
* **Style & Identity Systems (R3-Notes):** Documented visual design principles analyzing Style Tiles, brand font selection psychology, color symbolism, and background textures.
* **Workflow Verification:** Successfully reviewed and merged via following FBWF principles.
  * See merged [PR #16](https://github.com/hereisphil/lingoblack/pull/16) (*Merge R2/R3-Notes.md*)

### `DESIGN` Low-Fidelity Interactive Wireframes Deployed

Successfully mapped out the UI/UX for the Mnemno core application interfaces.

* **Assets:** Generated and uploaded the Markdown file (`wireframe.md`), AI-prompt source (`prompt.txt`), and images (`.webp`).
* **Location Mapping:** Files are committed directly into the designated project directory at `docs/wires/`.
  * See merged [PR #17](https://github.com/hereisphil/lingoblack/pull/17) (*Added wireframe.md, prompt.txt, and webp files*)

### `DESIGN` Brand Style Tile

Published the initial style tile with the intended look-and-feel.

* **Brand Kit Publication:** Generated `StyleTile.md` and included an image (`StyleTile.png`) to establish baseline color typography hierarchies, UI components, and theme states.
* **Directory:** All documentation and assets are stored within `/docs/designs/style-tile`.
  * See merged [PR #18](https://github.com/hereisphil/lingoblack/pull/18) (*Style Tile*)

### `ANNOUNCEMENT` GFiletree Schema Updated

Updated our repository file tree map to preserve strict tracking with the newly introduced design, style, and wireframe assets.

* See merged [PR #21](https://github.com/hereisphil/lingoblack/pull/21) (*Update Filetree*)

***

## 06 June 2026

### `ANNOUNCEMENT` Branches initialized & Documentation updated

* **Trunk Line & Environment Routing:** Established stable branch tracks:
  * `main`: Production-ready layer; completely locked to ensure zero unstable deployments.
  * `stage`: The pre-flight staging area used for end-to-end integration verification before production.
  * `dev`: The central staging sandbox where upcoming features are pull-requested, combined, and sanity-checked.
* **Isolated Feature Tracks:** Configured rolling workspace tracks built off the `dev` branch:
  * `research`: Ongoing technical learning, syntax tracking, and code safety analysis (`docs/research/R1-Notes.md`).
  * `proposal`: Scoping, target market definition, and product positioning tracking (`docs/ProjectProposal.md`).
  * `portfolio`: Dedicated asset bucket (`dev/portfolio`) for code curation, refactoring, and portfolio review work throughout the course cycle.
  * `changelog`: Current active branch hosting system modifications and historical engineering tracking records (`docs/changelog.md`).
  * `filetree`: Tracking the entire ecosystem of the repo's file direcotry (`docs/file.tree`).
* **Docs: Tech Stack Defined:** formally outlined the modern, edge-native technical architecture for Mnemno
  * See closed [PR #6](https://github.com/hereisphil/lingoblack/pull/6)
  * See [docs/TechStack.md](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/TechStack.md) for full details.
* **Docs: Project Proposal Published:** formalized the directional scope, user metrics, and baseline requirements for the community-driven mnemonic language platform.
  * See closed [PR #6](https://github.com/hereisphil/lingoblack/pull/6)
  * See [docs/TechStack.md](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/TechStack.md) for full details.
* **Docs: Assigned and Personal Research Completed:** documented reserach on Feature Branch Workflow (FBWF) and Minimum Release Age in Bun Runtime.
  * See [docs/research/R1-Notes.md](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/research/R1-Notes.md) for full details, on the `research` and `dev` branches.
* **Docs: Changelog created:** formulally documented weekly changes.
  * See [docs/changelog.md](./CHANGELOG.md) for full details, on the `changelog` branch and `dev` branches.
