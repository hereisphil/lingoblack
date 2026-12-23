# `@workspace/core`

Pure TypeScript **domain logic** for LingoBlack: answer checking, FSRS scheduling, response-time nudges, and the study-session state machine. No React, no DOM, no React Native, no I/O, and no clock: every function that needs the time takes `now`.

The web app, the Hono API (`apps/api`, #106) and the future mobile app call the same functions, so the rules never fork. Apps import `@workspace/core` only, **never `ts-fsrs` directly**.

## Product stance: not an Anki clone

LingoBlack is for everyday learners and schools. Beginners shouldn't have to pick among cryptic `Again / Hard / Good / Easy` buttons. The default is **assistive grading**: the app checks typed answers, tells a typo from a struggle, and nudges (never punishes) based on response time. FSRS does the scheduling math; this package is the **human interface** to it.

The grading modes (#133), Speed Review and Classroom mode (#134), and multiple choice (#137) are built. Speech scoring (#137) is a hook with no exercise yet, and the school pack (#136) is still planned. Strict spelling (#147) is opt-in, one language at a time: see "Strict spelling" below.

## Pipeline

```text
typed answer + elapsedMs (measured by the app, paused while the tab is hidden)
        │
        ▼
  Evaluator ─────────────► exact | near (accent / typo / …) | wrong, with the differences
        │
        ▼
  outcomeChoices ────────► what the learner may pick   ◄── suggestOutcome (timing nudge)
        │
        ▼  learner confirms
  Rating Mapper ─────────► missed | tough | got_it | easy  →  FSRS rating 1–4
        │
        ▼
  FSRS-7 (ts-fsrs) ──────► new CardProgress + review log
```

The session reducer runs the whole loop for a queue of cards.

## Exports

| Import                                      | What it gives you                                                                                                                                                                      |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/core/answer/evaluate`           | `evaluateAnswer`, the `Evaluation` type, `recallVerdict` and `spellingCheck` (#147)                                                                                                    |
| `@workspace/core/answer/spelling`           | `spellingDifferences`, `markDifferences`, `strictForm` and the `SpellingDifferenceKind` codes (#147)                                                                                    |
| `@workspace/core/answer/choice`             | `evaluateChoice`: a multiple-choice pick, as an `Evaluation` (#135) |
| `@workspace/core/answer/listening`          | `evaluateDictation`: a heard word typed back, homophones near (#135) |
| `@workspace/core/answer/speech`             | `evaluateSpeech`, `SpeechAlternative`, `MIN_SPEECH_CONFIDENCE`: a hook for scoring a spoken word later (#137) |
| `@workspace/core/answer/policy`             | `answerPolicy`, `AnswerPolicy`, `DEFAULT_POLICY`, `typosAllowed`: per-language leniency (#135)                                                                                         |
| `@workspace/core/keyboard/answer-field-reducer` | `answerFieldReducer`, `startAnswerField`, `AnswerFieldState`, `AnswerFieldEvent`: the answer field with its on-screen keys (#147) |
| `@workspace/core/keyboard/hangul`           | `typeJamo`, `deleteJamo`: the on-screen keyboard's Korean syllable composition (#147)                                                                                                  |
| `@workspace/core/answer/same-meaning`       | `sameMeaningTerms`: each word's other words in the course with the same shown meaning (ser and estar)                                                                                  |
| `@workspace/core/srs/outcome`               | `ReviewOutcome`, `GradingMode`, `Grading`, `outcomeChoices`, `recognitionChoices`, `applyOutcome`, `previewOutcomeDue`, `spellingOutcome`                                              |
| `@workspace/core/srs/progress`              | `CardProgress`, `createProgress`, `isDue`, plus rating-level `applyRating` / `previewDue`                                                                                              |
| `@workspace/core/study/timing`              | `capElapsedMs`, `suggestOutcome`, `suggestFlipOutcome`, `suggestChoiceOutcome`, `defaultOutcome`, `attemptChoices`, `Attempt`, `speedReviewMs`, `TIME_UP_CHOICES`, `MAX_INFORMATIVE_MS`, `MAX_SPEED_REVIEW_MS` |
| `@workspace/core/study/exercise`            | `Exercise`, `EXERCISES`, `exerciseKind`, `exerciseAsks`, `exerciseAnswers`, `exerciseOtherWords`, `exerciseLanguage`, `pickExercise`, `spellingDue`, `checksSpelling`, `ExerciseMaterials`                                               |
| `@workspace/core/study/choice`              | `choiceDistractors`, `choiceOptions`, `hasChoice`, `CHOICE_OPTIONS`, `MIN_CHOICE_OPTIONS`, `ChoiceDistractors`: a choice card's options (#137) |
| `@workspace/core/random/seeded-random`      | `seededRandom`: a repeatable `Math.random` for tests and previews                                                                                                                      |
| `@workspace/core/study/course-progress`     | `summarizeCourseProgress`, `sessionCards`, `extraNewCards`, `StudyMode`, `isSeen`, `isMastered`, `isTricky` and their thresholds                                                       |
| `@workspace/core/study/spelling-stats`      | `summarizeSpelling`, `SpellingStats`, `SpellingCheckCount` |
| `@workspace/core/study/history`             | `summarizeHistory`, `historyWindows`, `daysOfStudy`, `newWordsStartedOn`, `todayWindowStart`, `retentionStart`, `localDate`, `shiftDate`, `DAILY_GOAL_WORDS`                           |
| `@workspace/core/study/session-reducer`     | `startSession`, `startLearnSession`, `sessionReducer`, `sessionCounts`, `sessionAttempt`, `LEARN_BATCH_SIZE`, `SessionCard`, `SessionState`, `PausableState`, `SessionEvent`, `SessionReview`            |
| `@workspace/core/study/summary`             | `summarizeSession`: what a finished session adds up to, for the summary screen                                                                                                         |
| `@workspace/core/form/form-reducer`         | `createFormReducer`, `startForm`, `FormState`, `FormEvent`, `FieldErrors`, `Validate`                                                                                                  |
| `@workspace/core/form/sign-in-method-reducer` | `signInMethodReducer`, `startSignInMethod`, `idleSignInMethod`, `SignInMethod`, `SignInMethodState`: a sign-in without the form, Google or a passkey, one at a time (#107) |
| `@workspace/core/menu/menu-reducer` | `menuReducer`, `startMenu`, `MenuState`, `MenuEvent`: a menu that fades out before it leaves the page (#123) |
| `@workspace/core/study/word-demo-reducer` | `wordDemoReducer`, `startWordDemo`, `WordDemoState`, `WordDemoEvent`: the homepage's one-word demo (#292) |
| `@workspace/core/form/saved-notice-reducer` | `savedNoticeReducer`, `startSavedNotice`: the "saved" notice of a form that is saved again and again (#244)                                                                            |

Apps should schedule through **outcomes** (`applyOutcome`), not ratings. The rating-level helpers stay exported for `srs/outcome` and tests.

### Evaluator — `answer/evaluate`

`evaluateAnswer(expected, typed, options?)` compares a typed answer with one or more accepted answers. `options.language` is the BCP 47 tag of the language the answer is written in, and picks its [answer policy](#answer-policy--answerpolicy); `options.policy` overrides it.

- **`exact`**: the same, ignoring case, extra spaces, punctuation, full- or half-width forms and invisible characters (`"  QUÉ  tal "` matches `"¿Qué tal?"`, `ＨＯＬＡ` matches `hola`).
- **`near`, `reason: "accent"`**: right apart from accents (`ano` for `año`), whatever the answer's length. Never silently exact, unless the language leaves its marks out of everyday writing (Arabic, Hebrew). œ, æ and ß, which Unicode never splits into a letter and an accent, count as spelled out (#288): `oeuf` for `œuf`, `aegis` for `ægis`, `strasse` for `Straße`, since most keyboards have no key for them and writers of French and German use the spelled-out form when they can't type them. ø, ł, đ and ı count as their plain letters (`lodz` for `łódź`). They all still count as one letter when the typos forgiven are decided: `œuf` is 3 letters, so none.
- **`near`, `reason: "typo"`**: a few typos, counted after ignoring accents with an in-house Damerau–Levenshtein (a swap of neighbouring letters is one typo). Letters are graphemes, and a Hangul syllable counts its jamo. By default none are forgiven for 1–3 letters, 1 for 4–7, and 2 for 8 or more.
- **`near`, `reason: "other-word"`**: none of the accepted answers is close, but the learner typed one of `otherWords`, a word right for the prompt that the card doesn't teach (#247). `estar` on ser's card, which asks for "to be". Accents may be wrong; typos are not forgiven. `matched` is that word.
- **`near`, `reason: "infinitive"`**: the verb without the word that opens its infinitive (#312): `eat` for `to eat`. Only where the answer's language has such a word (`infinitiveMarker`, English's "to"), and only against an accepted answer that opens with it. The bare verb is forgiven the accents and typos the answer itself would be (`drnk` for `to drink`). `matched` is the whole infinitive, and `differences` is empty: the app says the infinitive, with no letters to highlight.
- **`near`, `reason: "article"`**: the noun without its article, or with another (#311): `fromage` or `la fromage` for `le fromage`. See [Articles](#articles) below. `differences` is empty: the app says the noun with its article.
- **`wrong`**: anything further off, or blank.

`matched` is the accepted answer, as written on the card, that the learner came closest to.

The session reducer passes the language: a `SUBMIT` carries the course's `languages`, and `exerciseLanguage` picks the learning language when the card asks for the word, the answer language when it asks for the meaning.

#### Contract

What every caller, the web app today and the mobile app later, can rely on. Changing any of it is a breaking change to `@workspace/core`.

**In**

| Argument             | Type                        | Notes                                                                                                                              |
| -------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `expected`           | `string \| readonly string[]` | Every accepted answer, as written on the card. At least one, or `evaluateAnswer` throws a `RangeError`.                           |
| `typed`              | `string`                    | Exactly what the learner typed, untrimmed. Normalizing is the Evaluator's job, never the app's.                                    |
| `options.otherWords` | `readonly string[]`         | Words right for the prompt but not the card's (`exerciseOtherWords`). Default none.                                                |
| `options.language`   | BCP 47 tag                  | The answer's language (`exerciseLanguage`). Left out, the default policy applies, as before #135.                                 |
| `options.policy`     | `AnswerPolicy`              | Replaces the language's policy whole, for a setting or a strict mode. Spread `answerPolicy(language)` to change one knob.           |
| `options.strictness` | `"assistive" \| "strict"`   | `strict` holds the answer to how it is written: see "Strict spelling" below (#147). Default `assistive`.                            |
| `options.caseMatters` | `boolean`                  | Strict only: whether capitals count. Default true; false for a card marked `ignoreCase`.                                           |

**Out**: an `Evaluation`, one of `exact`, `near` (`accent`, `typo`, `other-word`, `infinitive` or `article`, and with strict spelling `case`, `punctuation` or `spacing`) or `wrong`. A `near` lists its `differences`, empty for `other-word`, `infinitive` and `article`.

- **Pure.** No I/O, no clock, no randomness, no locale of the device: the same arguments give the same result on every platform.
- **Blank is wrong.** An answer that normalizes to nothing (spaces, punctuation) is `wrong`, whatever the options.
- **Exact means equal.** `exact` only when the typed answer and an accepted one normalize to the same text. A wrong accent is never `exact`, unless the policy's `accentMiss` is `ignored`.
- **`matched` is written as given.** On `exact` and `near` it is one of `expected`, or of `otherWords` for `other-word`, as passed in, never normalized, so the app can show the card's spelling.
- **`typos`** is 0 for `accent` and `other-word`, and from 1 to the policy's `typosAllowed` for `typo`. For `infinitive` and `article` it is the bare verb's or noun's typos, 0 when it is typed right.
- **The closest answer wins.** `exact` beats `near`, a missing accent beats a typo, fewer typos beat more, and the card's own answers beat `otherWords`, which only count when every accepted answer is `wrong`, or right but for its article: `la amiga` on el amigo's card is another right word. A missing "to" beats the typos it would otherwise count as: `understand` for `to understand` is `infinitive`, not two typos.
- **One union for every task.** `evaluateChoice` and `evaluateDictation` give the same `Evaluation`, so `outcomeChoices(evaluation, mode)` and the verdict copy cover them too.

**Using it from another app**

- Import from `@workspace/core/answer/evaluate` (and `answer/policy`, `answer/choice`, `answer/listening`), and `study/exercise` for `exerciseLanguage`. Nothing in them touches React, the DOM or React Native.
- Pass the course's `learningLanguage` and `answerLanguage` from the API with every answer; the policy is picked here, so no app keeps language rules of its own.
- The verdict copy is the app's: key it on `verdict` and `reason`, as `AnswerVerdict.tsx` does. A new `reason` would be a breaking change, since every app's copy has to handle it.
- The engine needs `String.prototype.normalize` and Unicode property escapes in regular expressions (`/\p{L}/u`). `Intl.Segmenter` is used when present. Without it, letters are code points, which gives the same verdicts for every fixture but Hindi, where a word's length in letters, and so the typos forgiven, can differ; a vowel sign is still never an accent. `languages.test.ts` runs every fixture both ways.

A `near` answer also lists its `differences` (`answer/spelling`): each slip's kind (`letters`, `accent`, `case`, `punctuation`, `spacing`), where it is in the accepted answer and in the typed one, and what was typed there, so the app can highlight the missing accent rather than only say "almost". A swap of neighbouring letters is one slip, and œ, æ or ß spelled out is an accent slip. The forgiving check lists only the accents and letters it counted. `markDifferences(answer, differences)` cuts the accepted answer into stretches with the slips in each, for highlighting. Something the learner added isn't in the accepted answer, so `markAdditions(typed, differences)` marks it in the typed one.

#### Articles

In French and Spanish a noun is learned with its article (`le fromage`, `el agua`), so the course stores it in `term` and the learner types it (#311). The policy's `articles` lists the words that open a noun, and a missing or wrong one is a typo, with its own reason so the app can say so.

| Typed                                                   | Verdict                                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `fromage`, `la fromage`, `un fromage` for `le fromage`  | `near`, `article`. Accents may be wrong too                                                        |
| The same, in strict spelling                            | `wrong`: a miss, by the owner's decision                                                           |
| `manzanna` for `la manzana`                             | `near`, `article`: the missing article counts as one typo beside the noun's, in the whole length  |
| `la hermana` for `el hermano`                           | `wrong`: another article and a typo make another word                                              |
| `l’eau`, `l eau` for `l'eau`                            | `exact`. In strict spelling, the space is a `punctuation` slip and the curly apostrophe is not     |
| `leau` for `l'eau`, `ke fromage` for `le fromage`       | `near`, `typo`: the article is there, mistyped                                                     |
| `el sal` for `el sol`                                   | `wrong`: the article never earns a short noun a typo it wouldn't get alone                         |
| `le manger` for `manger`                                | `wrong`: an article the word doesn't have is extra letters                                         |
| `the cheese` for `cheese`                               | `exact`: `optionalArticle`, since "the cheese" is what `le fromage` says                           |

#### Strict spelling

`evaluateAnswer(expected, typed, { strictness: "strict", caseMatters })` holds the answer to how it is written (#147). Only what the learner can't see or choose is removed (`strictForm`): the Unicode form, so a composed and a decomposed ñ are the same answer, spaces at either end, a run of spaces, which reads as one, and which apostrophe the keyboard types, since an iPhone's is curly (#311).

- **`exact`** only as written: `Canción` for `Canción`.
- **`near`** for anything the forgiving check accepts. Its reason is the forgiving one (`accent`, `typo`), or, for an answer that check calls exact, `case`, `punctuation` or `spacing`. Every slip is in `differences`.
- **`caseMatters`** is true unless the card's author marked capitals as not mattering for that word (`ignoreCase` in the course file).

Recalling a word and spelling it exactly are different skills, so they are graded apart. **Recall** goes by `recallVerdict(evaluation)`, which counts a `case`, `punctuation` or `spacing` slip as exact: strict spelling never makes a recalled word harder to schedule, and `outcomeChoices` and the timing nudges use it. **Spelling** goes to its own FSRS track per card: `spellingCheck(evaluation, strictness)` says which kinds of slip a recalled word had (`null` for a wrong answer, another right word, a verb without its "to", a noun without its article, or nothing typed), and `spellingOutcome(check)` rates the track `got_it` when it was written exactly and `missed` when not. Every check goes in the review log, strict or not, so spelling accuracy by kind can be counted per language.

**The one exception is the article** (#311). Strict spelling makes a missing or wrong article `wrong`, so the word is missed and comes back, though the forgiving check calls it near. The article isn't a matter of how the word is written: it is the gender, the part a strict learner asked to be held to. The spelling track is left alone, as for any wrong answer.

The forgiving check runs with the language's policy, so strict holds what the policy forgives to how it is written: `oclock` for `o'clock` is a `punctuation` slip in English. Where the policy leaves accents out of everyday writing (`accentMiss: "ignored"`, Arabic's vowel points), strict leaves them out too.

Only words typed in the learning language are held to strict spelling. A meaning, typed in the learner's own language, is always checked the forgiving way, and has no spelling tracked. The session reducer's `SUBMIT` takes `strictness`, and records each review's `spelling`.

### Answer policy — `answer/policy`

`answerPolicy(language)` gives the rules for answers in one language, as plain data (`AnswerPolicy`), so the web app, the API and the mobile app share them and a strict mode (#147) can swap one knob. A language with no rules of its own, or none, gets `DEFAULT_POLICY`.

| Knob                 | Default                       | What it decides                                                                                                                                                  |
| -------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typos`              | 1 from 4 letters, 2 from 8    | Typos forgiven by the answer's length in letters. `typosAllowed(letters, policy)` reads it.                                                                     |
| `accentMiss`         | `near`                        | An answer right apart from its accents: `near` whatever its length, `ignored` (exact), or `typo`, each wrong accent counted as a typo.                           |
| `ignoredPunctuation` | none                          | Punctuation dropped outright, joining the letters around it. Any other punctuation breaks words, so `arc en ciel` is `arc-en-ciel` exactly.                      |
| `spaces`             | `words`                       | `ignored` where words are written without spaces: spaces and punctuation are dropped, never counted as typos.                                                    |
| `spelledOut`         | none beyond œ, æ, ß           | Letters writers spell out without the key. Typed that way, the answer is a missing accent, not typos.                                                            |
| `infinitiveMarker`   | none                          | The word that opens an infinitive. An accepted answer that opens with it, typed without it, is `near` with `reason: "infinitive"` (#312).                        |
| `articles`           | none                          | The words that open a noun. An accepted answer that opens with one, typed with another or none, is `near` with `reason: "article"` (#311).                       |
| `optionalArticle`    | none                          | An article that adds nothing to an answer that has none: typed with it, the answer is judged without it (#311). Not in strict spelling, and never before an infinitive. |

What each language changes:

| Language                                  | Rule                                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| English (`en`)                            | Apostrophes are ignored: `oclock` is `o'clock`, `Im sorry` is `I'm sorry`. A phone keyboard hides the key. Infinitives open with "to": `eat` for `to eat` is near. "The" is optional: `the cheese` is `cheese`. |
| French (`fr`)                             | Nouns open with le, la, l', les, un, une, des, du, de la or de l'.                                                           |
| Spanish (`es`)                            | Nouns open with el, la, los, las, un, una, unos or unas.                                                                     |
| German (`de`)                             | ä, ö and ü may be spelled `ae`, `oe` and `ue`: `Maedchen` for `Mädchen` is a missing accent.                                 |
| Danish, Norwegian (`da`, `nb`, `nn`, `no`) | å and ø may be spelled `aa` and `oe`: `Koebenhavn` for `København`.                                                          |
| Arabic, Persian, Urdu, Hebrew, Yiddish    | `accentMiss: "ignored"`: vowel points and the hamza's seat are left out of everyday writing, so `مرحبا` is `مَرْحَبًا` exactly. |
| Japanese (`ja`)                           | Spaces ignored.                                                                                                              |
| Chinese (`zh`)                            | Spaces ignored, and no typos forgiven: a wrong character is a different word.                                                |

Rules every language shares:

- **Accents** are the marks over or under a letter that a missing key drops: Latin, Greek and Cyrillic accents, Arabic and Hebrew vowel points, the hamza on an alef, and Japanese voicing marks (`かっこう` for `がっこう` is a missing accent). The vowel signs of Indic and Southeast Asian scripts are part of the letter, not accents: `कताब` for `किताब` is wrong.
- **Letters** are graphemes, so `é` is one whether typed composed or decomposed. A Hangul syllable counts as its jamo: `사과` is 4 letters, so `사가`, one jamo off, is a typo, as one key off is in English, while `물` for `말` (3 letters) is another word.
- **Invisible characters** are dropped: soft hyphens, zero-width spaces and joiners, direction marks, and the Arabic tatweel.

Fixtures for Spanish, French, English, German, Korean, Japanese, Chinese, Arabic, Hebrew, Hindi, Polish, Danish and Turkish are in `src/answer/languages.test.ts`.

### Choice and dictation — `answer/choice`, `answer/listening`

Tasks other than typing the answer give the same `Evaluation`, so `outcomeChoices`, the timing nudges and the dock need nothing new. The choice exercises (#137) use `evaluateChoice`; no exercise uses `evaluateDictation` yet.

- **`evaluateChoice(expected, picked, options?)`**: the learner picked one of the options shown. `exact` for an accepted answer, `near` with `reason: "other-word"` for one of `otherWords`, `wrong` otherwise. Never `near` for an accent or a typo: a pick is not a slip of the keyboard. The language's policy decides when two options are the same (`o'clock` and `oclock` in English).
- **`evaluateDictation(term, typed, options?)`**: the learner heard the word and typed it in its own language. Checked as a typed answer with the learning language's policy; a homophone in `homophones` (verre or vers for vert) is `near` with `reason: "other-word"`, since the ear can't tell it from the word.

### Speech, later — `answer/speech`

LingoBlack doesn't listen to the learner yet, and this module recognizes no speech. It is the hook a speaking exercise will use, so scoring stays in core.

- **`evaluateSpeech(term, alternatives, options?)`**: takes the guesses a recognizer returns, like the Web Speech API's alternatives, and checks each as dictation. The best wins: `exact`, then `near` with the fewest typos, ties in the recognizer's order. A guess below `minConfidence` (`MIN_SPEECH_CONFIDENCE`, 0.4) is skipped; a missing or 0 confidence counts, since Safari gives 0. No guess heard is `wrong`.
- It returns the same `Evaluation`, so `outcomeChoices` and the dock grade a spoken word as they do a typed one.

What a spoken exercise would add, when it is built:

1. `term-spoken` in `EXERCISES` with a `spoken` kind, offered only with a `speech` material the app sets when the device can listen.
2. A `SPEAK` event in the session reducer carrying the alternatives, and a `spoken` attempt in `study/timing` with its own quick time.
3. A migration widening the `reviews` exercise CHECK, as 0027 did for the choices.
4. Sound stays on the device: send the transcript, never the recording.

### Same meaning — `answer/same-meaning`

A card that shows the meaning and asks for the word (#247) can have more than one right answer: "to be" is ser and estar, "time" is tiempo and hora. `sameMeaningTerms(courseCards)` gives each card the other words in the course that accept its first answer, the meaning the card shows. The API sends them with each study card, and they become the Evaluator's `otherWords`.

### Rating Mapper — `srs/outcome`

Outcomes are stable codes; `apps/web` maps them to localized labels.

| Outcome  | FSRS rating | Typical label                                     |
| -------- | ----------- | ------------------------------------------------- |
| `missed` | 1           | "Missed it"                                       |
| `tough`  | 2           | "I wasn't sure"                                   |
| `got_it` | 3           | "Got it" / "Just a typo — I knew it"              |
| `easy`   | 4           | "Easy"                                            |
| `known`  | 4           | "I already know it" (a new word, from the prompt) |

`outcomeChoices(evaluation, mode)` lists what the learner may pick, worst to best. The mode is the learner's grading setting (#133), `GradingMode`; `assistive` if not given.

| Answer                       | `assistive` (default)               | `simple`           | `full`   |
| ---------------------------- | ----------------------------------- | ------------------ | -------- |
| exact                        | `got_it`, `easy`                    | `got_it`           | all four |
| near                         | `tough` (struggle), `got_it` (typo) | `missed`, `got_it` | all four |
| wrong                        | `missed`                            | `missed`           | all four |
| revealed or flipped (`null`) | all four                            | `missed`, `got_it` | all four |

- **`assistive`** lets the answer narrow the choices: the learner never confirms what the Evaluator already settled.
- **`simple`** is pass or fail. FSRS schedules well from Again and Good alone, so nothing is lost but the extra buttons. A near answer is still the learner's call, as missed or got it.
- **`full`** always offers all four, even after a wrong answer. It is for learners who want to grade every card themselves.

`Grading` is a mode with a desired retention, as a session uses them; `DEFAULT_GRADING` is `assistive` at 0.9.

`recognitionChoices(evaluation, mode)` is the same after a pick from a few options (#137), with one change: a right pick in `assistive` offers `tough` ("No, I guessed") and `got_it` ("Yes, I knew it"), never `easy`. Recognizing a word is easier than recalling it, and one pick in four is right by luck.

`known` is never one of these choices: it comes from the prompt, before any answer, and only for a word the learner has never reviewed (`canMarkKnown(progress)`). It schedules like `easy`, about 54 days out, so a word the learner knows comes back once as a check. It is logged as its own outcome, so history can tell "knew it on sight" from "typed it easily" (#158). The dock's four are typed `AnswerOutcome`; `ReviewOutcome` adds `known`.

`applyOutcome(progress, outcome, now, { desiredRetention })` returns `{ progress, log }`; the log includes the outcome. `previewOutcomeDue(progress, now, { desiredRetention })` gives the next due date for each outcome, for hints like "see this again in 5 days". Both schedule at 0.9 when no desired retention is given.

### FSRS scheduling — `srs/progress`

`CardProgress` is plain JSON (UTC ISO timestamps), so the same value works in React state, TanStack Query, HTTP and a D1 row. `@workspace/schemas/srs/progress` validates it at the HTTP boundary. Persist all eleven fields:

| Field            | Meaning                                          |
| ---------------- | ------------------------------------------------ |
| `cardId`         | The card this progress is for                    |
| `state`          | `new`, `learning`, `review` or `relearning`      |
| `due`            | When it should next be reviewed                  |
| `lastReview`     | `null` until the first review                    |
| `stability`      | Days until recall probability falls to 90%       |
| `stabilityFast`  | FSRS-7's short-term stability                    |
| `difficulty`     | 1 (easy) to 10 (hard); 0 before the first review |
| `reps`, `lapses` | Reviews, and times forgotten after being learned |
| `learningStep`   | Position in the learning or relearning steps     |
| `scheduledDays`  | Days between `lastReview` and `due` (fractional) |

The scheduler is ts-fsrs v6's **FSRS-7** preset with 90% desired retention, built synchronously so a reducer never awaits. A test checks it schedules exactly like `DefaultScheduler()`. Other details:

- **Desired retention** is the learner's choice (#133): the chance of remembering a word when it comes due. `applyRating` and `previewDue` take `{ desiredRetention }`, and `schedulerFor(r)` builds one scheduler per value, from 0.7 to 0.99. FSRS-7 is steep here: a third "got it" in a row is due in about 481 days at 0.85, 100 at 0.9 and 10 at 0.95. The API schedules with the learner's saved value, so the web app's due hints and the saved schedule agree.

- **Fuzz is on**: intervals of 2.5+ days shift slightly so cards learned together don't come due together. It's seeded by card ID and review count, so the same review always gives the same result.
- **Clock skew**: a review dated before the card's last review is treated as happening at the last one. The API should still stamp reviews with the server's time (#112).
- **Review logs** record the card _before_ the review, for undo and future parameter training.
- FSRS-7 is bold with first reviews: a brand-new card rated `got_it` is due in about 4.8 days, `easy` in about 54. See the note in #51.

### Silent timing — `study/timing`

- `capElapsedMs(ms)` drops broken measurements (negative, `NaN`, infinite) and caps long gaps at 30 s. Store the result as a review's `durationMs`.
- `suggestOutcome({ evaluation, elapsedMs, progress })` returns an outcome to pre-highlight, or `null`. A quick exact answer suggests `easy` (never on a first review); a quick near answer suggests `got_it`, a slow one `tough`. "Quick" is 2 s plus 0.3 s per character. Timing never lowers a grade on its own.
- `suggestFlipOutcome({ answer, elapsedMs })` does the same for a flip card, where nothing was typed. It uses the same "quick" for the answer the learner had to think of. From twice that it suggests `tough` ("I think so"), from four times `missed` ("No, I didn't"). Otherwise it returns `null` and the default, `got_it`, stands. An everyday session has no visible countdown: that is Speed Review, below.
- `suggestChoiceOutcome({ options, elapsedMs })` does the same for a right pick (#137). "Quick" is 2 s plus 0.1 s per letter of every option, the time to read them. From twice that it suggests `tough`, a soft miss: a slow pick was likely a search or a guess. Otherwise `null`, and the default is `got_it`.
- `defaultOutcome(attempt, elapsedMs, progress, mode)` is the outcome Enter confirms. The timing nudge when there is one, else `got_it` for a right answer or a flip (never `easy`) and `missed` for a wrong answer, a reveal or a time-up. `null` on a near answer with no nudge: only the learner knows which it was. In `simple` mode a nudge to `tough` or `easy` becomes `got_it`, the only pass it offers.
- `attemptChoices(attempt, mode)` is the outcomes the learner may pick: `outcomeChoices(evaluation, mode)` for a typed answer, `recognitionChoices(evaluation, mode)` for a pick, `outcomeChoices(null, mode)` for a flip, and only `missed` (`TIME_UP_CHOICES`) for a time-up, in any mode.

**Speed Review (#134)** is the opt-in session with a countdown. `speedReviewMs(card)` is a card's time: 5 s plus 0.4 s a letter of `exerciseAnswers(card)[0]` for a typed card, 4 s plus 0.15 s a letter for a flip card, 2 s more for `listening-flip`, and 3 s plus 0.1 s a letter of every option for a choice card, rounded up to whole seconds and never over `MAX_SPEED_REVIEW_MS` (20 s, under the 30 s past which a time says nothing). When it runs out, the app sends `TIME_UP` (below).

Measuring the time, and stopping it while the tab is hidden or the session paused, are app concerns.

### Exercises: `study/exercise`

A session can test one word in more than one way (#245). Every exercise ends in the same outcomes, Rating Mapper and FSRS, so a word has one memory whichever way it was tested.

| Exercise         | Kind  | The learner…                                                    | Answer (`exerciseAnswers`) |
| ---------------- | ----- | --------------------------------------------------------------- | -------------------------- |
| `meaning-typed`  | typed | sees the word, types its meaning                                | `answers`                  |
| `listening-flip` | flip  | hears the word, thinks of its meaning, flips (#246)             | `answers`                  |
| `term-typed`     | typed | sees the meaning, types the word (#247)                         | `[term]`                   |
| `picture-flip`   | flip  | sees a picture of the meaning, thinks of the word, flips (#248) | `[term]`                   |
| `meaning-choice` | choice | sees the word, picks its meaning from up to four (#137)        | `answers`                  |
| `term-choice`    | choice | sees the meaning, picks the word from up to four (#137)        | `[term]`                   |

- **Typed**: `SUBMIT` checks the answer with the Evaluator, or `REVEAL` skips it, as before.
- **Flip**: `FLIP` turns the card over with nothing to check (`evaluation: null`), so the learner may pick any of the four outcomes. `suggestFlipOutcome` moves the default down after a slow flip.
- **Choice**: `CHOOSE` checks the option picked with `evaluateChoice` against `exerciseAnswers(card)`, or `REVEAL` skips it. Its outcomes are `recognitionChoices`, and `suggestChoiceOutcome` moves the default to `tough` after a slow pick.

The reducer ignores `SUBMIT` on a flip or choice card, `CHOOSE` on any other card or for a pick that isn't one of the card's `options`, `REVEAL` on a flip card and `FLIP` on any other. A missed card comes back as the same exercise, with the same options in the same places.

A choice card's options come from the course (#137). `choiceDistractors(cards, cardIds, pool)` gives each card up to `pool` wrong meanings and wrong words. Words of the same part of speech come first: with nouns around it, "to eat" is the only option with "to", and the learner picks it without knowing the word. Then the nearest in course order, since words learned together are likely mix-ups. It never gives one that is also right: another card's meaning for the same word (bank and bench for banco), or a word that accepts the card's shown meaning (estar for ser). The API runs it and sends the result (`distractors`). `choiceOptions(card, distractors, random)` draws `CHOICE_OPTIONS - 1` (3) of them at random and shuffles the answer in. `hasChoice(distractors)` says whether there are enough for at least `MIN_CHOICE_OPTIONS` (3).

When the meaning is the prompt, another word can be right too: "to be" is ser and estar. `exerciseOtherWords` gives `term-typed` and `picture-flip` cards their `sameMeaning` words, which the reducer passes to the Evaluator as `otherWords`, so estar on ser's card is `near` (`reason: "other-word"`), never wrong.

`pickExercise(progress, materials, random)` says how to test a word, before the session starts:

- A word not in `review` is tested as `meaning-typed`, as it always was. That is a new word, and one in learning or relearning: the learner has not answered it right since they last missed it.
- A word in `review` gets any exercise it has: `meaning-typed` and `term-typed` always, `listening-flip` with `audio`, `picture-flip` with `meaningPicture`, which the web app sets for a card with a `meaningImage`, and `meaning-choice` or `term-choice` with `meaningChoice` or `termChoice` (`hasChoice`, #137). Each is as likely, except that the two choices together count as one: picking is easier than recalling, and can be a lucky guess.
- Under strict spelling, a word in `review` whose spelling is due is `term-typed`: the only exercise that checks spelling. `spellingDue(progress, spelling, now)` says so when the spelling track is due, or the word has none yet (#147).
- `random` is like `Math.random`. Pass `seededRandom(seed)` so tests and previews pick the same way every time.

### Study session — `study/session-reducer`

```ts
// apps/web — the React wrapper is one line
const [session, dispatch] = useReducer(sessionReducer, cards, startSession)
```

```text
meet ──NEXT / KNOW──▶ meet (next new word), or prompt (practice the batch)
                      ▲
                      └──── the batch's last word settled, more batches left

prompt ──SUBMIT / CHOOSE / REVEAL / FLIP / TIME_UP──▶ answered ──RESOLVE──▶ prompt (next card)
   │                                                    └──▶ complete ──RESTART──▶ prompt
   └──KNOW (new word only)──▶ prompt (next card) or complete

meet / prompt / answered ──PAUSE──▶ paused ──RESUME──▶ the same state, as it was
```

- `startSession(cards)` is a review or practice session: every card is tested, in order.
- `startLearnSession(cards, { random })` teaches before it tests (#241). It splits the new words into batches of `LEARN_BATCH_SIZE` (5). Each batch is met first (`meet`, course order), then practiced (`prompt`, shuffled with the `random` it is given, so the reducer stays pure). The next batch starts once every word in the round is settled.
- `NEXT` moves on from a word being met. Meeting saves nothing: a word's first practice is its first review, so its first FSRS rating comes from real recall. `meet` carries `batchSize`, so the app can say "New word 2 of 5".
- `KNOW` works from `meet` too, and the word leaves the practice that follows.
- `sessionCounts(state)` gives `{ settled, total }` for the progress bar. A word being met counts once, in its practice.

- Cards are generic: core needs `progress`, `exercise`, `term` and `answers`; apps add the mnemonic, audio and so on.
- `SUBMIT` evaluates the typed answer against `exerciseAnswers(card)`, and `CHOOSE` the option picked; `REVEAL` skips evaluation. `FLIP` does the same for a flip card. All four cap `elapsedMs`.
- `KNOW` is "I already know it": it settles the card on screen as `known` with no answer and moves on. It is ignored unless `canMarkKnown` allows the card, so a word already in review, or missed earlier in the session, never takes it.
- `RESOLVE` and `KNOW` take the learner's `grading`, `DEFAULT_GRADING` if left out. `RESOLVE` ignores outcomes `attemptChoices(sessionAttempt(state), mode)` doesn't allow. `sessionAttempt` names what turned the card over (typed, choice, flip or time up), so the app's dock offers exactly what the reducer accepts. A `missed` card goes to the back of the queue until it is no longer missed.
- `TIME_UP` is Speed Review's countdown running out (#134). It turns the card over like `REVEAL` (`answer` and `evaluation` are `null`), with `timeUp: true`, so `RESOLVE` takes only `missed` and the card comes back. It works on a flip card too. Its `elapsedMs` is capped like the others.
- `PAUSE` (#134) hides the card from `meet`, `prompt` or `answered`: `{ status: "paused", resume }` keeps that state whole, and `RESUME` returns it unchanged, the same object. Paused, every other event is ignored, so nothing can be answered, and `sessionCounts` counts the paused state's words. The app renders `resume` under a blur while paused.
- `reviews` keeps every review (including each miss) with its `durationMs` and `exercise`, ready for `POST /api/reviews`.
- Derive, don't store: the current card is `queue[0]`, and choices and suggestions are computed from `evaluation` during render.
- Any other `status × event` pair leaves the state unchanged; the tests cover every pair.

### Keyboard — `keyboard/answer-field-reducer`, `keyboard/hangul`

The answer field with its on-screen keys (#147): `answerFieldReducer` holds what is typed, where the caret goes next, the full keyboard's state (`hidden`, `lower`, `upper`) and a held key's variants. Every event that edits carries the input's selection as it happens, so a key replaces a selection and goes in at the caret.

- `CHANGE` follows typing in the field itself. `INSERT` is an on-screen key; with `compose`, Korean jamo join into syllables (`typeJamo`). `BACKSPACE` deletes a selection, or one character (a whole code point), or while composing one jamo (`deleteJamo`).
- `HOLD` opens a repeating desktop key's variants; a repeat of the same key changes nothing. `CHOOSE` replaces the held key typed just before the caret with the variant, or inserts it if the learner has moved. `RELEASE` closes them.
- `SHIFT` lasts one key, as on a phone. `TOGGLE_KEYBOARD` shows or hides the full keyboard.

`typeJamo(before, jamo)` and `deleteJamo(before)` compose Hangul by Unicode syllable arithmetic, as a Korean input method does: a final consonant moves to the next syllable when a vowel follows (ㅇㅣㄹㄱㅓ is 일거), and pairs like ㄺ and ㅘ combine.

### A form sent to a server: `form/form-reducer`

The state machine behind `/signin` and `/signup` (#108), and any later form that is checked and then sent.

```ts
const reducer = createFormReducer<"email" | "password">(validate)
const [form, dispatch] = useReducer(
  reducer,
  { email: "", password: "" },
  startForm
)
```

| Status       | Means                                                               | Leaves on                           |
| ------------ | ------------------------------------------------------------------- | ----------------------------------- |
| `idle`       | Being filled in. `fieldErrors` holds what the last submit got wrong | `SUBMITTED`                         |
| `submitting` | Valid and on its way. The app sends `fields` now                    | `SUBMIT_SUCCEEDED`, `SUBMIT_FAILED` |
| `error`      | The server refused, with its stable `code`                          | `FIELD_CHANGED`, `SUBMITTED`        |
| `success`    | Done. Nothing changes it                                            | Never                               |

- `validate` comes from the app (a Zod schema's verdict, messages by field), so no schema and no copy live in core.
- `SUBMITTED` validates. An invalid form stays `idle` with every field's errors. Typing in a field clears that field's errors.
- `SUBMITTED` while `submitting` returns the same state, so the app can tell a second submit from a first and send nothing.
- The app starts the request from its submit handler by asking the reducer what the submit does. No effect watches `status` (`docs/state-management.md`).

### Course progress and session cards — `study/course-progress`

Two questions, one set of rules: where does a learner stand in a course, and which cards does a session hold?

| Word      | Rule                                                                                       | Constant                             |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------------------ |
| seen      | Reviewed at least once (`state` is not `new`)                                              |                                      |
| due       | Seen, and `due` has passed                                                                 |                                      |
| mastered  | In `review` with stability of 21 days or more                                              | `MASTERED_STABILITY_DAYS`            |
| tricky    | Forgotten 3 times or more, and not mastered                                                | `TRICKY_LAPSES`                      |
| new today | Unseen, up to the learner's new words a day (10 unless set) less the words first met today | `dailyLimit`, `DAILY_NEW_CARD_LIMIT` |

`summarizeCourseProgress(cardCount, progress, now, daily)` returns the dashboard's counts: `dueCount`, `newAvailable`, `masteredCount`, `learningCount`, `unseenCount`, `trickyCount`, `lastReviewedAt`, `nextReviewAt` (when the next word not due yet comes due). Mastered, learning and unseen always add up to the course. `isCourseFinished(summary)` is true once every word is started (#179).

`sessionCards(cards, mode, { now, extra, ...daily })` returns one session's cards in study order:

| `mode`     | Cards                                      | Order                |
| ---------- | ------------------------------------------ | -------------------- |
| `review`   | Seen and due                               | Most overdue first   |
| `learn`    | Unseen, up to the daily limit plus `extra` | Course order         |
| `practice` | Tricky                                     | Most forgotten first |

A test holds the two together: a session always has exactly as many cards as its count says. The three thresholds are product decisions in one place; change the constant and every client follows.

Both take `daily`: the learner's new words a day (`dailyLimit`, 5 to 20 from Learning Settings, #249) and how many words they already met for the first time today in that course (`newStartedToday`). They give only what is left of the daily limit. `extraNewCards(unseen)` is how many words a "learn more" button offers past it: `EXTRA_NEW_CARDS` (5), or the words left in the course when fewer.

### Study history — `study/history`

What the dashboard shows about past study, from the review log. Days are calendar days in the learner's time zone, so every function that needs a day takes `timeZone` as well as `now`.

- `localDate(instant, timeZone)` is the date there, `"YYYY-MM-DD"`. It builds one `Intl.DateTimeFormat` per zone and keeps it (#182): building one per call made 3,000 dates take 262 ms instead of 4 (measured in Bun on 2026-12-02), against Workers Free's 10 ms of CPU. `shiftDate(date, days)` moves along the calendar.
- `daysOfStudy(studyDates, today)` follows [the days of study rule](../../docs/product.md#days-of-study): any study counts, one day off is forgiven and not counted, two in a row end the count, and today is never a miss before it ends.
- `summarizeHistory({ seen, firstSightings, recalls, studyDates, now, timeZone })` gives the last 7 days (different words per day, from `seen`), days of study, retention (from `recalls`: reviews of words already met that were not missed, since `retentionStart(now)`, 30 days; `null` before any) and new words this month (from `firstSightings`). The API sends each card once per quarter hour, never once per review (#182). `historyWindows(now)` says where each of the three inputs must start.
- `newWordsStartedOn(firstSightings, date, timeZone)` counts first sightings on a date, by course, for the daily limit. Its first sightings start at `todayWindowStart(now)`.
- `DAILY_GOAL_WORDS` is 50, one goal for everyone until learners can set their own.

#### Spelling stats — `study/spelling-stats`

`summarizeSpelling(counts)` turns review log rows, counted by language and the slips they had (#147), into each language's spelling: words checked, how many with no slip, and checks with each kind of slip. A check with an accent and a case slip counts in both. Regional courses join their language (`es-419` under `es`), and the most checked language comes first. A forgiving check logs only accent and letter slips, the ones it can see, so case, punctuation and spacing come from strict checks alone.

## Development

```bash
bun run test --filter=@workspace/core
```

ESLint blocks React, React DOM, React Native and `@workspace/ui` imports in `src/`.

## History

Earlier scaffolding shipped a hand-rolled SuperMemo **SM-2** `gradeCard()`. It was premature and removed in #130, then this package was rebuilt around `ts-fsrs` in #132.
