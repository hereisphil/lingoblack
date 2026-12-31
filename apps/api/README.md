# `apps/api`

The LingoBlack backend: a [Hono](https://hono.dev/) app that runs on Cloudflare Workers. The web app talks to it today, and the mobile app will later ([`docs/architecture.md`](../../docs/architecture.md)).

It holds everything behind the website: sign-up and sign-in, the public course catalog, study sessions, saved reviews and their FSRS schedule, progress, settings and beta feedback. Staging and production each run their own copy, with their own D1 database. Running the live one (backups, invites, rollbacks, deleting an account) is in the [maintenance plan](../../docs/maintenance-plan.md).

## Run it locally

The first time, from `apps/api`, make your local secrets file. It is gitignored:

```bash
cp .dev.vars.example .dev.vars
```

Put your own value in it (`openssl rand -base64 32`). Then, the first time and after pulling a new migration, set up the local database:

```bash
bun run db:setup
```

That adds a few sample words. For the two real courses, see "Importing a course".

Sign-up needs an invite code (see "Invite codes"). Make one for yourself, and open the link it prints once the apps are running:

```bash
bun run db:create-invites --count 1
```

Then, from the repository root:

```bash
bun run dev
```

**Signing up locally:** after the form, the page says "Check your inbox", but nothing is sent. `wrangler dev` prints the path of a text file with the confirmation link in it. Open it while the server runs: stopping the server deletes it. The link confirms the email and signs nobody in, so sign in afterwards. See "Account emails".

Turbo starts both apps:

| App        | Command        | Address                 |
| ---------- | -------------- | ----------------------- |
| `apps/web` | `vite`         | `http://localhost:5173` |
| `apps/api` | `wrangler dev` | `http://localhost:8787` |

`wrangler dev` runs the Worker in `workerd`, the same runtime Cloudflare runs in production, so local behavior matches the deploy. The port is pinned in [`wrangler.jsonc`](./wrangler.jsonc).

To run the API alone: `bun run dev` from `apps/api`.

## How the web app reaches it: the `/api` proxy

The browser only ever talks to the web origin. Vite forwards anything under `/api` to this app ([`apps/web/vite.config.ts`](../web/vite.config.ts)):

```text
browser ──► http://localhost:5173/api/*  ──(Vite proxy)──►  http://localhost:8787/api/*
browser ──► http://localhost:5173/*      ──► the React app
```

So web code calls a relative path and never names a host or a port:

```ts
const res = await fetch("/api/health")
```

Why a proxy instead of calling `localhost:8787` from the browser:

- **No CORS.** A page on port 5173 calling port 8787 is cross-origin. Through the proxy, every request is same-origin.
- **First-party cookies.** Session cookies from Better Auth (#108) will just work, with no `SameSite=None` workarounds.
- **One path everywhere.** The app is mounted with `basePath("/api")`, so nothing rewrites paths. The same `/api/*` works behind the proxy and on a same-origin deploy.

Check it by hand with both servers running:

```bash
curl http://localhost:5173/api/health
```

It answers `{"status":"ok"}`. A `502` from that address means Vite is up but the API is not.

## Routes

| Route                                      | Answers                                                                                  | Contract                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `GET /api/health`                          | `200 {"status":"ok"}`                                                                    | `@workspace/schemas/api/health`                   |
| `GET /api/courses`                         | The courses the viewer added, with their progress in each                                | `@workspace/schemas/api/courses`                  |
| `GET /api/courses/:courseId/study`         | One session's cards, each with the viewer's progress                                     | `@workspace/schemas/api/study`                    |
| `PUT /api/courses/:courseId/enrollment`    | Adds a published course to the viewer's dashboard. Safe to repeat                        | `@workspace/schemas/api/enrollment`               |
| `DELETE /api/courses/:courseId/enrollment` | Takes a course off the dashboard and keeps the viewer's progress. Safe to repeat         | `@workspace/schemas/api/enrollment`               |
| `GET /api/catalog`                         | Every published course, and whether the viewer added it. Public                          | `@workspace/schemas/api/catalog`                  |
| `GET /api/catalog/:courseId`               | One published course's overview, with its first five words as a learn session needs them. Public                       | `@workspace/schemas/api/catalog`                  |
| `POST /api/reviews`                        | Saves reviews; answers each card's new progress                                          | `@workspace/schemas/srs/review`                   |
| `GET /api/history`                         | The viewer's week, days of study, retention, new words this month, reviews left today and spelling | `@workspace/schemas/api/history`                  |
| `POST /api/feedback`                       | Saves a beta tester's note with the page and, in a session, the word (#243)              | `@workspace/schemas/api/feedback`                 |
| `GET /api/settings`                        | The viewer's Learning Settings, or the defaults (#249)                                   | `@workspace/schemas/api/settings`                 |
| `PUT /api/settings`                        | Saves the viewer's Learning Settings and answers them (#249)                             | `@workspace/schemas/api/settings`                 |
| `GET /api/courses/:courseId/settings`      | What the viewer changed for one course, `null` for each setting they didn't (#315)       | `@workspace/schemas/api/course-settings`          |
| `PUT /api/courses/:courseId/settings`      | Saves the viewer's settings for one course and answers them (#315)                       | `@workspace/schemas/api/course-settings`          |
| `/api/pulse/*`                             | Forwards anonymous analytics events to PostHog, on production only, with a short list of headers, and for LingoBlack's own project once its key is set (#211, #397). No session, no database. A body is at most 1 MB (#395) | None: PostHog's own format. See [`docs/analytics.md`](../../docs/analytics.md) |
| `GET`, `POST /api/auth/*`                  | Sign-up, sign-in, the session and sign out, by Better Auth                               | `@workspace/schemas/auth/sign-up`, `auth/sign-in` |

`/api/health` is a liveness check: the Worker is up and routing. It does not touch the database.

Every answer carries `Cache-Control: no-store`. The data is one learner's and changes with each review, so nothing between the Worker and the app may keep a copy.

### `GET /api/courses`

What the dashboard shows: each course the viewer added (#174), plus seven numbers for the viewer and when its next review comes. A course they removed is left off, though its progress stays. A new learner has added nothing, so the list starts empty.

```json
{
  "courses": [
    {
      "courseId": "spanish-core-1000",
      "title": "Spanish Core 1000",
      "learningLanguage": "es",
      "answerLanguage": "en",
      "dueCount": 0,
      "newAvailable": 4,
      "masteredCount": 0,
      "learningCount": 1,
      "unseenCount": 4,
      "trickyCount": 0,
      "lastReviewedAt": "2026-11-15T03:25:51.774Z",
      "nextReviewAt": "2026-11-16T03:25:51.774Z"
    }
  ]
}
```

The route only loads rows. `summarizeCourseProgress` in `@workspace/core/study/course-progress` does the counting, so "due", "mastered" and "tricky" mean the same thing in the API, the web app and the mobile app.

### `GET /api/courses/:courseId/study`

The cards for one session, in the order to study them. `?mode=` picks the kind:

| `mode`             | Cards                                                            | Order                |
| ------------------ | ---------------------------------------------------------------- | -------------------- |
| `review` (default) | Seen and due now, at most 100                                    | Most overdue first   |
| `learn`            | Never seen, up to 10 a day                                       | Course order         |
| `practice`         | Tricky: forgotten 3 times or more, not yet mastered, at most 100 | Most forgotten first |

`?extra=5` adds new cards past the daily limit (`learn` only, 1 to 100). An unknown course answers `NOT_FOUND`, and so does a draft the viewer never added: a course must be published, or already on the viewer's dashboard (added before it became a draft). A bad `mode`, `extra` or `timeZone` answers `INVALID_REQUEST`. A session with nothing waiting answers `200` with `"cards": []`.

A review or practice session sends at most 100 cards (`MAX_SESSION_CARDS` in `@workspace/schemas/api/study`, #182), the most needed first, so a learner back after a month with hundreds due gets a session that fits one sitting, and the dashboard's count says how many remain after it. Learn is already bounded: 10 a day plus at most 100 `extra`.

A card whose first meaning another word in the course also has carries `sameMeaning`, those words: ser's is `["estar"]`, since both mean "to be". A card that shows the meaning and asks for the word (#247) accepts them as near, never wrong. Core's `sameMeaningTerms` finds them, from the same query that lists the course's cards, so it adds no round trip. A card no other word shares has no `sameMeaning`.

A word in review carries `distractors`, wrong options for a choice card (#137): `{ "meanings": [...], "terms": [...] }`, up to 6 of each (`CHOICE_DISTRACTOR_POOL`), from the course's other words: the same part of speech first, then the nearest in course order. None is ever also right: another meaning of the same word (banco is bank and bench), or a word that means what the card shows (estar on ser's card). Core's `choiceDistractors` finds them from the same query as `sameMeaning`. The web app shows three at a time, drawn at random, so the same ones don't always come back. A new word is always typed, so it has none.

A card with a picture of its meaning carries `meaningImage`, `{ src, alt }` (#248): `src` is a file under `/meaning-pictures/` on LingoBlack's own site, and `alt` names the thing in the answer language. The web app gives only those cards a picture card. A card without one has no `meaningImage`.

A card whose author marked capitals as not mattering carries `"ignoreCase": true` (#147); strict spelling then lets them pass. Every other card leaves it out. A word in review the learner has spelled strictly before carries `spelling`, its spelling track: a `CardProgress` like `progress`, from `spelling_progress`. It is read only for the session's words in review, the only ones a session asks for by their meaning, so a learn session costs nothing more.

### `PUT` and `DELETE /api/courses/:courseId/enrollment`

Adds a course to the viewer's dashboard, or takes it off (#174). Both answer where the course stands now:

```json
{
  "courseId": "spanish-core-1000",
  "added": true,
  "addedAt": "2026-11-18T12:00:00.000Z"
}
```

- **Safe to repeat.** Adding a course already added changes nothing and keeps the first `addedAt`. Removing a published course that is not there answers `added: false` all the same. So a retried tap never shows an error. A draft is the exception: once removed, it answers `NOT_FOUND`, but the app never shows a draft's page, so it never sends that.
- **Removing keeps progress.** Only the `enrollments` row goes. Adding the course back picks up where the learner left off, with a new `addedAt`.
- **Only published courses can be added.** `PUT` on a draft answers `NOT_FOUND`, like a course that does not exist. `DELETE` works on a published course and on a draft the viewer has on their dashboard, so a course unpublished later can still be removed. A draft they don't have answers `NOT_FOUND` too, so a guessed id learns nothing (#185).
- **Writes are guarded like reviews:** a session, the app's own `Origin`, and 60 requests a minute per learner and 1,200 per address (`ENROLLMENT_LIMITS` in `src/routes/courses.ts`).

### `GET /api/catalog`

The published courses anyone can browse (#174), by title. Drafts (`published_at` is `NULL`) never appear.

**Public.** This route and the overview below answer with no session, so a visitor can browse before signing up. They are the only routes that read the database for someone who is not signed in.

```json
{
  "courses": [
    {
      "courseId": "spanish-core-1000",
      "title": "Spanish Core 1000",
      "learningLanguage": "es",
      "answerLanguage": "en",
      "description": "Everyday Spanish words you will hear first, each with a story to help it stick.",
      "wordCount": 5,
      "added": true,
      "follows": null
    }
  ]
}
```

`added` says whether the course is on the viewer's dashboard, from `enrollments`. A visitor has no dashboard, so it is `false` for every course.

`follows` is the `courseId` this course comes after in the same language, from the course file, or `null`. Once a learner finishes that course, the dashboard suggests this one (#179). It is sent only while the course it names is published: for a draft, or a course never imported, it is `null` (#401).

Anyone can call these two routes, so they are limited per address: 300 requests a minute (`CATALOG_LIMIT` in `src/routes/catalog.ts`), refused with `429 RATE_LIMITED` and `Retry-After`.

### `GET /api/catalog/:courseId`

The course overview: everything in the list, plus where the words came from and the first five words in course order (`SAMPLE_WORD_COUNT`).

```json
{
  "courseId": "spanish-core-1000",
  "title": "Spanish Core 1000",
  "learningLanguage": "es",
  "answerLanguage": "en",
  "description": "Everyday Spanish words you will hear first, each with a story to help it stick.",
  "wordCount": 5,
  "added": true,
  "follows": null,
  "publishedAt": "2026-11-17T12:26:40.000Z",
  "source": "Written for LingoBlack",
  "license": "All rights reserved",
  "attribution": null,
  "sampleWords": [
    {
      "cardId": "es-gato",
      "term": "gato",
      "partOfSpeech": "noun",
      "gender": "masculine",
      "answers": ["cat"],
      "phonetic": "/ˈɡato/",
      "example": {
        "text": "El gato duerme en el sofá.",
        "translation": "The cat sleeps on the sofa."
      },
      "meaningImage": { "src": "/meaning-pictures/cat.svg", "alt": "A cat" },
      "mnemonic": {
        "contentLocale": "en",
        "story": [
          { "kind": "plain", "text": "A cat crashes a fancy " },
          { "kind": "keyword", "text": "gala" },
          { "kind": "plain", "text": ". Gala-cat, " },
          { "kind": "term", "text": "gato" },
          { "kind": "plain", "text": "!" }
        ],
        "image": { "src": "/mnemonics/gato.svg", "alt": "A cat at a gala." }
      }
    }
  ],
  "firstStory": {
    "cardId": "es-gato",
    "contentLocale": "en",
    "story": [
      { "kind": "plain", "text": "A cat crashes a fancy " },
      { "kind": "keyword", "text": "gala" },
      { "kind": "plain", "text": ". Gala-cat, " },
      { "kind": "term", "text": "gato" },
      { "kind": "plain", "text": "!" }
    ]
  }
}
```

A sample word is what a learn session needs to teach the word, so a visitor can study a course's first five words with no account (#385, [the decision](../../docs/research/study-before-signup.md)). It is the card's content: the word, its meanings, its pronunciation, its `example`, and its most upvoted story (`mnemonic`, #212), or `null` while it has none. These are sent only for a word that has them: `gender`, `meaningImage`, the story's `image`, `ignoreCase`, and `sameMeaning`, the course's other words with the word's first meaning, as on a study card (#247). It is course content only. The story comes without its id, author and votes, and nothing about a learner is sent: no progress, no spelling track and no wrong options, which only a word in review uses. `firstStory` is the first sample word's story again, as text with its `cardId`, for sign-up (#293). `attribution` is `null` when the license asks for no credit. A draft answers `NOT_FOUND`, the same as a course that does not exist.

The route reads every word's meanings to find the words that share one, and counts the words from the same rows, so it reads as many rows as it did when it only counted them: 156 for the 130-word Spanish starter course. The answer grew from about 2.6 KB to 3.1 KB (1.0 KB gzipped).

### Time zones and "today"

`GET /api/courses`, `GET /api/courses/:courseId/study` and `GET /api/history` take `?timeZone=`, an IANA zone like `America/Mexico_City` (default `UTC`). The web app sends the browser's. "Today", "this week" and "this month" are the learner's calendar days, not the server's: a review at 9 pm in Mexico City is on that day, though it is already tomorrow in UTC.

The daily limit of new words is the learner's own (`newWordsPerDay` from `GET /api/settings`, 10 unless they changed it), or the course's if they changed it there (#315). It subtracts the words already met for the first time today, there. So `newAvailable` and a `learn` session shrink as the learner learns, and the dashboard count still matches the session.

### `GET /api/history`

What the dashboard's "This week" and "Your progress" show, worked out by `summarizeHistory` in `@workspace/core/study/history` from the review log:

```json
{
  "dailyGoal": 50,
  "days": [{ "date": "2026-11-15", "wordsStudied": 3 }],
  "daysOfStudy": 1,
  "retentionPercent": 100,
  "newWordsThisMonth": 3,
  "reviewBudget": { "remaining": 997, "resetsAt": "2026-11-16T18:00:00.000Z" },
  "spelling": [
    {
      "learningLanguage": "es",
      "checked": 12,
      "exact": 9,
      "slips": { "letters": 1, "accent": 2, "case": 1, "punctuation": 0, "spacing": 0 }
    }
  ]
}
```

| Field               | Rule                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `days`              | Today and the six days before it. Different words per day: a missed word answered again counts once                                 |
| `daysOfStudy`       | docs/product.md, Days of study: any study counts, one day off is forgiven, today is never a miss yet                                       |
| `retentionPercent`  | Reviews of words already met that were not missed, last 30 days. A first sighting is not a test of memory. `null` before any        |
| `newWordsThisMonth` | Different words met for the first time this calendar month                                                                          |
| `reviewBudget`      | Reviews the learner may still save before `resetsAt`, out of `REVIEW_BUDGET` (#182, #231). `resetsAt` is `null` while none is spent |
| `spelling`          | Words typed in their language and checked, last 30 days, by language subtag (#147): how many, how many with no slip, and checks with each kind of slip. A forgiving check sees only accents and letters. Empty before any |

Days of study can reach back years, so the route never reads the review log for it. It reads the **quarter hours** the learner studied in from `study_quarter_hours` (`studyQuarterHours`, #182), and core turns each into a date in the learner's zone. A trigger on `reviews` (`0014_study_quarter_hours_trigger.sql`) adds a row the first time a review lands in a quarter hour, so every way a review is saved records it. That costs 2 rows written for a new quarter hour and none for a repeat. A learner with 5,000 reviews over 100 days now reads about 4,000 rows per history load instead of about 13,600. Every zone's offset from UTC is a whole number of quarter hours (India is +5:30, Nepal +5:45), so a quarter hour never straddles anyone's midnight. That is at most 96 rows per study day.

Spelling stats load one row per language and mix of slips, counted in D1 (`spellingCountsSince`), and core's `summarizeSpelling` adds them up: a few rows however many words were typed.

The rest never loads one row per review either, so a learner who repeats a missed word 40 times loads it once (#182):

- **The week:** `cardsSeenSince`, each card once per quarter hour, over the last 8 days.
- **New words this month:** `firstSightingsSince`, one row per card first met in the last 33 days, at its earliest.
- **Retention:** `recallCountsSince`, one row that D1 counts: reviews of words already met since exactly 30 days ago (`retentionStart` in core), and how many weren't missed.

D1 still reads every review row in the window to answer them. What they save is the Worker's memory and CPU, and the size of what crosses the wire.

The quarter-hour divisor is written into the SQL, not bound: D1 binds a JavaScript number as a float, and `integer / float` is not integer division, so nothing would be grouped. A test caught exactly that.

Each card is a `Card` from `@workspace/schemas` with its mnemonics nested, most upvoted first, plus `progress`. A card the viewer has never seen arrives with fresh `new` progress, so the session reducer in `@workspace/core` can use every card as it comes.

The server chooses the cards with core's `sessionCards`, the same rules that produce the counts above. So the number on a dashboard button is always the number of cards its session holds.

It chooses first, from card ids and progress alone, then loads the full content of the chosen cards only. A 1,000-word course costs what a 10-word session needs.

### `POST /api/reviews`

```json
{
  "reviews": [
    {
      "reviewId": "7d3c1e9a-2b4f-4c6d-8e1a-5f9b0c2d3e4f",
      "cardId": "es-gato",
      "outcome": "got_it",
      "exercise": "meaning-typed",
      "reviewedAt": "2026-11-15T03:25:51.000Z",
      "durationMs": 2100,
      "spelling": null
    }
  ],
  "learnerId": "usr_prototype_01"
}
```

It answers the progress of every card the request named, once per card: `{ "progress": [ ... ] }`.

Each review saves three things together: the card's new state in `user_progress`, one row in `reviews` (the review log, below), and the card's course on the viewer's dashboard (`enrollments`, #174).

- **A client reports what happened, never the result.** The route loads its own saved progress and schedules with core's `applyOutcome`, at the learner's saved `desiredRetention` (#133). Extra fields in the body (a made-up `stability`, say) are dropped by the schema.
- **The server's clock decides when.** Devices' clocks disagree, and FSRS measures memory by the time since the last review. The last review in a request happened now, by the server's clock. Earlier ones in the same request keep their distance from it, because the gap between two reviews on one device is real even when its clock is wrong. One review per request, the usual case, is simply stamped now. See [`src/lib/review-batch.ts`](./src/lib/review-batch.ts).
- **In order, oldest first.** A missed word comes back in the same session, so one card can appear twice.
- **All or nothing.** One unknown card answers `NOT_FOUND` and saves nothing. A card in a draft the viewer never added counts as unknown, so a review can't put a hidden course on the dashboard (#174). The writes go in one D1 batch, which is a transaction.
- **Studying a course adds it.** The batch adds each reviewed card's course to the dashboard, so progress never exists for a course the dashboard leaves off. A course already added keeps the date it was first added. Only new reviews count, so a retried old request never brings back a course the learner removed. This happens on the first saved review, not when a session opens: opening a session is a `GET`, and a `GET` never changes anything.
- **Safe to send twice.** `reviewId` is a UUID the client makes for each review (`crypto.randomUUID()`). If a request is sent again, after a dropped connection say, the server sees ids it already has, skips those reviews, and answers the same progress. Without it, a retry would count the review twice and push the card's next date out. An id is unique per learner: another learner's review with the same id is theirs, never a repeat (#185). Copies that arrive at the same moment get the same answer too: only one saves, and the others answer with what it saved and give their share of the daily budget back (#401).
- **Only the learner who made them.** `learnerId`, optional, names who was signed in as the reviews settled. When it isn't the session's learner, as in a tab left open across a sign-out and a new sign-in, the route answers `UNAUTHORIZED` and saves nothing (#185).
- **How the word was tested.** `exercise` is core's `Exercise` (#245): `meaning-typed`, `listening-flip`, `term-typed`, `picture-flip`, `meaning-choice` or `term-choice` (#137). It never changes the schedule, since every exercise rates the same progress. It is logged so the data exists if one day each direction gets its own progress (#137). A client from before #245 sends none, and its review is logged as `meaning-typed`, the only card it had.
- **How the word was spelled** (#147). `spelling` is core's `SpellingCheck`, `{ "strict": true, "errors": ["accent", "case"] }`, for a recalled word the learner typed in the learning language, and `null` otherwise. Each kind of slip is listed once: `letters`, `accent`, `case`, `punctuation` or `spacing`. It is logged with the review, and kept only for a `term-typed` review, the one exercise that types the word. A strict check also rates the card's **spelling track** in `spelling_progress`: core's `spellingOutcome` makes it `got_it` when the word was written exactly and `missed` when not, scheduled at the learner's `desiredRetention` from the track's own saved progress. Recall's progress never sees it. A client from before #147 sends none, and its review is logged as unchecked.
- **The response time is capped again.** `durationMs` goes through core's `capElapsedMs` (30 seconds at most) on the server too. The app already caps it, but the server never takes a client's word for a number.
- A body that is not JSON, or that the schema refuses, answers `INVALID_REQUEST`.

### `POST /api/feedback`

```json
{
  "message": "Why did that count as wrong?",
  "mood": "unhappy",
  "page": "/study/spanish-starter",
  "courseId": "spanish-starter",
  "cardId": "es-gato"
}
```

It answers `201` with the note's id: `{ "id": "…" }`. The **Send feedback** dialog in the app sends it (#243).

- **Signed in only.** The sender is the session's learner, never a field in the body.
- **`message`** is trimmed, then 1 to 2,000 characters. **`mood`** is `unhappy`, `okay`, `happy` or `null` ("How's it going?" skipped).
- **`page`** is the path the tester was on. In a study session, `courseId` and `cardId` name the course and the word on screen, so a note about a word says which word. Both are `null` elsewhere.
- **Stamped by the server's clock**, like reviews.
- **5 a day and 20 in 30 days per learner** (`FEEDBACK_CAPS`), and 5 a minute (`FEEDBACK_LIMITS`). Past any, `429 RATE_LIMITED` with `Retry-After`.
- A body the schema refuses answers `INVALID_REQUEST` and saves nothing.
- **`message` and `page` are saved as plain text** (#399): a line end becomes a line feed, and every other control character is removed, except tab (`plainText` in `@workspace/schemas/api/feedback`). A message with nothing left is refused like an empty one.

#### Reading feedback

Nothing in the app shows the notes. Read the newest 50 from `apps/api`:

```bash
bun run db:feedback --target production
```

`--target` is `local` (the default), `staging` or `production`. `--since 2026-12-03` shows only what came in on or after that day, and `--limit` takes up to 500. **Read them at least every 30 days:** the daily cleanup deletes a note 30 days after it was sent. The word is left out when the note came from outside a session, or when its card no longer exists: the course and the page still say where it was sent.

The script prints every field as plain text and starts each line of a message with `|` (`feedbackReport` in `src/owner/feedback-admin.ts`), so use it and not a query of your own. Notes saved before `message` and `page` were kept to plain text were cleaned once, by migration `0030`.

### `GET` and `PUT /api/settings`

```json
{
  "newWordsPerDay": 15,
  "autoPlay": false,
  "classroomMode": true,
  "gradingMode": "simple",
  "desiredRetention": 0.95,
  "showFsrsNames": false,
  "strictSpelling": ["es"]
}
```

The viewer's Learning Settings (#249, #134, #133). `GET` answers them, or `DEFAULT_LEARNER_SETTINGS` (10, `true`, `false`, `"assistive"`, `0.9`, `false`, `[]`) for a learner who never saved any. `PUT` takes every setting, saves them and answers what it saved. The **Learning Settings** page sends one on every change.

- **`newWordsPerDay`** is 5, 10, 15 or 20 (`NEW_WORDS_PER_DAY_CHOICES`). `GET /api/courses` and a `learn` session use it for the daily limit, so the dashboard and the next session follow at once.
- **`autoPlay`** is `true` or `false`: whether each word plays on its own when its card comes up (#239). The play button works either way.
- **`classroomMode`** is `true` or `false`: whether leaving the window pauses a session and hides its card (#134). Migration 0022 added it, off for every learner.
- **`gradingMode`** is `assistive`, `simple` or `full` (#133): which outcomes a study session offers after an answer (`outcomeChoices` in `packages/core/README.md`). The API takes any outcome either way; the mode is the app's.
- **`desiredRetention`** is 0.85, 0.9 or 0.95 (`DESIRED_RETENTION_CHOICES`, #133): FSRS's target chance of remembering a word when it comes due. `POST /api/reviews` schedules with it, so a change applies from the next answer saved. Cards already scheduled keep their due dates until their next review.
- **`showFsrsNames`** is `true` or `false` (#133): whether the outcome buttons read FSRS's Again, Hard, Good and Easy instead of LingoBlack's own words.
- Migration 0023 added the three grading settings, with the defaults every learner had before.
- **`strictSpelling`** lists the languages the learner spells strictly in (#147), as language subtags (`es`, never `es-419`), each once, 20 at most. Strict spelling holds a word typed in that language to how it is written, accents, capitals and punctuation included (`packages/core/README.md`, "Strict spelling"). It is per language, so a polyglot can be strict in Spanish and forgiving in Korean, and it is never worked out from `uiLocale`. Migration 0026 added it, empty for every learner: a JSON array, whose entries triggers check.
- **Signed in only**, and the learner is the session's. A body with another value, a setting left out, or any other key answers `INVALID_REQUEST` and saves nothing. A page still open from an older version sends fewer settings, so its next change is refused until it reloads, rather than resetting the settings it doesn't know.
- **Only for the learner the page showed.** `PUT` also takes `learnerId`, optional: who was signed in as the setting was chosen. When it isn't the session's learner, as in a tab left open across a sign-out and a new sign-in, the route answers `UNAUTHORIZED` and saves nothing, as `POST /api/reviews` does (#396). The answer never carries it.
- `PUT` allows 30 a minute per learner and 600 per address (`SETTINGS_LIMITS`). `GET` shares `limitReads` with the other reads.
- A course can change three of them for itself: see the next section.

### `GET` and `PUT /api/courses/:courseId/settings`

```json
{ "newWordsPerDay": 20, "autoPlay": null, "desiredRetention": 0.95 }
```

What the viewer changed for one course (#315). Each setting is `null` until they change it there, and `null` follows their Learning Settings. `withCourseSettings` in `@workspace/schemas/api/course-settings` lays one over the other, and every reader uses it, so they agree.

- **`newWordsPerDay`**: `GET /api/courses` and a `learn` session count this course's new words against it.
- **`desiredRetention`**: `POST /api/reviews` schedules each card with its own course's goal, so one request may use two.
- **`autoPlay`** is the app's alone: a session starts its sound from it. The study page reads both settings before its first card.

- `PUT` takes all three, `null` included, and answers what it saved. With all three `null` the row is deleted, so table `course_settings` holds only courses that differ. A course the viewer can't study (a draft they never added, or none at all) answers `NOT_FOUND`.
- `PUT` also takes `learnerId`, optional, and answers `UNAUTHORIZED` when it isn't the session's learner, as `PUT /api/settings` does (#396).
- `PUT` allows 30 a minute per learner and 600 per address (`COURSE_SETTINGS_LIMITS`). `GET` shares `limitReads`.

### `/api/auth/*`: sign-in (#108)

[Better Auth](https://www.better-auth.com/) owns every route under `/api/auth`. [`src/lib/auth.ts`](./src/lib/auth.ts) configures it, and `app.ts` hands it the request.

| Route                            | Does                                                                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/sign-up/email`   | Creates a learner from `name`, `email`, `password`, the accepted Terms and an `inviteCode`, and signs them in (or, with account emails on, mails a confirmation link) |
| `POST /api/auth/sign-in/email`   | Signs in with `email` and `password`                                                                                                                                  |
| `GET /api/auth/get-session`      | The signed-in learner and their session, or `null`                                                                                                                    |
| `POST /api/auth/sign-out`        | Deletes the session on the server and clears the cookie                                                                                                               |
| `POST /api/auth/update-user`     | Renames the signed-in learner. The body is `{ name }` and nothing else (#244)                                                                                         |
| `POST /api/auth/change-password` | Sets a new password from `currentPassword` and `newPassword`, and signs out every other device (#244)                                                                 |

Passkeys (#107, "Passkeys" below) add six: `GET /api/auth/passkey/generate-authenticate-options` and `POST /api/auth/passkey/verify-authentication` to sign in, `GET /api/auth/passkey/generate-register-options` and `POST /api/auth/passkey/verify-registration` to add one, `GET /api/auth/passkey/list-user-passkeys` and `POST /api/auth/passkey/delete-passkey`. `GET /api/auth/sign-in-methods` answers `{ "google": true }` or `false`, so the web app knows which buttons to show. Its name starts with `/sign-in`, so it needs its own rate limit: Better Auth's ordinary 100 in 10 seconds, not sign-in's 3.

Where Google's keys are set (#107, "Google sign-in" below), four more answer: `POST /api/auth/sign-in/social` (the trip to Google), `GET /api/auth/callback/google` (the way back), `POST /api/auth/link-social` (connect Google from the profile) and `GET /api/auth/list-accounts` (which ways a learner signs in).

With account emails on (#175, "Account emails" below), five more answer: `POST /api/auth/send-verification-email`, `GET /api/auth/verify-email` (the confirmation link), `POST /api/auth/request-password-reset`, `GET /api/auth/reset-password/:token` (the reset link, which opens the web app's `/reset-password`) and `POST /api/auth/reset-password`. The confirmation link opens no session, and a reset link always lands on `/reset-password`, whatever `redirectTo` the request sent (#393).

The web app calls these through Better Auth's client, not by hand.

**Every other route Better Auth registers answers `404`** (#184): `verify-password`, `change-email`, `delete-user`, the session and account lists, and the rest. `UNUSED_AUTH_PATHS` in `src/lib/auth.ts` turns them off, and a test in `src/lib/auth.test.ts` walks every registered route against its own list of the routes in use, so a Better Auth upgrade that adds one fails CI until it is placed. Turn a route back on only with the feature that needs it, as `EMAIL_AUTH_PATHS` does for account emails.

**Three checks stand in front of Better Auth** (#395), mounted in `app.ts` in this order. `requireAuthRoute` in [`src/lib/auth-routes.ts`](./src/lib/auth-routes.ts) answers `404` with `NOT_FOUND` for any method and path that is not a route in use here, before Better Auth or the database sees it. It reads the routes from Better Auth itself, less the ones turned off, so there is no second list to keep. Then every auth request counts against its address, 300 a minute over all the routes together (`AUTH_LIMIT`). Then a body over 64 KB is refused as it arrives, with `INVALID_REQUEST`, like any other route's.

- **A session is a cookie.** `HttpOnly`, `SameSite=Lax`, and `Secure` whenever `BETTER_AUTH_URL` is `https`. It lasts 7 days and renews after a day of use.
- **Passwords** are 8 to 128 characters with a capital letter, a lowercase letter and a symbol, the rules in `@workspace/schemas/auth/sign-up`. Better Auth checks the length (`PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`). A hook in `auth.ts` checks the rest on sign-up, password change and password reset, and answers `400` with `PASSWORD_TOO_WEAK`. Sign-in never checks them, so no one is locked out by a rule change. Better Auth stores a scrypt hash in `accounts.password`. On Workers it hashes with `node:crypto`, which is why `wrangler.jsonc` turns on `nodejs_compat`.
- **Sign-up needs an invite code** during the beta. See "Invite codes" below.
- **A breached password is refused.** Better Auth's `haveibeenpwned` plugin asks `api.pwnedpasswords.com` about every new password and answers `400` with `PASSWORD_COMPROMISED` on a match. It sends the first five characters of the password's SHA-1 hash, never the password. If that service is down, sign-up answers `500` and makes no account. Tests never call it: `src/test-setup.ts` swaps in a stand-in from [`src/lib/test-breach-list.ts`](./src/lib/test-breach-list.ts).
- **A name** is trimmed and cut at 64 characters at sign-up, because it is shown under the learner's mnemonics. A blank name is refused.
- **A rename** (`update-user`) keeps the sign-up form's rules, `displayNameSchema`: `400` with `NAME_REQUIRED` for a blank name, `NAME_TOO_LONG` over 64 characters, `NAME_RESERVED` for one that passes for LingoBlack's or Klopo's. A body with any field but `name` answers `ONLY_NAME_CHANGES`, so the email, the picture and `uiLocale` can't be changed there (#244).
- **A password change** needs the current password (`INVALID_PASSWORD` otherwise) and keeps the sign-up rules, breach check included. It always signs out every other device: `hooks.before` sets `revokeOtherSessions`, whatever the body says. It removes every passkey too (`hooks.after`, #186), and so does a password reset. The device that changed it gets a new session. Better Auth allows 3 tries per 10 seconds from one address.
- **"Sign out everywhere else"** (`POST /api/auth/revoke-other-sessions`, #186) ends every session but the one that asks. Passkeys stay: the learner removes those one by one.
- **An email is at most 254 characters, and a profile image an `https` URL of at most 2,048** (#184), checked in `databaseHooks` so every way a user is saved obeys them: `EMAIL_TOO_LONG`, `IMAGE_INVALID`. Nothing shows the image yet.
- **`uiLocale` starts as `en`** and a sign-up body cannot set it. Neither can it set `emailVerified`.
- **A wrong password and an unknown email answer the same**: `401` with `INVALID_EMAIL_OR_PASSWORD`.
- **Tries are limited per address**, counted in the `rate_limits` table so every Worker instance sees the same count. Sign-in allows 3 tries in 10 seconds, and sign-up 5 new accounts a minute. A refusal is `429` with `X-Retry-After` in seconds. All auth requests from one address also share one count of 300 a minute in `request_counts` (#395), and that refusal is `429` with `RATE_LIMITED` and `Retry-After`, like the routes below. The web app reads only the status. The address is Cloudflare's `cf-connecting-ip` header, never `X-Forwarded-For`, which any client can set. Locally there is no such header, so every request shares one count.
- **Saving reviews is limited too.** `POST /api/reviews` allows 60 requests a minute per learner and 1,200 per address (`REVIEW_LIMITS` in `src/routes/reviews.ts`), counted in LingoBlack's own `request_counts` table (#185). The learner is counted first, and a learner over their limit writes nothing. A refusal is `429` with `RATE_LIMITED` and `Retry-After`.
- **Reading a learner's data is limited too** (#182). `GET /api/courses`, `GET /api/history`, `GET /api/settings` and `GET /api/courses/:courseId/study` share one count of 120 requests a minute per learner (`limitReads` in `src/lib/rate-limit.ts`). `limitLearner` counts per learner alone, one write a request, for reads the app makes often. A test in `src/lib/rate-limit.test.ts` expects `RATE_LIMITED` from every route outside `/api/health`, `/api/auth/*` and `/api/catalog` once a learner's counts are spent, so a new route needs a limit.
- **Each learner may save 1,000 reviews a day** (`REVIEW_BUDGET` in `src/routes/reviews.ts`, #182), so no one learner can use up D1's daily writes, which the whole Cloudflare account shares. Only reviews a request would save count, so a retried request costs nothing. The budget is charged before saving, and a request that would pass it saves none of its reviews and answers `429 RATE_LIMITED`, with `Retry-After` until the learner's day is over. That refusal names its limit, `"limit": "daily_reviews"`, so the app ends the session calmly instead of retrying (#231). `GET /api/history` answers what is left as `reviewBudget`. The day starts with the learner's first review and lasts 24 hours. `consume(db, key, limit, now, cost)` counts any amount this way.
- **Each learner may send 5 feedback notes a day and 20 in 30 days** (`FEEDBACK_CAPS` in `src/routes/feedback.ts`, #243), and 5 a minute (`FEEDBACK_LIMITS`, with 300 a minute per address). The caps count the learner's saved notes in `feedback`, inside the insert (`src/db/feedback.ts`), not in `request_counts`: the cleanup deletes those rows after a day, which would reset a 30-day count. Notes are kept 30 days, so the longest cap window can't be longer, and a test says so. Only a note the schema accepts counts. Past a cap, `429 RATE_LIMITED` with `Retry-After` until the oldest note in that window ages out, and the app keeps the text.
- `limitRequests` in [`src/lib/rate-limit.ts`](./src/lib/rate-limit.ts) can limit any other route the same way, after `requireViewer`. A public route has no learner to count, so it uses `limitAddress` from the same file, as the catalog does.
- **Writes must come from the app's own origin.** A `POST` carrying a cookie, or sent by a page on another site, answers `403` unless its `Origin` is `BETTER_AUTH_URL`. Better Auth turns this check off by itself under a test runner, so `auth.ts` sets it on by name and the tests run against the real thing.
- **Errors here are Better Auth's shape**, `{ "code": "…", "message": "…" }`, not the `{ "error": { "code" } }` of LingoBlack's own routes. The web app maps the `code` to copy and never shows the English `message`.

These settings come from the environment, checked by `apiEnvSchema` in `@workspace/schemas/env/api`:

| Name                 | What                                                                                       | Where it is set                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET` | Signs session cookies. At least 32 characters, and not the `.dev.vars.example` placeholder | `.dev.vars` locally; `wrangler secret put BETTER_AUTH_SECRET --env staging` (or `--env production`) on Cloudflare, a different value in each. Never in the repo |
| `BETTER_AUTH_URL`    | The origin learners see, with no path. The only origin sign-in trusts                      | `vars` in [`wrangler.jsonc`](./wrangler.jsonc), one per environment                                                                                             |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (#107). Both or neither: without them Google is off | `.dev.vars` locally; `wrangler secret bulk` on Cloudflare, both at once. See "Google sign-in" |

Locally `BETTER_AUTH_URL` is the web app's `http://localhost:5173`, not this Worker's port, because the browser reaches the API through the Vite proxy. With a missing or short secret, every `/api/auth/*` request answers `INTERNAL_ERROR` and the reason is in the log.

### Account emails (#175)

`ACCOUNT_EMAILS` in [`wrangler.jsonc`](./wrangler.jsonc) turns on email confirmation, password reset and the welcome email: `on` locally and on staging, `off` on production until Workers Paid. Why, and what each email does: `docs/security.md`, "Account emails".

- **Locally nothing is sent.** `wrangler dev` prints each email's subject and saves its text and HTML under `.wrangler/tmp/email/`. Open the text file for the link. It points at `BETTER_AUTH_URL`, so it opens the web app on port 5173. The files are gone once `wrangler dev` stops.
- **Mail goes through the `EMAIL` binding** (Cloudflare Email Service). The welcome email is from `phil@lingoblack.com`, the other four are from `no-reply@lingoblack.com`, and a reply to any of them goes to `phil@lingoblack.com` (#364). The binding allows no other sender. [`src/email/send.ts`](./src/email/send.ts) sends after the answer, on `waitUntil`, so no answer waits for or depends on a send. A failure is logged by its code, never the address.
- **Five emails.** `verify` (the plain confirmation link, sent once by the sign-up that made the account), `choosePassword` (every later link to an account that isn't confirmed: its opener sets the password, which confirms the email), `reset`, `existingAccount` and `welcome`. `choosePassword` and `reset` are both reset tokens in `verifications`, and using one deletes the learner's others (#393).
- **Counts.** One inbox gets 5 an hour of each kind (the two that confirm share a count). The whole site sends 100 a day, 60 of them at most for resets and notices (`src/email/send.ts`). An email past a count is dropped, and the answer doesn't change. An email that never went out gives its counts back (`giveBack`). Past the site's count the log line is `account email dropped` with `SITE_LIMIT`, at error level.
- **The copy** is in [`src/email/messages.ts`](./src/email/messages.ts), by locale, and [`src/email/render.ts`](./src/email/render.ts) turns it into text and HTML.
- **Tests** never send: `startTestApi` swaps in a stand-in, with `api.emails` to read what went out, `api.settle()` to wait for it, and `api.failSends(code)` to fail like Email Service. `api.env` has account emails off, as production does; spread it with `ACCOUNT_EMAILS: "on"` to test them (`src/lib/account-emails.test.ts`).

### Google sign-in (#107)

Off until Google's keys are set. Why each setting is what it is: `docs/security.md`, "Google OAuth".

- **Sign-in never makes an account.** `/signin`'s "Continue with Google" finds an account by Google's ID, or joins one whose email Google and LingoBlack have both verified. Otherwise it lands back on `/signin` with `?error=signup_disabled` or `account_not_linked`.
- **A trip to Google has 5 minutes**, Better Auth's limit for its state cookie. A slower one lands back with `?error=state_mismatch`: "That took too long at Google. Try again."
- **Sign-up needs an address Google has verified** (#393). Otherwise it lands back on `/signup` with `?error=GOOGLE_EMAIL_UNVERIFIED`, and no account is made.
- **Sign-up needs the invite and the Terms**, as email sign-up does. `/signup`'s "Sign up with Google" sends both with `requestSignUp`. `hooks.before` checks them before the trip, and the callback claims the invite. The code never leaves the request: its hash rides in the OAuth state's `serverContext`.
- **Nothing of Google's is kept** but the account's ID, in `accounts.account_id`. Tokens are stripped before the row is written, and the picture's link is dropped.
- **A learner whose email isn't verified here** (production, until account emails are on) connects Google from their profile, signed in, with `/link-social`. Google's email must match theirs.
- **Tests** stand in for Google's token endpoint (`src/lib/google-sign-in.test.ts`). Spread `api.env` with `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to turn Google on.

**Setting it up.** Done on 2026-12-14 in the Google Cloud project `lingoblack`: one consent screen, one client per environment. To redo it:

1. Open **Google Auth Platform** and fill in **Branding**: app name LingoBlack, a support email, the home, privacy and terms links on `lingoblack.com`, and `lingoblack.com` and `thereisphil.workers.dev` under authorized domains. LingoBlack asks only for `openid`, `email` and `profile`, which need no review by Google.
2. Under **Audience**, choose External. While the app is in Testing, only the test users listed there can sign in. Publish it before inviting others.
3. Under **Clients**, make a **Web application** client with exactly one authorized redirect URI. No wildcards:
   - Local: `http://localhost:5173/api/auth/callback/google`
   - Staging: `https://lingoblack-staging.thereisphil.workers.dev/api/auth/callback/google`
   - Production: `https://lingoblack.com/api/auth/callback/google`
4. Copy the client ID and secret right away: Google shows the secret only once. Lost it? Add a new secret on the client, then delete the old one.
5. Locally, put both in `.dev.vars` and restart `wrangler dev`.
6. On Cloudflare, open the Worker (`lingoblack-api-staging` or `lingoblack-api-production`), then **Settings → Variables and secrets**. Add both as type **Secret**. They survive later deploys.

A client of its own per environment keeps a leaked staging secret away from production. To turn Google off again, delete both secrets.

### Passkeys (#107)

Better Auth's passkey plugin ([`@better-auth/passkey`](https://www.better-auth.com/docs/plugins/passkey)). Why each setting is what it is: `docs/security.md`, "Passkeys".

- **One relying party per environment**, from `BETTER_AUTH_URL`: its host is the RP ID, its origin the only origin. Nothing to set.
- **Adding one** needs a session less than a day old. The password manager names it by the learner's email. The row keeps the public key, never anything private. A passkey that is already on an account answers `400` with `PASSKEY_TAKEN` (#401).
- **Signing in** needs no email: passkeys are discoverable, and `/signin`'s email field offers them (`autocomplete="email webauthn"`). 3 tries in 10 seconds, like email sign-in.
- **Locally** passkeys work at `http://localhost:5173`, not at `127.0.0.1` and not from a phone over the network: WebAuthn needs a secure context and a domain name.
- **Tests** add a passkey and sign in with it through a software authenticator ([`src/lib/test-passkey.ts`](./src/lib/test-passkey.ts)).

### Invite codes (#191)

Only people Phil invites can make an account during the beta. Each invite is a code that makes one account.

- **A code** is 26 characters of Crockford's base32 (130 random bits), from `generateInviteCode` in [`src/lib/invites.ts`](./src/lib/invites.ts). Spaces, dashes and lowercase are fine, and a typed O is read as 0 and I or L as 1: `normalizeInviteCode` in `@workspace/schemas/auth/invite` does that before anything else.
- **Only its hash is stored**, the SHA-256 of the normalized code, in `invites.code_hash`. A code is random, not a password a person chose, so a plain hash can't be guessed back and costs almost no CPU. Codes are never in the repo or in Worker secrets: the repo is public, and a secret can't record that a code was used.
- **Checked before the password hash.** `hooks.before` in `auth.ts` looks the code up after the Terms, name and password rules, so a bad code costs a few milliseconds, not the ~110 ms scrypt hash.
- **When a code is used up** depends on whether anyone confirms an email. With account emails on, an email sign-up only spends a try, and the code is used up when the email is confirmed (next point). With them off, as on production today, and for Google always, it is used up at sign-up (the point after).
- **With account emails on: three tries, until an email is confirmed** (#363). Someone who mistyped their address signs up again with the same code.
  - `hooks.before` calls `spendInviteTry` before anything looks the address up: one batch, which D1 runs as a transaction, adds 1 to `invites.tries` and deletes the unconfirmed account an earlier try made, so its link stops working. A code with 3 tries (`INVITE_TRIES`) starts no more sign-ups, and its last account can still confirm.
  - The new account keeps the code's hash in `users.pending_invite`. Opening the emailed link, or choosing a password through one (#393), runs `confirmInvite` first: it claims the code for that account, clears `pending_invite` and deletes any other account waiting on the code. When two race, the first to confirm wins and the other link answers `INVALID_TOKEN`. So does a link whose code was revoked.
  - A refused sign-up (a breached password, say) gives its try back with `returnInviteTry`. A body Better Auth can't parse skips `hooks.after`, so it costs one.
  - Only an account with `pending_invite` set, an unconfirmed email, a finished sign-up, no session and no course is ever deleted (`neverConfirmed` in `src/lib/invites.ts`). A learner's account never matches. `pending_invite` is `null` on every account made before migration `0028`, with emails off or with Google.
  - An address still waiting on a code that was revoked or used by someone else is freed at its next sign-up.
- **Otherwise: claimed once, just before the account is made.** The user `create.before` hook runs `UPDATE invites SET claimed_at = ? WHERE code_hash = ? AND claimed_at IS NULL AND revoked_at IS NULL`, so of two sign-ups racing with one code exactly one gets in. Better Auth checks a taken email and a breached password before that hook, so neither uses up a code. Once the `users` row exists, `create.after` fills in `claimed_by`. It can't be set in the same statement: the foreign key needs the row first. If the account can't be made after the claim (two sign-ups racing for one email, say), `hooks.after` gives the code back with `releaseInvite`. An error that isn't one of Better Auth's own skips that hook, so such a code stays used.
- **One answer for every bad code**: `400` with `INVITE_INVALID`, whether the code is missing, unknown, used, out of tries or revoked. Sign-up's 5-a-minute limit covers guessing.
- **A deleted account keeps its code used.** `claimed_by` goes `null`, `claimed_at` stays. An account deleted before it confirmed never used its code up, so the code works while it has tries left.

```bash
bun run db:create-invites --count 5                       # 5 codes in your local database
bun run db:create-invites --count 50 --target staging     # shows what would happen
bun run db:create-invites --count 50 --target staging --yes
bun run db:create-invites --count 20 --target production --yes
bun run db:create-invites --count 10 --batch meetup-2027-02 --target production --yes
bun run db:invites [--target staging|production]          # how many are left, and who claimed which
bun run db:invites --target staging --revoke <code> --yes # a code that leaked stops working
bun run db:invite-batches [--target staging|production]   # sign-ups, first sessions and day 7 retention per batch
```

`db:create-invites` prints each code once, with its invite link, and stores only hashes: copy them somewhere safe before closing the terminal. Staging and production have their own codes: a code made for one never works on the other. Changing either needs `--yes`.

**Batches (#213).** `--batch <label>` marks every code of one run with the channel it is handed out in, in `invites.batch`: one batch per meetup, class or thread ([marketing.md](../../docs/marketing.md#invite-batches)). A label is 1 to 40 lowercase letters, digits and dashes, and starts with a letter or digit. Anything else is refused before the database is touched. A code made without `--batch` has none, as every code made before migration `0029` does. The label is set when the code is made and sign-up never reads it. `/privacy` says it is stored.

`db:invite-batches` only reads, so it needs no `--yes`. It prints one line per batch:

```
meetup-2027-02  10 code(s), 6 sign-up(s), 5 first session(s), day 7 retention 2 of 4 (50%)
```

- **A sign-up** is a code that made an account, counted even if the account was deleted since.
- **A first session** is an account with at least one review. It reads `study_quarter_hours`, never the review log.
- **Day 7 retention** is the accounts that studied 7 or more days after their code was claimed, out of the sign-ups from 7 or more days ago. Until a batch has one, the line says "not known yet". A deleted account counts as one that did not stay.

### New accounts

`db:new-accounts` answers the one question of the first words' five that PostHog can't: how many new accounts come back the next day (#388, [analytics.md](../../docs/analytics.md#the-first-words-five-numbers)). It only reads, so it needs no `--yes`, and it prints counts, never a learner.

```bash
bun run db:new-accounts                                   # the last 30 days, in your local database
bun run db:new-accounts --days 7 --target production      # the last 7 days on production
```

```
Accounts made in the last 30 day(s), in local:

New accounts: 12
Studied at least once: 9
Came back the next day: 3 of 8 (38%)
```

- **A new account** was made in the last `--days` days (1 to 365, 30 when absent) and confirmed its email or studied.
- **Studied at least once** is an account with a row in `study_quarter_hours`.
- **Came back the next day** is an account that studied 12 to 48 hours after it was made, out of the accounts made 48 or more hours ago. With none that old, the line says "not known yet".

The SQL and the report are in `src/accounts/new-accounts.ts`, tested on the real migrations in `new-accounts.test.ts`.

### Who is asking

Every route under `/api/courses`, `/api/reviews` and `/api/history` needs a session. `requireViewer` in [`src/lib/viewer.ts`](./src/lib/viewer.ts) asks Better Auth for the session behind the request's cookie. With none, or one that has ended, the route answers `401` with `UNAUTHORIZED` and never runs. Otherwise it remembers the learner's id, and the route reads it with `viewerId(c)`.

Routes never take a user id from the body, the query string or a path. So one learner can never read or change another's progress, and a test proves it ([`src/lib/viewer.test.ts`](./src/lib/viewer.test.ts)). `GET /api/health` and `/api/auth/*` need no session.

The catalog (`/api/catalog`) is public. It uses `optionalViewer` instead: with a session it remembers the learner, and without one it lets the visitor through. The route reads `optionalViewerId(c)`, which is `null` for a visitor, and only uses it to mark the learner's own courses as added.

In tests, `api.request(path, init)` is signed in as the viewer (`usr_prototype_01`) once that learner exists. Pass a third argument to be someone else, or `null` for no session.

### Where a write comes from

Every `POST`, `PUT`, `PATCH` and `DELETE` outside `/api/auth/*` must carry an `Origin` header equal to `BETTER_AUTH_URL`'s origin, or it answers `403` with `FORBIDDEN` (`requireSameOrigin` in [`src/lib/same-origin.ts`](./src/lib/same-origin.ts)). Browsers send `Origin` on every write, so the app never notices, but another site's page can't act with a learner's cookie. A missing `Origin` is refused too. Better Auth checks its own routes the same way.

In tests, `api.request` adds the app's `Origin` to every write, as a browser would. To test a missing one, call `app.request` with `api.env` directly.

### Checking a request

Routes never read a raw body, query string or path param. `validate` in [`src/lib/validate.ts`](./src/lib/validate.ts) runs a schema from `@workspace/schemas` first:

```ts
routes.post("/", validate("json", submitReviewsRequestSchema), async (c) => {
  const { reviews } = c.req.valid("json") // typed, and already checked
})
```

Use `"json"` for a body, `"query"` for a query string and `"param"` for path params like `:courseId`.

A `"json"` body must be sent as `Content-Type: application/json` (a charset is fine), or the route answers `INVALID_REQUEST`. A cross-site form can only send form or plain-text bodies, so this also refuses a forged write. A `"json"` body is also capped at 64 KB (`MAX_JSON_BODY_BYTES`, #182): a bigger one, by its `Content-Length` or as it streams in, answers `INVALID_REQUEST` before it is read in full or parsed. A full review batch is about 25 KB. Ids are capped at 64 characters by `idSchema` in `@workspace/schemas`, so no request can make the Worker read an unbounded string. The full list of what the API enforces, and what is still open, is in [`docs/security.md`](../../docs/security.md).

### D1's limit of 100 values per statement

D1 allows 100 bound values (`?`) in one statement. A query that lists ids, `WHERE id IN (?, ?, ...)`, fails past that. `idGroups` in [`src/db/client.ts`](./src/db/client.ts) splits a list of ids into groups of 90, one query each. Plain SQLite has no such limit, which is why the route tests run on a real D1 (see Tests).

## Errors are codes, not sentences

Every response that is not a success has the same body:

```json
{ "error": { "code": "NOT_FOUND" } }
```

The server never writes the sentence a learner reads. The web app maps the code to copy in the learner's UI language, so adding Spanish later touches no API code ([`docs/i18n.md`](../../docs/i18n.md)).

| Code              | Status | When                                                                                                                                             |
| ----------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INVALID_REQUEST` | 400    | The body or query string is not what the route accepts                                                                                           |
| `NOT_FOUND`       | 404    | No route matched, or the thing asked for does not exist                                                                                          |
| `UNAUTHORIZED`    | 401    | No session, or one that has ended. The learner signs in again                                                                                    |
| `FORBIDDEN`       | 403    | A write whose `Origin` isn't the app's own. See "Where a write comes from"                                                                       |
| `RATE_LIMITED`    | 429    | Too many requests in a short time, or the day's review budget is spent (`"limit": "daily_reviews"`). `Retry-After` says how many seconds to wait |
| `INTERNAL_ERROR`  | 500    | A route threw. The details go to the log, never the response                                                                                     |

In a route, send an error with the helper from [`src/lib/errors.ts`](./src/lib/errors.ts):

```ts
import { errorResponse } from "./lib/errors"

app.get("/courses/:id", (c) => {
  // ...
  return errorResponse(c, "NOT_FOUND")
})
```

Unknown routes and thrown errors are already handled for the whole app (`app.notFound`, `app.onError`), so a route never needs its own `try` / `catch` just to shape the response.

To add a code:

1. Add it to `apiErrorCodeSchema` in [`packages/schemas/src/api/error.ts`](../../packages/schemas/src/api/error.ts). Clients take the list from there.
2. Give it a status in `STATUS` in `src/lib/errors.ts`. TypeScript fails the build until you do.

A code is a contract. Adding one is safe. Renaming or removing one breaks every client that maps it.

## Database: D1 + Drizzle

D1 is Cloudflare's database, and it is SQLite. Locally, `wrangler` keeps it in a file under `.wrangler/state` (gitignored), and `wrangler dev` hands it to the Worker as `env.DB`. Staging uses `lingoblack-staging` and production `lingoblack-production` on Cloudflare (`env` in [`wrangler.jsonc`](./wrangler.jsonc)). Until 2026-11-28 they were `lingoblack-staging` and `lingoblack-production` (#215).

[Drizzle](https://orm.drizzle.team/) describes the tables in TypeScript ([`src/db/schema.ts`](./src/db/schema.ts)) and writes the SQL migrations from them. Wrangler applies the migrations.

```text
src/db/schema.ts ──(bun run db:generate)──► drizzle/migrations/*.sql ──(bun run db:migrate)──► local D1
```

### Tables

| Table                 | One row per                         | Notes                                                                                                                                                                                                                      |
| --------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`               | learner                             | Better Auth's core `user` fields, plus `ui_locale`, and `pending_invite` until the email is confirmed (#363). See below                                                                                                                                                              |
| `sessions`            | signed-in browser                   | Better Auth's `session`. `token` is what the cookie carries; sign out deletes the row                                                                                                                                      |
| `accounts`            | way a learner signs in              | Better Auth's `account`. For email sign-in, `provider_id` is `credential` and `password` is a scrypt hash. For Google, only Google's account ID: no tokens (#107). One row per provider account                            |
| `passkeys`            | passkey a learner added             | Better Auth's `passkey` (#107): the public key, its counter, and which password manager made it, when its AAGUID says                                                                                                      |
| `verifications`       | short-lived token                   | Better Auth's `verification`: reset tokens, and a mark for #393                                                                                                                                                          |
| `rate_limits`         | client address and path             | Better Auth's `rateLimit`: how many tries, and when the last one was (#169). Better Auth deletes rows older than its own longest window                                                                                    |
| `request_counts`      | route and learner or address        | LingoBlack's own limits, per address or per learner, and the daily review budget (#182). Apart from `rate_limits` so Better Auth's pruning can't reset them (#185)                                                         |
| `invites`             | beta invite code                    | Only the code's SHA-256 hash, when it was made, when and by whom it was claimed or revoked (#191), `tries`, the sign-ups that waited on an email (#363), and `batch`, the channel it was handed out in (#213). See "Invite codes"                                                                                                  |
| `courses`             | course                              | `learning_language` and `answer_language`, never one `language`. Catalog details below                                                                                                                                     |
| `enrollments`         | learner and course they added       | What their dashboard lists, and `added_at` (#174). Removing a course deletes this row only, so progress stays                                                                                                              |
| `cards`               | word in a course                    | `position` orders new words; `answers` is a JSON array; `meaning_image_src` and `meaning_image_alt` as a pair, or neither (#248); `ignore_case` when capitals don't matter for the word (#147, migration 0026)              |
| `mnemonics`           | memory hook on a card               | `story` is JSON parts, never markup; `content_locale`; `author_id` goes `null` if the author leaves                                                                                                                        |
| `user_progress`       | learner and card                    | Core's `CardProgress`, one column per field. No row means never seen                                                                                                                                                       |
| `spelling_progress`   | learner and card spelled strictly   | The spelling track (#147, migration 0026): the same columns as `user_progress`, rated only by strict spelling checks. No row means never spelled strictly                                                                  |
| `reviews`             | review                              | The review log: outcome, rating, response time, and the card before the review. Never changed                                                                                                                              |
| `study_quarter_hours` | learner and quarter hour studied in | Filled by a trigger on `reviews` (#182), so days of study never reads the log. Kept when a course is deleted, gone with the learner                                                                                        |
| `feedback`            | note a beta tester sent             | The message, the face they picked, the page, and in a session the course and card (#243). Plain ids, so a note keeps its word. Deleted after 30 days                                                                       |
| `learner_settings`    | learner who changed a setting       | New words a day (5, 10, 15 or 20) and auto-play (#249), Classroom mode (#134, migration 0022), grading mode, desired retention and FSRS names (#133, migration 0023), and strict spelling's languages (#147, migration 0026). No row means the defaults. Gone with the learner |
| `course_settings` | learner and course they changed a setting for | New words a day, auto-play and desired retention for one course (#315, migration 0024). `null` means the learner's own setting. No row means nothing was changed. Gone with the learner or the course |

Deleting a course removes its cards, their mnemonics, its enrollments, and everyone's progress and reviews on them. Deleting a learner removes their sessions, accounts, passkeys, enrollments, progress, reviews, settings and feedback, and keeps their mnemonics without an author.

Migration `0006` enrolled every learner who already had progress in a course in that course, so no one's courses disappeared when enrollments arrived.

### Course catalog details (#174)

| Column         | Holds                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------- |
| `description`  | A sentence or two for the catalog, in the course's `answer_language`                        |
| `published_at` | When the catalog started listing it. `NULL` is a draft, which the catalog hides             |
| `source`       | Where the words came from: who wrote them, or the dataset's URL                             |
| `license`      | The license the content is under, as learners see it: `CC BY-SA 4.0`, `All rights reserved` |
| `attribution`  | The credit line the license asks for, when it asks for one. Optional                        |

All five are nullable, so `0007` added them in place with no table rebuild. A published course must have a description, a source and a license, none blank. Triggers in [`0008_published_courses.sql`](./drizzle/migrations/0008_published_courses.sql) refuse a published course without them, on insert and on update, the same way the language triggers work. A draft may leave them empty.

### FSRS progress

`user_progress` has a column for each of the eleven `CardProgress` fields: `state`, `due`, `last_review`, `stability`, `stability_fast`, `difficulty`, `reps`, `lapses`, `learning_step`, `scheduled_days`, plus the card. FSRS-7 needs all of them to schedule the next review, so none may be dropped. [`src/db/progress.ts`](./src/db/progress.ts) converts a row to and from `CardProgress`; a test proves the round trip loses nothing after real reviews.

The index on `(user_id, due)` answers the question every session starts with: what is due for this learner now?

`spelling_progress` has the same columns, for the spelling track (#147): whether the learner writes the word exactly, a memory apart from recalling it. `progressForCards` and `progressUpserts` take either table. A session reads it by card, never by due date, so it needs no index of its own.

### Review log

`user_progress` says where a card stands now. `reviews` says how it got there: one row per review, written once and never changed.

| Column               | Holds                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                 | The client's `reviewId`, a UUID. With `user_id`, the primary key, so one review is one row (#185)                                     |
| `user_id`, `card_id` | Who reviewed what                                                                                                                     |
| `outcome`            | What the learner chose: `missed`, `tough`, `got_it`, `easy` or `known`                                                                |
| `exercise`           | How the word was tested (#245). Reviews from before 0018 are all `meaning-typed`. 0027 adds the two choice exercises (#137)            |
| `rating`             | The FSRS rating the outcome became, 1 to 4                                                                                            |
| `reviewed_at`        | When, by the server's clock                                                                                                           |
| `duration_ms`        | Response time, capped at 30 seconds. `NULL` when unknown                                                                              |
| `prior_*`            | The card as it was _before_ the review: state, due, last review, stability, fast stability, difficulty, learning step, scheduled days |
| `spelling_strict`, `spelling_errors` | How a recalled word typed in the learning language was spelled (#147): checked strictly or not, and a JSON array of each kind of slip. Both `NULL` when not checked. A trigger refuses a kind core doesn't know |

It is core's review log (`applyOutcome(...).log`), one column per field; [`src/db/reviews.ts`](./src/db/reviews.ts) converts it.

Why keep the card from before the review, when `user_progress` has the result? Because the result is already somewhere: it is the next review's `prior_` values, or `user_progress` for the latest. The state going in is what cannot be worked out afterwards, and it is what the future uses need:

- **Undo** puts a card back as it was.
- **FSRS parameter training** learns from "the card looked like this, and the learner then remembered or forgot it".
- **Days of study, retention and new words per day** on the dashboard are counts over these rows. The index on `(user_id, reviewed_at)` reads one learner's history in time order.

`GET /api/history` and the daily new-word limit read it, besides the duplicate check. Undo and parameter training will.

The log row and the progress update go in one D1 batch. Because the learner and review id are the primary key, a second copy of the same review is refused by the database itself, and the batch takes its progress update down with it. That holds even when two copies of a request race each other past the route's own check.

### Timestamps

Integers of milliseconds since 1970, UTC, which Drizzle reads as `Date`. They compare as numbers, so "due before now" is an index range scan. The API turns them into the ISO strings `@workspace/schemas` uses.

### Allowed values live in one place

Enum columns (`part_of_speech`, `gender`, `state`) take their values from the Zod enums in `@workspace/schemas` and get a SQL `CHECK` constraint. The database refuses a value the API would refuse, even from a hand-written insert.

### Language columns

Four columns hold a language, and each says which one ([`docs/i18n.md`](../../docs/i18n.md)). No table has a plain `language` column.

| Column                      | Means                                                 |
| --------------------------- | ----------------------------------------------------- |
| `users.ui_locale`           | The app's own language for this learner               |
| `courses.learning_language` | What the course teaches                               |
| `courses.answer_language`   | What its answers and translations are written in      |
| `mnemonics.content_locale`  | What the story and picture description are written in |

All four are `NOT NULL` and hold a canonical BCP 47 tag (`es`, `pt-BR`, `es-419`), the rule `languageTagSchema` uses. SQL has no `Intl`, so the database checks the shape: it refuses `''`, `English`, `ES`, `pt-br` and `pt_BR`, and a test proves it agrees with `languageTagSchema` on every sample.

The rule is enforced by **triggers** in [`0002_language_tag_checks.sql`](./drizzle/migrations/0002_language_tag_checks.sql), not `CHECK` constraints. Adding a `CHECK` to an existing SQLite table means rebuilding it, and that is not safe on D1 (see "Changing the schema"). A trigger is added in place. Drizzle does not model triggers, so the columns in `src/db/schema.ts` point to that file.

A test lists every column whose name contains `language` or `locale` and fails if one is missing its two triggers (before insert, before update). A new language column needs a name that says what it is about, and a migration like `0002`.

### Better Auth's tables (#108)

`users` has exactly Better Auth's core user fields (`id`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`), so sign-in needed no change to it. `uiLocale` is declared under `user.additionalFields` in [`src/lib/auth.ts`](./src/lib/auth.ts).

`sessions`, `accounts`, `verifications`, `rate_limits` and `passkeys` are Better Auth's other models, written by hand in `src/db/schema.ts` like every other table, so Drizzle stays the one source of migrations. The Drizzle adapter's `usePlural` maps Better Auth's `user`, `session`, `account`, `verification` and `rateLimit` to these plural names. Better Auth checks its models against the schema the first time it runs, so a missing column fails loudly.

When a Better Auth plugin needs a new table or column (passkeys in #107, say), add it to `src/db/schema.ts` and to the `schema` handed to the adapter, then `bun run db:generate`.

### Seed data

[`seed/prototype.sql`](./seed/prototype.sql) fills the local database. It is local data only, never a migration, so it can never reach a real database.

| Table           | Seeded rows                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`         | `usr_prototype_01`, the learner `useViewer()` has stood in for since MS 1, plus five mnemonic authors (`usr_seed_*`)                                      |
| `courses`       | Spanish Core 1000, Japanese Hiragana & Katakana, French Travel Phrases, Portuguese Essentials. All published, with `Written for LingoBlack` as the source |
| `cards`         | 16 words: 5 Spanish, 4 Japanese, 4 French, 3 Portuguese. Five have a picture of their meaning (#248)                                                      |
| `mnemonics`     | 6 stories on three Spanish cards, two with a picture                                                                                                      |
| `enrollments`   | `usr_prototype_01` in all four courses                                                                                                                    |
| `user_progress` | None. Every card starts new; reviews fill it in                                                                                                           |

Things worth knowing:

- **Every row is an upsert.** `INSERT ... ON CONFLICT (id) DO UPDATE` adds the row the first time and updates it after that. So `bun run db:seed` is safe to run again, picks up your edits to the file, and never touches `user_progress`: reseeding keeps your reviews.
- **A mnemonic's author is a `users` row.** The name shown under a story is that user's `name`, which is why the seed has five more users than learners.
- **Each language is its own column.** A course has `learning_language` and `answer_language`; a mnemonic has `content_locale`. None of them is a learner's `ui_locale` ([`docs/i18n.md`](../../docs/i18n.md)).
- **Some Spanish cards have no mnemonic, and some mnemonics have no picture**, on purpose, so those screens show up in a real course.
- **Pictures** are files in [`apps/web/public/mnemonics`](../web/public/mnemonics). `image_src` is the path the browser asks for.
- **Meaning pictures** (#248) are files in [`apps/web/public/meaning-pictures`](../web/public/meaning-pictures), named for what they show (`house.svg`), with their license and credit beside them. A card's `meaning_image_src` and `meaning_image_alt` come as a pair, and only a card with one gets a picture card. Some seeded words have none, so both show up.

To add a word, add a row to the `cards` insert with the next `position` in its course. The comments at the top of the file cover the two quoting rules (SQL doubles a quote, JSON uses double quotes).

### Importing a course

Real courses reach a database as course files ([`docs/course-files.md`](../../docs/course-files.md)), never through the prototype seed.

The launch courses live in [`courses/`](./courses): **Spanish Starter** (130 words) and **French Starter** (128 words), written for LingoBlack under CC BY 4.0. Both are mostly nouns and verbs a beginner can use at once, not a word-frequency list, and the first 70 words of each, a tester's first week at 10 new words a day, have a starter mnemonic (#242). The first five stories of each have a picture (#389), from [`apps/web/public/mnemonics`](../web/public/mnemonics). 46 nouns in each have a picture of their meaning for the picture card (#248), from [`apps/web/public/meaning-pictures`](../web/public/meaning-pictures). [`src/import/launch-courses.test.ts`](./src/import/launch-courses.test.ts) holds every file there to that: at least 100 words, at least 75% nouns and verbs, a gender and an article on every noun (#311), each noun typed without its article near and a miss in strict spelling, ids named after the course, meaning pictures that exist and name what they show, a mnemonic picture on each of the first five words, and a clean import beside the seed.

```bash
bun run db:import-course courses/spanish-starter.json                          # into your local database
bun run db:import-course path/to/course.json --target staging                  # shows what would change
bun run db:import-course path/to/course.json --target staging --yes            # imports it
bun run db:import-course path/to/course.json --target production --yes         # the same for production
```

It runs from `apps/api` with your own Wrangler login, so only someone who can already change the database can import. It:

1. **Checks the file** with `courseFileSchema` and lists every problem by its place in the file (`cards.2.cardId: …`).
2. **Asks the database** what the import would change (read-only queries from `importChecks`). It stops if a card or mnemonic id already belongs to another course or to a learner, if another account holds Klopo's email, or if the file has dropped words the course has now: deleting a word deletes every learner's progress on it. `--remove-missing` allows that, on purpose.
3. **Prints a summary**, and for staging or production stops there unless you add `--yes`.
4. **Imports the file as one SQL file** (`importStatements` in [`src/import/course-import.ts`](./src/import/course-import.ts)) through `wrangler d1 execute`.

Running it again is safe. Every row is an upsert by id, so an unchanged file changes nothing, and words keep their ids, so learners' progress and votes stay. Reordering the file reorders the course. A course keeps the date it was first published; `"published": false` hides it again.

**Starter mnemonics are credited to Klopo**, the mascot: a `users` row, `usr_klopo`, named "Klopo", with an `.invalid` email and no account, so no one can sign in as it. Sign-up refuses `.invalid`, `.test`, `.example` and `.localhost` addresses (`EMAIL_RESERVED`, #184), so no learner can take that email first. Until `0011_klopo_author` it was `usr_memli`, named "Memli" (#215). A starter mnemonic the file no longer has is deleted; learners' own mnemonics are never touched.

**Production** is `lingoblack-production` (#114). Import a course to staging first and check it there; the prototype seed never goes to production.

### Changing the schema

1. Edit `src/db/schema.ts`.
2. `bun run db:generate` writes the next migration in `drizzle/migrations/`. Read the SQL.
3. `bun run db:migrate` applies it to your local database.
4. Commit the schema and the migration together.

Never edit a migration that is already committed; write a new one. CI regenerates the migrations and fails if anything changes, so a schema edit without its migration cannot merge. Prettier skips `drizzle/` for the same reason.

**Watch for table rebuilds.** SQLite cannot change most constraints in place, so for those `drizzle-kit` writes a rebuild: `PRAGMA foreign_keys=OFF`, create `__new_<table>`, copy the rows, drop the old table, rename. On D1 that destroys data. D1 runs each migration as one transaction, where that pragma does nothing, so dropping the old table fires every `ON DELETE CASCADE`. Rebuilding `courses` deletes every card, mnemonic, progress row and review; `PRAGMA defer_foreign_keys` does not stop it either. Both were tried while writing `0002`.

If a generated migration has `__new_` in it and the table has children, do not commit it. Reach the same rule another way: a trigger (as in `0002`), a new column, or a new table. For hand-written SQL, `bun run drizzle-kit generate --custom --name <name>` makes an empty migration that CI's regenerate check accepts.

[`src/db/migrations-d1.test.ts`](./src/db/migrations-d1.test.ts) guards this. It applies the first migration to a real D1, adds rows written for that first schema (not the seed, which follows the latest one), then applies each later migration and fails if any table lost rows. A migration may add rows, as `0006` does.

### Tests

Two kinds of database, for two kinds of test.

**Schema and seed tests** run on an in-memory SQLite database (Node's built-in `node:sqlite`, no extra package), built from the real migration files by [`src/db/test-database.ts`](./src/db/test-database.ts). They are instant.

- [`src/db/migrations.test.ts`](./src/db/migrations.test.ts) checks keys, cascades, `CHECK` constraints and the language triggers.
- [`src/db/seed.test.ts`](./src/db/seed.test.ts) runs the seed, reads the rows back in the shape the API will send, and parses them with the Zod schemas in `@workspace/schemas`. The seed is SQL written by hand, so this is what catches a misspelled part of speech, broken JSON, or a picture that does not exist. It also seeds twice to prove nothing is duplicated and progress survives.

**Migration safety** ([`src/db/migrations-d1.test.ts`](./src/db/migrations-d1.test.ts)) also needs a real D1, because plain SQLite applies `PRAGMA foreign_keys=OFF` and would hide the data loss described in "Changing the schema".

**Route tests** ([`src/routes/*.test.ts`](./src/routes)) need what a route needs: a D1 binding. [`src/db/test-d1.ts`](./src/db/test-d1.ts) gets one from wrangler's `getPlatformProxy`, which starts `workerd`, the runtime `wrangler dev` and Cloudflare use, with an in-memory database. So the tests call the real routes on a real D1, limits included, and never touch your local database. They add their own rows with Drizzle; one group runs the real seed.

The server's clock is faked in these tests (`vi.useFakeTimers({ toFake: ["Date"] })`), so "a card comes due later" is a line of code, not a wait.

To start over locally, delete `.wrangler/state` and run `bun run db:setup`.

### Backing up and restoring

`wrangler d1 export` writes a database to one SQL file, but that file does not load as it comes: it fills each table right after making it, so the first row that points at a later table fails with `no such table`. `db:order-export` puts every table first, then the rows parents first ([`src/import/order-export.ts`](./src/import/order-export.ts)):

```bash
bun run db:order-export <export.sql> <ordered.sql>
```

A restore also brings back access that was ended after the backup: an old password, a removed passkey, a deleted account, a revoked invite. `db:ended-since` compares an export of the restored database with the export made just before the restore, and writes the statements that end those again ([`src/import/ended-since.ts`](./src/import/ended-since.ts)). It only writes a file. Read it, then load it:

```bash
bun run db:ended-since <restored.sql> <damaged.sql> <ended.sql>
```

Load the ordered file into an **empty** database with `wrangler d1 execute --file`, before any deploy runs the migrations on it. The full steps, the practice run and Cloudflare's Time Travel are in the [maintenance plan](../../docs/maintenance-plan.md#63-back-up-the-database). An export holds learners' accounts: keep it outside the repository, and for 30 days at most.

## Layout

| File                           | Purpose                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app.ts`                   | The Hono app. It mounts the routes. Tests import this.                                                                                       |
| `src/routes/catalog.ts`        | `GET /api/catalog` and `GET /api/catalog/:courseId`.                                                                                         |
| `src/routes/courses.ts`        | `GET /api/courses`, `GET /api/courses/:courseId/study`, and adding or removing a course (`/enrollment`).                                     |
| `src/routes/reviews.ts`        | `POST /api/reviews`.                                                                                                                         |
| `src/routes/history.ts`        | `GET /api/history`.                                                                                                                          |
| `src/routes/settings.ts`       | `GET` and `PUT /api/settings`.                                                                                                               |
| `src/routes/course-settings.ts` | `GET` and `PUT /api/courses/:courseId/settings` (#315).                                                                                     |
| `src/routes/feedback.ts`       | `POST /api/feedback`.                                                                                                                        |
| `src/routes/pulse.ts`          | `/api/pulse/*`: the first-party proxy to PostHog (#211).                                                                                     |
| `src/lib/pulse-project.ts`     | `isOwnProject`: whether a body's events are all for the project in the secret `POSTHOG_PROJECT_KEY` (#397).                                             |
| `src/lib/errors.ts`            | `errorResponse`, plus the app-wide not-found and error handlers.                                                                             |
| `src/lib/validate.ts`          | `validate`: checks a body or query string against a schema.                                                                                  |
| `src/lib/viewer.ts`            | `requireViewer`, which needs a session, and `viewerId`, who is asking.                                                                       |
| `src/lib/same-origin.ts`       | `requireSameOrigin`: a write must come from the app's own origin.                                                                            |
| `src/lib/rate-limit.ts`        | `limitRequests`, `limitLearner`, `limitReads` and `consume`: LingoBlack's own rate limits and the daily review budget, counted in D1.        |
| `src/lib/auth.ts`              | Better Auth's configuration: sign-up, sign-in and sessions under `/api/auth/*`.                                                              |
| `src/lib/invites.ts`           | Beta invite codes: making, checking and hashing one (#191).                                                                                  |
| `src/lib/cleanup.ts`           | `deleteExpiredRows`: the daily cleanup the Privacy Policy promises. The cron in `wrangler.jsonc` runs it at 04:00 UTC.                       |
| `src/lib/background.ts`        | `later`: work that finishes after the answer, on the request's `waitUntil`.                                                                  |
| `src/email/`                   | Account emails (#175): the copy by locale, rendering, and `sendLater`.                                                                       |
| `src/test-setup.ts`            | Runs before every test. Stands in for the breached-password service.                                                                         |
| `src/lib/review-batch.ts`      | Pure: reported reviews to new progress, on the server's clock.                                                                               |
| `src/env.ts`                   | What Cloudflare passes the Worker (the bindings, vars and secrets), and what middleware passes a route (`viewerId`).          |
| `src/db/client.ts`             | Drizzle around the D1 binding, `runTogether` (one transaction) and `idGroups`.                                                               |
| `src/db/schema.ts`             | The tables, in Drizzle.                                                                                                                      |
| `src/db/content.ts`            | Reads courses, cards and mnemonics as `@workspace/schemas` shapes.                                                                           |
| `src/import/course-import.ts`  | Turns a course file into import SQL, and the checks to run first.                                                                            |
| `src/import/order-export.ts`   | Reorders a D1 export so it loads into an empty database.                                                                                     |
| `src/import/ended-since.ts`    | After a restore, the SQL that ends again what was ended since the backup.                                                                    |
| `src/invites/invite-admin.ts`  | The SQL and the reports behind the three invite scripts.                                                                                        |
| `src/owner/feedback-admin.ts`, `src/owner/account-admin.ts` | The SQL and the printed lines behind `db:feedback` and `db:account` (#399).                                        |
| `src/owner/sql-text.ts`        | Text as a SQL value made only of hex digits, for scripts that can't bind values.                                                             |
| `src/scripts/d1.ts`            | What the `db:*` scripts share: which database, and how to reach it.                                                                          |
| `src/scripts/create-invites.ts`, `src/scripts/invites.ts`, `src/scripts/invite-batches.ts` | `bun run db:create-invites`, `bun run db:invites` and `bun run db:invite-batches`.                                                             |
| `src/accounts/new-accounts.ts`, `src/scripts/new-accounts.ts` | `bun run db:new-accounts`: the query and its report, and the command (#388). |
| `src/scripts/feedback.ts`, `src/scripts/account.ts` | `bun run db:feedback`: the newest notes. `bun run db:account`: shows one learner's account, or deletes it by id.         |
| `src/scripts/order-export.ts`  | `bun run db:order-export`.                                                                                                                   |
| `src/scripts/ended-since.ts`   | `bun run db:ended-since`.                                                                                                                    |
| `src/scripts/import-course.ts` | `bun run db:import-course`: checks, confirms and imports a course file through Wrangler.                                                     |
| `src/db/progress.ts`           | Reads and saves `user_progress` as core's `CardProgress`.                                                                                    |
| `src/db/enrollments.ts`        | Which courses a learner added to their dashboard: read, add and remove.                                                                      |
| `src/db/settings.ts`, `src/db/course-settings.ts` | A learner's settings, and what they changed for one course.                                                               |
| `src/db/feedback.ts`           | Saves a note only while the learner is under every cap.                                                                                      |
| `src/db/reviews.ts`            | Writes the review log with progress; reads it back for history and the daily limit.                                                          |
| `drizzle/migrations/`          | Generated SQL migrations. Never edited by hand.                                                                                              |
| `seed/prototype.sql`           | Local data: the prototype learner, starter courses, cards and mnemonics.                                                                     |
| `src/db/test-database.ts`      | For tests: an in-memory SQLite database from the real migrations and seed.                                                                   |
| `src/db/test-d1.ts`            | For route and migration tests: a real in-memory D1, plus rows to fill it.                                                                    |
| `src/index.ts`                 | The Worker entry: the app, and the daily cleanup on its cron.                                                                                |
| `src/**/*.test.ts`             | Vitest. `app.request("/api/...")` calls a route with no server running.                                                                      |
| `wrangler.jsonc`               | Worker name, entry, compatibility date and flags, D1 binding, `BETTER_AUTH_URL`, required secrets, dev port.                                 |
| `.dev.vars.example`            | The local secrets to copy into `.dev.vars`.                                                                                                  |
| `worker-configuration.d.ts`    | Generated by `bun run cf-typegen`. Workers runtime types for this compatibility date, plus the global `Env` with `DB`. Never edited by hand. |

## Scripts

| Script                                  | Purpose                                                                                                                           |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`                           | `wrangler dev` on port 8787                                                                                                       |
| `bun run db:setup`                      | Apply migrations and seed the local database. Safe to run again                                                                   |
| `bun run db:generate`                   | Write a migration from `src/db/schema.ts`                                                                                         |
| `bun run db:migrate`                    | Apply new migrations to the local database                                                                                        |
| `bun run db:seed`                       | Create or update the seeded learner, courses, cards and mnemonics                                                                 |
| `bun run test`                          | Vitest                                                                                                                            |
| `bun run cf-typegen`                    | `wrangler types`: regenerate `worker-configuration.d.ts`. Run it after changing `wrangler.jsonc` or upgrading wrangler            |
| `bun run typecheck`                     | `tsc --noEmit` with the generated Workers types                                                                                   |
| `bun run lint`                          | ESLint                                                                                                                            |
| `bun run build`                         | `wrangler deploy --dry-run`: bundles the Worker and uploads nothing. It fails if an import cannot run on Workers.                 |
| `bun run db:migrate:staging`            | Apply new migrations to `lingoblack-staging`. The staging deploy runs it first                                                    |
| `bun run db:migrate:production`         | Apply new migrations to `lingoblack-production`. The production deploy runs it first                                              |
| `bun run db:seed:staging`               | Seed `lingoblack-staging`. Run by hand after changing the seed; deploys don't                                                     |
| `bun run db:create-invites --count <n>` | Make invite codes in the local database, or `--target staging --yes`. `--batch <label>` names their channel. Prints each once. See "Invite codes"                        |
| `bun run db:invites`                    | Count the invite codes left, list who claimed which, or `--revoke <code>`. See "Invite codes"                                     |
| `bun run db:invite-batches` | Count sign-ups, first sessions and day 7 retention per invite batch (#213). See "Invite codes" |
| `bun run db:new-accounts` | Count the new accounts, how many studied and how many came back the next day (#388). See "New accounts" |
| `bun run db:import-course <file>`       | Import a course file into the local database, or `--target staging --yes` / `--target production --yes`. See "Importing a course" |
| `bun run db:order-export <in> <out>`    | Reorder a D1 export so it loads into an empty database. See "Backing up and restoring"                                            |
| `bun run db:ended-since <a> <b> <out>`  | After a restore, write the SQL that ends again what was ended since the backup. See "Backing up and restoring"                    |
| `bun run deploy:staging`                | Deploy `lingoblack-api-staging`. The staging deploy runs it before the gate Worker                                                |
| `bun run deploy:production`             | Deploy `lingoblack-api-production`. The production deploy runs it before the gate Worker                                          |

## Rules

- Domain logic comes from `@workspace/core`. Request and response shapes come from `@workspace/schemas`. Do not fork either here.
- Errors go out through `errorResponse` as stable **codes**, never finished English sentences.
- No React, DOM or `@workspace/ui` imports. ESLint enforces it.

## Not yet

- **Undo and FSRS parameter training.** The review log has what both need; nothing uses it for them yet.
- **"Cleared" on past days.** A day the learner finished everything under the goal shows a check today, but not once it is past: that needs what was due at the end of each day, which nothing records yet.
- **A daily goal per learner.** Everyone's is 50 words (`DAILY_GOAL_WORDS` in core).
