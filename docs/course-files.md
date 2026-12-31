# Course files

A course reaches a real database as one JSON file (#174). The import script (`bun run db:import-course`, in [`apps/api/README.md`](../apps/api/README.md#importing-a-course)) reads the file, checks it, and adds or updates the course, its words and their starter mnemonics. The prototype seed (`apps/api/seed/prototype.sql`) is for local development and staging only; course files are how real courses reach staging and production.

The schema is `courseFileSchema` in [`@workspace/schemas/content/course-file`](../packages/schemas/src/content/course-file.ts). A full, valid example is [`course-file.example.json`](./course-file.example.json), and a test parses it, so this page and the schema can't drift apart. The launch courses are in [`apps/api/courses/`](../apps/api/courses).

## The shape

```json
{
  "format": "lingoblack-course/1",
  "course": { "courseId": "spanish-kitchen", "title": "…", "…": "…" },
  "cards": [{ "cardId": "es-kitchen-cocinar", "term": "cocinar", "…": "…" }]
}
```

### `format`

Always `"lingoblack-course/1"`. A later version of the format gets a new value, so an old file is never read as a new one. Until 2026-11-28 the tag was `"memli-course/1"`, and the importer no longer reads it (#215).

### `course`

| Field | Holds |
| --- | --- |
| `courseId` | The course's id, 1 to 64 characters: lowercase `a-z`, digits, `.`, `-` and `_` only. Lowercase words joined by hyphens: `spanish-kitchen` |
| `title` | The name learners see. Up to 100 characters |
| `learningLanguage` | What the course teaches: the language of each word. A language tag such as `es`, `pt-BR` or `ja` |
| `answerLanguage` | What the meanings and translations are written in. A language tag |
| `description` | A sentence or two for the catalog, in `answerLanguage`. Up to 280 characters |
| `published` | `true` lists it in the catalog. `false` imports it as a hidden draft |
| `source` | Who wrote the words, or the dataset they came from: `Written for LingoBlack`, `Tatoeba Project, tatoeba.org` |
| `license` | The license, as learners see it: `CC BY 4.0`, `CC BY-SA 4.0`, `All rights reserved` |
| `attribution` | The credit line the license asks for. Leave it out when the license asks none |
| `follows` | Optional: the `courseId` this course comes after, in the same `learningLanguage`: `spanish-starter`. Once a learner finishes that course, the dashboard suggests this one (#179). It may name a course imported later, but never the course itself |

`description`, `source` and `license` are always required, even for a draft, so every course says what it teaches and where its words came from before anyone can publish it.

### `cards`

One entry per word, **in the order learners meet them**: the first card is position 1. Reordering the file reorders the course.

| Field | Holds |
| --- | --- |
| `cardId` | The word's id. **Unique across every course**, not just this file, so start it with the course: `es-kitchen-cocinar`. The same characters as `courseId` |
| `term` | The word or phrase, in `learningLanguage`. A noun carries its article where the language has them: `el libro`, `l'eau`. See below. Up to 100 characters |
| `partOfSpeech` | `noun`, `verb`, `adjective`, `adverb` or `phrase` |
| `gender` | `masculine`, `feminine` or `neuter`, only for words that have one |
| `answers` | Every accepted meaning, in `answerLanguage`. The first is the one shown on reveal. Up to 10, each up to 100 characters |
| `phonetic` | IPA, or a romanization for non-Latin scripts, of the whole `term`, its article included: `/lo/` for *l'eau*. Up to 100 characters |
| `example` | `{ "text": "…", "translation": "…" }`: a sentence using the word, and what it means. Each up to 300 characters |
| `meaningImage` | Optional: `{ "src": "/meaning-pictures/house.svg", "alt": "A house" }`. A picture of what the word means, for the picture card (#248). See below |
| `mnemonics` | Up to 3 starter mnemonics. Optional |

At least one card, and at most 5,000.

### Starter mnemonics

The same shape a learner's mnemonic has, without what belongs to learners:

| Field | Holds |
| --- | --- |
| `mnemonicId` | Unique across every course. Start it with `mn-` and the card: `mn-es-kitchen-cocinar-1`. The same characters as `courseId` |
| `contentLocale` | What the story is written in. A language tag, usually `answerLanguage` |
| `story` | Parts, never markup: `plain` text, the `term` being learned, and the `keyword` that sounds like it |
| `image` | Optional: `{ "src": "/mnemonics/…", "alt": "…" }`. A picture of the story, and a description of it. See below |

No `author` and no `upvotes`: votes come from learners. The import credits every starter mnemonic to **Klopo**, the mascot, so the study screen shows "By Klopo" like any other author.

### Mnemonic pictures

A story can have a picture that shows it: the friend who sings "oh-la" across the street for `hola`. The first five words of each starter course have one (#389), and the plan is one on every word. A story without one shows "Picture coming soon" in the same frame.

| Field | Rule |
| --- | --- |
| `src` | A file in [`apps/web/public/mnemonics/`](../apps/web/public/mnemonics), named for the word in lowercase, with hyphens for spaces and no accents: `/mnemonics/s-il-vous-plait.svg`. The path must start `/mnemonics/` |
| `alt` | What the picture shows, in the story's language (`contentLocale`), 250 characters at most |

Draw it 4:3 with its own background, since the frame is 4:3 in light and dark. Show the story, pun included, and never reuse the word's meaning picture: the two do different jobs. These pictures are not open for reuse ([NOTICE.md](../NOTICE.md)).

### Meaning pictures

A word with a clear picture of its meaning gets a picture card: the learner sees the picture, thinks of the word, and flips. A word without one is never asked that way, so leave it out for words like "week" or "name" that no picture shows clearly.

| Field | Holds |
| --- | --- |
| `src` | A file in [`apps/web/public/meaning-pictures/`](../apps/web/public/meaning-pictures), named for what it shows in English: `/meaning-pictures/house.svg`. The path must start `/meaning-pictures/`, the folder LingoBlack serves, since the site loads pictures from no other place |
| `alt` | Names the thing in `answerLanguage`, never the word being learned: `A house`. A screen reader user hears it and says the word in the learning language. Up to 250 characters |

Never use the mnemonic's picture. A mnemonic picture often shows the pun, which gives the answer away or muddles it (#137). One picture serves every course whose word means the same thing: `casa` and `maison` both use `house.svg`. The folder's README says where each picture comes from and under which license; add a line there for each new file.

## Rules the schema enforces

- **Unknown keys are refused.** A misspelled `attributon` fails the check instead of quietly disappearing.
- **No blank text.** Spaces alone don't count as a description, source or license. The database refuses blank ones for published courses too.
- **No repeated ids.** Two cards can't share a `cardId`, and two mnemonics can't share a `mnemonicId`, even on different cards. The error names each one.
- **The same limits as the API.** Language tags, ids, parts of speech, story length and picture paths follow the schemas the API already sends, so an imported course is always one the app can show.

## Infinitives are answered with "to"

A verb is taught in its infinitive, and its meaning is an infinitive too: *comer* is `"to eat"`, *boire* is `"to drink"`. Write every verb's `answers` with "to", and never list the bare verb beside it:

```json
{ "term": "hablar", "partOfSpeech": "verb", "answers": ["to speak", "to talk"] }
```

*Manger* isn't "eat", it's "to eat", and asking for the whole of it builds the habit of thinking of the infinitive as one thing (#312). The course file doesn't need the bare form, because the Evaluator already knows it: in English, an answer that opens with "to" is read as an infinitive, and the same answer typed without it is **near**, not wrong. The learner sees "Infinitive: to eat" and says whether they knew it, as after a typo. Listing `"eat"` would make it exact and undo the rule.

A meaning that isn't an infinitive stays as it is: *poder* keeps `"can"` beside `"to be able to"`.

The rule comes from the answer language, not the course: `infinitiveMarker` in the [answer policy](../packages/core/README.md#answer-policy--answerpolicy) is "to" for English and nothing for a language whose infinitive is one word. A course answered in Spanish writes `"comer"`, with nothing to leave out.

Rejected: marking the bare forms as near-only in the file, which would add a field to the format and ask every author to type each verb twice; and counting the bare verb as a miss, which punishes a learner who knew the word.

## Nouns carry their article

In a language whose nouns have gender, write each noun's `term` with its definite article, and keep `gender` beside it:

```json
{ "term": "le fromage", "partOfSpeech": "noun", "gender": "masculine", "answers": ["cheese"], "phonetic": "/lə fʁɔ.maʒ/" }
```

The gender is the part learners forget, and the article is how native speakers carry it (#311). The card shows the article, the voice says it, and the learner types it.

- **Write the article a speaker says**, never one worked out from `gender`. *El agua* is feminine and takes *el*. French elides before a vowel sound: *l'eau*, *l'ami*, *l'hôtel*, but *le héros*. A noun used in the plural takes the plural: *les toilettes*.
- **`gender` still matters.** The card's label shows it, and *l'eau* and *el agua* don't say it.
- **The meanings stay bare**: `"cheese"`, not `"the cheese"`. The Evaluator takes "the cheese" as the same answer.
- **Check that every meaning still fits.** *Mañana* is "tomorrow" or "morning". *La mañana* is only "morning".
- **`phonetic` covers the article**, with what it changes: `/lo/` for *l'eau*, `/el ˈɣa.to/` for *el gato*.
- **A story's `term` part is the whole term**, article included, so the highlighted word is the one on the card.
- **Verbs, adjectives, adverbs and phrases have no article.**

A missing or wrong article is near, like a typo, and a miss for a learner who turned on strict spelling. The Evaluator knows the articles of French and Spanish: `articles` in the [answer policy](../packages/core/README.md#answer-policy--answerpolicy). Before a course in another such language, add that language's articles there. Without them, *Haus* for *das Haus* is wrong, not near.

Rejected: building the article from `gender` when the card shows, which needs rules for elision, *h* and plurals, and still gets *el agua* wrong.

## Choosing a beginner's words

A first course teaches **things and actions a learner can use at once**: people, food, home, places, time, and the verbs that go with them, plus a few phrases (hello, thank you, please) and a handful of describing words.

Don't build it from a word-frequency list. The most common words in any language are articles, prepositions, conjunctions and adverbs ("the", "of", "and", "very"). They are common because they glue sentences together, and a learner who knows no nouns or verbs has nothing to glue. The launch courses test for this: at least 75% of their words are nouns or verbs.

Order matters too. A course is learned in file order, so the first words should be ones a learner can say on day one, and they should come with starter mnemonics.

## Where course content can come from

- **Written for LingoBlack.** Ours to license as we choose.
- **Openly licensed sources** whose license allows it, with `source`, `license` and `attribution` filled in as that license asks: for example CC BY or CC BY-SA datasets.
- **Not shared Anki decks.** AnkiWeb's terms allow personal study only, so republishing a deck as a course is redistribution. See "Out of scope" in #174.
