# Product UX

**Related:** [roadmap.md](./roadmap.md) · [architecture.md](./architecture.md)

UX is the **highest priority** for consumer-facing decisions. This document locks the navigation and session behaviors that prevent “clever” architecture from harming non-technical learners.

**Brand note:** Copy says LingoBlack (#215, [rebranding/decision.md](./rebranding/decision.md)); the rules are brand-agnostic.

---

## Primary user

Someone who wants to **learn vocabulary with mnemonics**, not someone who wants to understand deployables, subdomains, or “which site am I on?”

Design for:

- One website to remember
- Obvious “start learning” / “continue” actions
- Marketing that remains available after signup (trust, pricing, blog, sharing links with friends)

---

## The one-site rule

Learners use **`{brand}.com`**.  

They do **not** need:

- `app.{brand}.com`
- Bookmarks to a different hostname for “the real product”
- Instructions like “make sure you’re on the app subdomain”

The API may live on `api.{brand}.com`. That hostname is for clients and developers, not for learner navigation.

---

## Homepage (`/`) policy

### Required behavior

1. **`/` is always a valid marketing entry** (or a soft logged-in welcome that still exposes marketing intent).
2. **Never** require logout to view marketing content.
3. **Never** hard-lock `/` so that every authenticated visit is forced into the dashboard with no way back except logout.

### Allowed behaviors

| Behavior | Allowed? | Notes |
| --- | --- | --- |
| Anonymous `/` → full marketing landing | ✓ | Default |
| Logged-in `/` → same marketing landing + **Open app** / **Dashboard** in nav | ✓ | Preferred simple model |
| Logged-in `/` → soft “Welcome back” hero + primary **Open app** CTA + links to pricing/blog | ✓ | Optional polish |
| Logged-in `/` → HTTP hard redirect to `/dashboard` with no marketing access | ✗ | Vercel-style footgun |
| Logged-in `/pricing` → forced redirect to app | ✗ | Marketing pages stay public |

### Why this matters

Products that steal the homepage after login train users to fight their tools (“I just wanted the pricing page”). Language learners will share the root URL; it must remain a safe landing for everyone.

---

## Authentication flows

### Sign-in / sign-up entry

- **Every account starts from a course** (decided 2026-11-22, #198). The only way into `/signup` is a course's **Start learning**, so a new learner always lands in a session, never on an empty dashboard. This holds while sign-up is invite-only (#191). Once the first words are on (#386, below), **Start learning** opens the course's first round instead, and the way into `/signup` is that round's **Create an account**. The form still names the course and returns to it, so the rule holds: the account comes after the first words, not before them.
- The home hero's one main action is the amber **Pick your first course**, to `/courses`, with "See every course first. No account needed." under it. A signed-in learner's reads **Go to your dashboard**, to `/dashboard`, with no hint (#238). It is the same button, not a redirect: `/` stays the marketing page for everyone. Until the session answers, the button holds its place unseen, so the page doesn't jump when it settles. The page ends on a black closing band with the same button (#292). The marketing header has an amber **Browse courses** for visitors (from 1280 px, and at the end of the phone menu), absent while the hero's or the closing band's button is on screen, so a screen never shows two. On other marketing pages the footer's **Start learning free** opens `/courses` too; the homepage's footer is links alone. **Sign in** goes to `/signin`, and a signed-in learner can sign out from the header's account menu without leaving the page (#292).
- `/signin`'s **Create an account** opens `/courses?welcome=true`. When sign-in's `redirect` is a course's study path, the visitor already picked one, so it goes to `/signup` with that path instead.
- `/courses?welcome=true` greets a visitor with the three steps (pick a course, make your account, learn your first words) above the usual list, and says whether an invite code is saved for the form or that one is needed. A signed-in learner with the param sees the normal catalog.
- `/signup` opens only when its `redirect` names a published course (`requireCourse` in `apps/web/src/routes/_auth/signup.tsx`). Anything else, a typed address or an invite link (`/signup?invite=CODE`) included, goes to `/courses?welcome=true`. The invite code is kept for the tab first, so it fills the field once a course is picked. The card says which course comes next.
- Auth screens should feel on-brand. Each has a back link above the card: to the course sign-up leads to, or home.

### The first words, before an account (#193)

**Decided 2026-12-23. The session page and keeping the answers are built, and switched off** (#385, #386, #387). The counts are built too (#388). The watched visits (#390) are still to do. Until it is switched on, a visitor makes an account first, as above. It stays off until sign-up opens, and goes on with it.

**Built (#386), behind one switch:**

- **The page is `/first-words/$courseId`**, beside `/study/$courseId`, which still needs a session. It is client-rendered from the public catalog (`GET /api/catalog/:courseId`, #385), `noindex`, and never prerendered. A signed-in learner who opens it goes to the course's page, where their own buttons are.
- **It is the learn session itself**, not a copy: the same screen and the same reducer (`SessionWorkspace`), on the course's first 5 words, each new. A visitor meets them with their stories, then practices them. A story shows no author or votes, because the public catalog sends neither.
- **What needs an account is not there.** No Feedback, no settings for the course, no dashboard link, no "Learn more words", no "Study these words again", and no date for the next review. **Exit** and Esc go back to the course's page. No answer is sent anywhere: each waits in the browser (#387, below).
- **The summary asks.** Under the round's result, a card reads "Save your words", with **Create an account** as the main action (Enter takes it). The button comes straight after the heading, and the card's text under it: with the text first, the button started below the first screen of a real phone (406 by 701 with the browser's bars showing), where a visitor would never see it. A browser test holds it on the first screen at 375 by 667. The text promises what #387 does, and says how long: "Your answers wait on this device for 3 hours." The same link sits quietly in the session's header, where a learner has Feedback. Both open `/signup` with the course's learn session as the return path, like the course page's button did. Leaving the page asks nothing.
- **The course page's Start learning opens it** for a visitor, and the line "First, you'll make an account." goes away. A signed-in learner's buttons don't change.
- **Copy says "the first words"**, never "trial": that word already means the rendering trial (#299), and "no trial" in the paid sense.
- **The switch** is the build flag `import.meta.env.FIRST_WORDS`, read through `firstWordsOpen()` in `apps/web/src/lib/first-words.ts`. It is off unless the web app is built with `VITE_FIRST_WORDS=1` (`apps/web/build-flags.ts`), and no workflow sets that. Off, the course page is as it was and the address is the not-found page. To see it locally: `VITE_FIRST_WORDS=1 bun run dev`. Browser tests turn it on per page, in the dev and browser-test builds only ([dx-tooling.md](./dx-tooling.md#staging-vs-production)).

**Built (#387), behind the same switch:**

- **Their answers stay in their browser**, for 3 hours at most, without the text they typed. The server stores nothing new about them until they sign up. 13+ and the Terms stay at sign-up. Storage is `localStorage`, so a confirmation link that opens a new tab still finds them. A new round replaces the old answers once it has one of its own.
- **A new account saves every answer** in one request, before its first session opens, so that session teaches words 6 to 10 and not the same five. It happens at the account's first signed-in moment: after `/signup` where account emails are off, and on `/email-confirmed` after a first confirmation or for a new Google account.
- **If the save fails, the learner goes on.** The answers stay, named for the account, and the next signed-in page sends them again. Each answer's id was made with the answer, so sending twice saves once.
- **Signing in to an existing account drops them**, and so does signing out. On a shared computer it may be someone else. Answers for another course than the one signed up for are dropped too. Nothing offers to add them.
- The Privacy Policy says what waits on the device and for how long. The rules and their limits are in [security.md](./security.md), "A visitor's first answers wait in their browser".

**Built (#388):**

- **We count** visitors who open a course, start, finish, make an account and come back the next day. [analytics.md](./analytics.md#the-first-words-five-numbers) says where each number is read.

**Still to do:**

- **Five watched first visits** before the switch goes on, and five after (#390).

Rejected for the page: a second session screen for visitors (two to keep alike), a guest's own dashboard, and a runtime setting from the API as the switch (one more public answer to cache and wait for, where a build flag costs nothing).

Rejected: guest accounts on the server (rows and personal data before consent, and each guest gets a fresh daily cap), a one-word taste (the home page has it), asking after the first word or on leaving, and an A/B test (years at the traffic we plan for). Sources and the arithmetic: [research/study-before-signup.md](./research/study-before-signup.md).

### After successful login

- Send the user to the **canonical app home**: `/dashboard` (active study sessions live at `/study/$courseId`).
- Deep-link return URLs are fine (`?redirect=/study/korean-101`) when safe and same-origin.

### Prototype Mode and real sign-in

- While the prototype was built (#110), `/signin` had its inputs disabled and a "Skip & Continue to Prototype" button into `/dashboard`, so the study loop could be built before sign-in.
- Since #108, `/signin` and `/signup` are real forms on Better Auth, and the bypass is removed. A good sign-in lands on `/dashboard`. A good sign-up adds its course to the dashboard (`PUT /api/courses/:courseId/enrollment`), then opens that course's first words. If the add fails, the session still opens, and the first saved review adds the course (#174, #198).
- `/dashboard` and `/study/$courseId` need a session. A signed-out visitor is sent to `/signin?redirect=…` and returns to that page after signing in, or after signing up when the page is a course's session.
- The course catalog is public (#174). `/courses` and `/courses/$courseId` open signed out, with the marketing header. A visitor's only button on a course is **Start learning**, which goes to `/signup?redirect=/study/$courseId?mode=learn`, so they land in that course after signing up, not on the dashboard. **Add to my courses**, **Continue** and **Remove from my courses** show only to a signed-in learner, who sees the same pages with the app sidebar. A signed-in learner who opens `/signin` or `/signup` goes straight to `/dashboard`. The guards are `requireViewer` and `redirectViewer` in `apps/web/src/lib/session.ts`.
- **The marketing header keeps its place while the page loads** (decided 2026-12-22, #330). The session takes about half a second to answer, and the header is drawn before it.
  - The device remembers one thing for this: whether the last visit ended signed in. It is a yes or nothing in `localStorage` (`lingoblack.signed-in`, `apps/web/src/lib/session-hint.ts`), never who, and signing out removes it. Signing out also removes what the browser kept for the learner, their chosen mnemonics and the course invitations they set aside (`apps/web/src/lib/learner-storage.ts`). The Privacy Policy says so.
  - A visitor, and anyone on a first visit, gets **Sign in** at once. A learner gets a space the size of the avatar, and the avatar fills it. So the account has its final width from the first paint, on desktop and in the phone bar.
  - From 1024 px the links start beside the mark and the account ends the row. The room between them is the only part that changes width, so a wrong guess (signed out elsewhere, an expired session) swaps the account and moves Theme by its difference, and the links stay.
  - **Browse courses** fades in before Theme, in that room, and holds no space while it is absent. Theme and Sign in never move for it, and Sign in ends the row with no gap after it.
  - Rejected: holding an unseen Browse courses after Sign in, as #198 did (it left a 165 px gap, so the row looked off-center); links centered in the row (at 1280 px they leave 84 px before Theme, and the button needs 170, so the links would slide over every time it came); saving space for the account without a guess (Sign in is 86 px and the avatar 44).
  - The home hero's button still waits for the answer, unseen in its own place. `/courses` waits for the session before it draws anything, since it picks its frame from it, so its header is drawn once.
- `/` and the other marketing pages never redirect. The header shows **Sign in** to a visitor and the account menu, with **Dashboard**, to a learner. On `/`, the hero's button is the learner's way back too (#238).
- A session that ends mid-visit (any API answer of `UNAUTHORIZED`) is forgotten, and the guard sends the learner to `/signin` with a way back.
- In development only, a real `?preview=` snapshot (and the **Previews** menu) opens signed out. It shows a stand-in learner, and a study preview studies a fixture course (`study-fixture.ts`), so no one's data is read. A production build has none of this, and `apps/web/e2e/previews.spec.ts` checks the development side.
- The return path is only ever a path on this site. `//other.site` and `/\other.site` are dropped (`safeReturnPath`).

### After logout

- Land on `/` or `/signin` — either is acceptable; prefer `/` if you want a calm “you’re done” moment.

### Session-aware marketing chrome

When a session exists, marketing nav should emphasize:

- **Open app** or **Dashboard** (primary)
- Account / sign out as secondary

When anonymous:

- **Sign in** / **Get started**

Both see a **Courses** link to the public catalog (#174).

Do not replace the entire marketing nav with the authenticated app shell on `/`.

---

## App chrome vs marketing chrome

| Surface | Chrome |
| --- | --- |
| Marketing routes | Marketing `Nav` + `Footer` (current `_marketing` layout) |
| Course catalog (`/courses`, `/courses/$courseId`) | Marketing `Nav` + `Footer` for a visitor; the app shell for a signed-in learner (#174). After Phase 3 a visitor gets the static page, and a signed-in learner still gets the app shell (#178) |
| Auth routes | Minimal / branded; back to home; not the full app sidebar |
| App routes | App shell (sidebar/top bar as designed); not the marketing mega-footer |

Crossing from marketing → app should feel like entering the product, not like visiting a second website with a different visual identity. Shared **tokens and logo** matter more than shared layout components.

---

## Information architecture (learner-facing)

Suggested durable map (names can vary):

```text
Marketing
  /                 home
  /pricing
  /about
  /community
  /blog
  /contact
  /privacy  /terms

Public and product (open signed out; more buttons when signed in)
  /courses            the course catalog
  /courses/$courseId  a course overview: Start learning, or Add to my courses

Auth
  /signin  /signup  (+ password reset later)

Product
  /dashboard        home base (or /learn)
  /learn or /review session engine
  /settings         includes UI language + learning goals (see i18n.md)
  /settings/$courseId  one course's own settings, over Learning Settings (#315)
```

Avoid burying “continue studying” behind unrelated marketing modules.

---

## Parked ideas

Ideas cut on purpose, worth revisiting once the conditions are met.

| Idea | Why it waits | Revisit when |
| --- | --- | --- |
| **Rank card** on the dashboard (“Top 5% among Spanish learners”), dropped from #47 | Needs real cohort data, and comparison can discourage newer learners. If it returns, compare against the learner's own past or a cohort at the same stage, and consider an opt-out. | There are enough active learners per learning language for a percentile to mean something |

---

## Onboarding & empty states

When UX copy is written:

- Prefer plain language over developer metaphors (“deploy”, “workspace”, “org”).
- A new learner never meets an empty dashboard: every sign-up starts from a course and adds it (#198, see "Sign-in / sign-up entry"). The dashboard's `no-courses` state stays for a learner who removes every course, and points to `/courses`.
- Empty course lists should teach the next action in the user's **UI locale** once i18n exists.
- Mnemonics examples on marketing pages should eventually consider LATAM cultural fit ([i18n.md](./i18n.md)) — not only literal translation.

---

## Study sessions

- **A learn session teaches a word before it tests it** (#241). The learner meets 5 new words (`LEARN_BATCH_SIZE`), one card each with the term, its audio, meaning, example and mnemonic, and no test. Then those words come back as tests in a shuffled order. A missed word comes back later in the same round. When every word in the round is settled, the next 5 start. The daily 10 new words make two rounds.
- **Meeting a word saves nothing.** Its first practice is its first review, so the first FSRS rating comes from real recall, not from reading the answer. Leaving mid-batch loses only the meeting: the words are still new next time.
- **I already know it** sits on the meet card. It settles the word as known and skips both the teaching and the practice for it.
- Review and practice sessions don't meet anything. Those words were taught already.
- **A typing card is ready to type on a computer, and waits for a tap on a phone** (#239). With a mouse or trackpad the cursor is in the answer field as the card appears. On a touch screen the card opens with no keyboard, so the learner reads the word first, then taps the field. Browsers move a field above the keyboard only for a tap: focused from code, the keyboard covered it, and a short card had nothing left to scroll. The same goes for Resume and for an accent key pressed before the field (`opensPhoneKeyboard`). The app's own full keyboard is the exception: it keeps the phone's away, so its field takes focus. The cost is one tap a card. Rejected: keeping the focus and scrolling the field up ourselves, since iOS Safari's visual viewport isn't reliable enough for it.
- **R plays the word again** (#313), on any card with a speaker button: a word being met, a card that shows the word, a turned-over card and a listening card. In the answer field R is a letter, so **Alt+R** (Option+R on a Mac) plays from there too, and types nothing. With Sound off the key plays nothing: a learner who muted the session may have forgotten, so the card says "Sound is off. Turn on Sound to play words with R." in a `status` line, or "with Alt+R." on a card with an answer field, under the speaker, once, until the next card or until Sound is on. Focus stays where it was. A press on the speaker itself still plays (#269). Paused, the key does nothing at all, and a card that asks for the word has no speaker and no key. Not a toast: the app has none, and the line belongs to the card. Rejected: a bare letter alone, which the answer field takes, and Ctrl+Space, which switches the input source on macOS. Screen readers in browse mode keep single letters for themselves, so R reaches the page only in focus mode, and the speaker button stays the way in for them.

### Keyboard shortcuts on screen (#314)

The keys are what make a session fast, so each button in a session shows its own, all the time.

- **With a mouse or trackpad, always. On touch, never** (`ShortcutHint`). A learner who never hovers still learns the keys, and a phone has none to press.
- **Beside the label, inside the button.** Both wrap when a language needs the room, so a key never covers a word. On an outcome the key shares the name's line only, so the due time below has the button's whole width and the bar stays short. The speaker is a round icon with no room inside, so its key sits next to it.
- **A key shown is a key that works.** The amber outcome shows Enter and the others their number. Next to the speaker it is R, or Alt+R on a card with an answer field.
- **A narrow window leaves some out.** The header has its keys (Esc on Exit, P on Pause, F on Focus) from 768 px, and the bar of next steps once it is 448 px wide. Narrower, they would squeeze the labels or push the meaning off the first screen. The keys still work.
- **The keys never squeeze the course title.** The header is one row from 1024 px. Below that the title and progress have a row of their own.
- **A phone held sideways keeps one row.** Under 480 px of height, two rows would take the room the word needs. Exit, Pause, Sound and Focus are icons there, as on an upright phone, so the title still fits, and with a mouse the header leaves its keys out (the `sideways` variant in `packages/ui/src/styles/globals.css`).
- **Hidden from screen readers.** They get the same keys from `aria-keyshortcuts`.

Rejected: showing a key on hover only, showing it until the learner has used it a few times, and a "Show keyboard shortcuts" setting.

### Multiple choice (#137)

A word in review can be tested by picking from four: its meaning (`meaning-choice`), or the word from its meaning (`term-choice`). Detail: `packages/core/README.md`, "Exercises".

- **Only for words in review**, never a new word, which is always typed. The two choices together come up as often as one other exercise: picking is easier than recalling.
- **Wrong options are never also right.** They come from nearby words in the course, never another meaning of the same word or a word with the same meaning.
- **Wrong options look like the answer.** Words of the same part of speech come first, so "to eat" sits among other verbs and its "to" gives nothing away.
- **The gender waits for the answer.** A card that shows the meaning and asks for the word says "Noun", not "Noun · Feminine": the gender would give the article away (#311). A word that shares its meaning keeps it, since "friend" is *l'ami* or *l'amie*.
- **A right pick may be a guess.** The dock asks "Did you know it?": "No, I guessed" or "Yes, I knew it". Never "easy". A slow pick makes "No, I guessed" the default, a soft miss.
- **A wrong pick is missed**, and the word comes back with its options where they were. "Reveal answer" is there for a learner who doesn't know, so nobody has to guess.
- **Keys 1 to 4 pick.** Short options sit two to a row on a phone, so all four fit above the fold.

### Focus mode (#290)

A learner on a desktop can put the study session in full screen, so tabs, bookmarks and other windows are out of sight.

- **One click or one key.** **Focus** sits in the session header next to Sound, and **F** does the same from anywhere but the answer field. Browsers allow full screen only from a click or a key press, so it never starts on its own.
- **The whole page goes full screen**, not the session's root element. Menus and dialogs render in `body`, which a smaller full-screen element would hide, and the page keeps its own scrolling and sticky header. In the session route the page is the session.
- **The header keeps what studying needs:** Exit, the title and progress, Pause, Sound and **Leave focus**. Feedback and Theme step aside until focus mode ends.
- **Every way out returns to the same session, with nothing lost:** Leave focus, F, Esc, or the browser's own controls. The header follows `document.fullscreenElement`, not a flag of its own.
- **Esc:** in focus mode the first Esc leaves focus mode and a second exits the session. Some browsers end full screen on Esc themselves and still send the key, so an Esc that arrives with the browser's own exit is not counted twice.
- **It lasts the session:** the summary, the daily limit screen, "Study these words again" and "Learn 5 more" stay in full screen. Leaving the session, by Exit, Back to dashboard or the browser's back button, leaves full screen.
- **Only where it works.** The control is hidden where `document.fullscreenEnabled` is false, such as iPhone Safari. Below 640 px it is hidden until focus mode is on: a phone's top row has no room for it beside Feedback and Theme, and the feature is for a desktop screen.
- **Not remembered (decided 2026-12-11).** Each session starts normally. A remembered choice could only go full screen on the learner's next click, such as Start review, which turns a click meant for something else into a full screen they didn't ask for this time. Focus mode works because the learner chooses it, so it stays one click away instead. Revisit if learners ask for it.

### Grading settings (#133)

Most learners never see FSRS. Learners who want a say in it, such as polyglots, teachers or Anki users, choose how they grade and how much they review, in **Learning Settings**. The defaults are what every learner had before.

- **How you grade words:** **Guided** (default, `assistive`): the answer settles most of it, and the learner picks only what the app can't tell, such as typo or struggle. **Simple** (`simple`): missed it or got it, every time; a correct answer has one button, a wrong one "Continue". **Detailed** (`full`): all four outcomes after every word, even a wrong answer, labeled "Missed it", "Hard to recall", "Got it" and "Easy". The table of choices per answer is in `packages/core/README.md`.
- **FSRS names stay hidden unless asked for.** "Use classic flashcard button names" swaps every outcome label for Again, Hard, Good and Easy, in any mode. Nothing else in the app says those words. The label never says FSRS: most learners don't know the name, and "classic" plus the four words in its hint is enough for those who do.
- **Review goal:** **Casual** (85%), **Balanced** (90%, default) or **Exam prep** (95%), shown as "Remember about 90%": FSRS's desired retention, in words remembered when they come back. FSRS-7 is steep here: Exam prep can bring a new word back within hours where Balanced waits days, so each choice says what it costs in reviews.
- **Fixed for a session.** A session reads the settings as it loads. The API schedules every saved answer at the goal saved then, so a new goal applies from the next answer, and words already scheduled keep their dates until their next review.
- **A course can have its own goal** (#315, "Course settings" below). The grading mode and button names stay per learner: they are how a learner studies, not what a course needs.
- **Speed Review's time-up** (#134) offers only missed it, in every mode: the time ran out, so there is nothing to grade.

### Strict spelling (#147)

Some learners want every accent, capital and comma to count: a polyglot before an exam, or a writer. **Strict spelling** in Learning Settings holds a typed word to how it is written. Everyone else keeps the forgiving check, where a missing accent is a near answer and capitals never matter.

- **Off by default, per language.** The section lists a switch for each learning language of the learner's courses, and any language chosen before. A learner can be strict in Spanish and forgiving in Korean. It is never worked out from the interface language.
- **Only the word in its own language.** Strict applies when the card asks for the word, typed in the learning language (`checksSpelling`). A meaning typed in the learner's own language is always checked the forgiving way.
- **What counts.** NFC form, spaces at either end and a run of spaces are invisible, so they never count. Neither does a curly apostrophe for a straight one: the keyboard picks it. Everything else does: letters, accents, capitals, punctuation such as ¿ and ?, and a space inside the answer. A card's author can say capitals don't matter for a word (`ignoreCase`).
- **Recall and spelling are two tracks.** A word recalled with a slip only in capitals, punctuation or spacing is graded as recalled: the dock offers Got it and Easy, as for a correct answer. Its spelling has a separate FSRS track, `spelling_progress`, rated got it when written exactly and missed otherwise. Accent and letter slips stay near answers, as in the forgiving check.
- **A noun's article is part of the word** (#311). "Fromage" or "la fromage" for *le fromage* is a near answer in the forgiving check ("Almost! Check the article."), and a miss under strict spelling: the word comes back. It is the one slip strict spelling grades harder.
- **More typing when the spelling is due.** Under strict spelling, a word in review whose spelling track is due, or has none yet, is asked as "type the word" (`spellingDue`).
- **The feedback teaches.** The verdict names the first slip ("Almost! Check the capitals.") and shows the accepted answer with every slip highlighted. Something the learner added, like the full stop in "gare.", is highlighted in what they typed instead: the accepted answer has nothing wrong there to point at. Each highlight is a solid warning-colored mark, underlined, so color is never the only signal. A screen reader hears the whole word, then each slip and where ("gato (check the capitals: g)", or "remove the extra punctuation: ." for something added), never a word broken at each mark.
- **Logged either way.** Each review of a typed word logs its slip kinds (`spelling_strict`, `spelling_errors`). The forgiving check logs only accent and letter slips, the ones it can see.
- **Spelling stats** sit in the dashboard's "Your progress", as a second table: for each language, words typed in the last 30 days, the share written exactly, and the slip made most ("Accents"). It shows only once a word has been typed in its language, and compares the learner with no one.
- **Fixed for a session,** like the grading settings: the session reads it as it loads.

### On-screen keyboard (#247, #147)

A learner types a word in a language their own keyboard may not have. The answer field brings what is missing, and never takes focus from the field: each key keeps the caret, and a phone's keyboard, where they were.

- **Latin languages get an accent bar** under the field: Spanish, French, German and Portuguese so far (`accentCharacters`). It is offered in every mode, strict or not. Each key is named in the interface language ("n with tilde") and shows the letter in the learning language.
- **Greek, Korean, Russian and Ukrainian get a full keyboard** (`keyboardLayout`), open from the start: a learner of Russian may have no Russian keyboard. **Shift** gives one capital, then lets go, as on a phone; **Delete** and **Space** are there too. Korean jamo join into syllables as they are typed, and Delete takes back one jamo (`typeJamo`, `deleteJamo`). Each key is named by its letter, read in its language.
- **One keyboard at a time on a phone.** While the full keyboard shows, the field has `inputmode="none"`, so the phone's own keyboard stays away. "Russian keyboard" hides it and brings the phone's back. The toggle sits beside the field's label, above the field: under it, iOS Safari's floating address pill covered it while the phone's keyboard was up, and took its taps. Hiding the keyboard puts focus in the field in the same tap, since iOS shows its keyboard only for a focus made in a tap. The keyboard eases open and shut over 200 ms, its height and its opacity together, so what is under it slides instead of jumping; with reduced motion it jumps. Shut, it stays on the page, `invisible`: out of the tab order and unread.
- **On a phone with its keyboard up, the accent bar sits just above it**, in reach of the thumbs. A phone scrolls only the field above its keyboard, so once the keyboard settles the page scrolls the bar under the field into sight too, never past the field. Where a short card leaves nothing to scroll, as after "Russian keyboard" hides the full keyboard, `scrollIntoView` moves the view itself. The visual viewport says where the keyboard starts (`useKeyboardTop`). The bar stays in the card, not fixed to the keyboard: on iOS Safari the visual viewport's size is not reliable enough to pin it there, and a pinned bar covered the field.
- **A held key offers its accents on a desktop**, as press and hold does on a Mac: hold e for é è ê ë, then press a number or click one. Shift+E offers capitals. Esc closes them and never ends the session. On a Mac, where the system shows its own accents, the key doesn't repeat, so the two never meet. Not dead keys: an apostrophe is a letter in French and Spanish answers (c'est), and a dead key would hold it back.
- **The state is core's** (`answerFieldReducer`): what is typed, the caret, Shift, and a held key's accents. The caret moves only after an on-screen key, never during an input method's composing.
- **Not yet:** Japanese and Chinese need an input method that turns kana into kanji, a far larger problem. Learners use their own system's for now.

### Course settings (#315)

Real use differs per course: 20 new words a day in Spanish but 5 in Korean, sound on for one, a stricter goal before an exam. A course can change three Learning Settings for itself, and only those.

- **Per course, not per language.** A learner can follow several courses in one language, and a beginner course and a review course want different numbers. Each course falls back to the learner's Learning Settings.
- **What a course can change:** new words a day, "Play words automatically" and the review goal. Classroom mode, the grading mode and classic button names stay per learner. Strict spelling (#147) is per language, not per course: two courses in one language are spelled one way. Speed Review by default joins this list when it becomes a setting.
- **Each one follows Learning Settings until changed here** (`null` in `course_settings`). Changing it there later moves every course that follows it, and none that changed it. The merge is one function, `withCourseSettings` in `@workspace/schemas/api/course-settings`, used by the API and the session alike.
- **The page is `/settings/$courseId`**, beside Learning Settings: the same controls, with the course's value chosen. Under each card a line says where the value comes from: "Same as your Learning Settings." or "Only for this course. Your Learning Settings: 15." with **Use Learning Settings** to go back. Status is in words, never color alone.
- **Ways in:** "Settings for one course" at the end of Learning Settings lists the learner's courses. "Settings for this course" is a quiet link at the end of a session, where a day that felt too long or too short is noticed, and beside "Remove from my courses" on the course's overview.
- **Fixed for a session**, as Learning Settings are: the study page reads both as it loads.

### Pause (#134)

Any session can pause, so a break never costs a card and never shows the card to someone else.

- **Pause** sits in the session header, first of the controls, and **P** does the same from anywhere but the answer field. On a phone it is an icon, as Sound is. It stays in focus mode.
- **Paused, the card is hidden.** It stays mounted under a strong blur and `inert`: unseen, out of the accessibility tree and out of the focus order. A half-typed answer and the mnemonic the learner picked are still there when it comes back. A panel over it says the card is hidden and the clock is stopped, and offers **Resume**, which has focus.
- **Nothing can be answered while paused.** The dock steps aside, and the session reducer ignores every event but `RESUME`.
- **Resume** (the panel, the header or P) brings back the card exactly as it was and puts focus back where the learner was on it, usually the answer field. On a phone, focus goes to the word instead of the field, so the keyboard stays closed until a tap.
- **The clock stops.** Paused time is left out of the response time, like a hidden tab's, so a pause never makes an answer look slow and never moves the timing nudge.
- **Never a punishment.** In an everyday session a pause costs nothing and the copy says so: "Take all the time you need." Everyday stays nudge-only: nothing is timed out, and leaving the tab only stops the clock.
- Only with a card on screen: not on the summary, an empty session or the daily limit screen.

### Speed Review (#134)

An opt-in review against the clock, for a learner who wants the pressure. Everyday review is unchanged.

- **The way in** is **Try a speed review** under Start review on the dashboard's review hero. It opens the same review with `speed=true` in the address. Review and practice sessions take it; a learn session ignores it, since new words need their time.
- **Each card has a countdown** above it: a bar and the seconds left, red from 3 seconds. The time is core's `speedReviewMs`: 5 s plus 0.4 s a letter of the answer for a typed card, 4 s plus 0.15 s a letter for a flip card, 2 s more for a listening card, 3 s plus 0.1 s a letter of every option for a choice card, in whole seconds and at most 20 s.
- **Time's up** turns the card over with its answer, as a reveal does, under a "Time's up!" verdict. Missed is the only choice: one **Continue**, and the word comes back later in the session. The review's time is the card's whole time.
- **An answer in time** stops the countdown, and the usual choices and timing nudge follow.
- **Leaving the tab pauses it.** A countdown that froze in a hidden tab would leave the card waiting beside a dictionary, so the session pauses and hides the card instead, and the panel says why. Coming back doesn't resume on its own: the learner does, and the countdown goes on with what was left.
- **Accessibility.** The seconds are a `timer`, read when a screen reader reaches them and never announced over the card. The time limit is opt-in, so a learner who needs more time keeps everyday review, and Pause stops the clock in either (WCAG 2.2.1).

### Classroom mode (#134)

A Learning Setting, off by default, for a class where the answers are a tab away.

- **On, leaving the window pauses the session**, as if the learner pressed Pause: switching tabs, or the browser window losing focus to another app. The card is hidden until they resume, and the panel says Classroom mode paused it.
- It applies to every session, everyday included. It changes nothing else: no countdown, no lost cards.
- Saved with the other Learning Settings (`classroomMode`, #249), so it follows the learner to any device.

---

## Performance UX (perceived)

Even before public pages are static HTML (Phase 3, #178):

- Marketing pages should not feel like a blank screen for seconds if avoidable (skeletons, prioritized content).
- The study session UI should optimize **interaction responsiveness** (grading, flip, next card) over marketing flourish.
- Do not block first contentful marketing paint on authenticated API calls; session-aware CTAs can hydrate after.

After Phase 3, marketing first paint should work with minimal JS; app routes can remain SPA-heavy.

---

## Accessibility & inclusion (baseline)

- Semantic headings and labels on auth and session controls
- Keyboard path through grading controls when those ship
- Do not rely on color alone for grade correctness states
- Respect locale and `lang` attributes as i18n lands
- Target WCAG 2.2 **Level AA** for pointer targets (SC 2.5.8: at least **24×24** CSS pixels). Prefer shared `Button` sizes (`xs` / `icon-xs` floor at 24px) or the `touch-target` utility on bare links/buttons so hit areas grow without changing the visual layout; do not aim for AAA 44×44 unless a control is touch-critical.

---

## Anti-patterns checklist

Reject PRs / designs that:

- [ ] Introduce `app.` as the human-facing product home without an extraordinary reason
- [ ] Hard-redirect authenticated users away from all marketing URLs
- [ ] Make pricing or docs unreachable while logged in
- [ ] Use different unrelated visual brands for marketing vs app on the same domain
- [ ] Require users to know about API subdomains
- [ ] Conflate “language I’m learning” with “language of the UI” in settings UX

---

## Phase mapping

| Phase | UX focus |
| --- | --- |
| 1 | Enforce `/` + post-login rules inside the single React app |
| 2 | Locale switcher / settings copy; keep flows identical across `en` / `es-419` |
| 3 | Preserve the same URLs and behaviors when public pages become static HTML. English URLs don't move when language folders arrive |
| 4 | Mobile: familiar IA (dashboard, review); web remains canonical for marketing |

---

## Related rules

`.cursor/rules/product-ux.mdc` must stay aligned with this document.
