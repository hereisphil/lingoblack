# Rebranding decision

**Related:** [the identity](../designs/identity/README.md) · [Klopo's brief](../designs/identity/klopo.md) · issue #215

**Status:** decided by the owner on 2026-11-28, and live on `lingoblack.com` since 2026-11-29. Until 2026-11-28 the product was called Memli. The name research and the six-stage plan that carried the rename through the app, the code and Cloudflare were removed once it was done; they are at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/rebranding). `lingoblack.com` was bought the same day, and the owner ran the trademark and social checks (see Checks done on 2026-11-28). Nothing found stops the name. Still open: the read-aloud test.

---

## Decision

| Question | Answer |
| --- | --- |
| Product name | **LingoBlack** |
| Mascot | **Klopodo**, "Klopo" for short. A blacksmith |
| Easter egg | "Forĝu feron dum ĝi estas varmega", hidden in the app |
| Mark | A black diamond |
| Replaces | Memli as the name in use, and FluentVine as the planned name |
| Tracked in | #215 |

---

## Why LingoBlack

The brief was a brand for serious language learners: people who have, or want, a daily habit, who accept that learning a language is hard work, and who welcome the strain of real recall. It should turn away tire kickers and still invite the people on the fence. The owner named the audience as fans of 75 Hard, Tim Ferriss, Andy Frisella and *Atomic Habits*.

1. **It says premium and difficult in two words.** "Lingo" names the category at once. "Black" carries the weight.
2. **"Black" has a meaning people already know: the black diamond.** On North American ski trails a green circle marks the easy run, a blue square the intermediate run, and a black diamond the expert run. Duolingo is green. LingoBlack is the black run. Nobody has to be told this twice.
3. **The mark is simple.** A black diamond can be drawn in one shape, works at favicon size, and needs no illustrator.
4. **It leaves room to grow.** Trail ratings are a ready-made difficulty scale for courses and, later, for ranks.
5. **It abbreviates.** "LB" works as a short form in text.
6. **The owner kept coming back to it.** It survived four rounds of alternatives and every objection in [the name research](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/research.md). A name has to be said for years, so that counts.

"Black" also reads as black coffee: nothing added to make it easier. That is a line for copy, not the meaning of the name.

## Why Klopo

*Klopodo* is the Esperanto noun for effort, from *klopodi*, to take steps or to try. It was the owner's second choice for the product name. As a product name it had two faults: the public can't tell what it means, and it sounds playful. Both are what a mascot's name should be.

1. **The name sets the standard and the mascot is the welcome.** Klopo is the reason a learner on the fence stays. He is a master to the learner's apprentice: demanding, and on their side.
2. **His name means the thing the product asks for.** Effort.
3. **It is a nod to language learners.** Esperanto is a language learner's language, and people who know it will notice.
4. **A blacksmith fits the method.** Spaced repetition brings a word back just before it is forgotten, which is striking the iron while it is hot.

## Why the proverb

L. L. Zamenhof, who created Esperanto, published a collection of proverbs in it. Two of them describe this product:

- **"Forĝu feron dum ĝi estas varmega."** Forge the iron while it is hot.
- **"Ripetado estas plej bona lernado."** Repetition is the best learning.

The first is the easter egg. The second is spare, and free to use in copy. Both were confirmed in the *Zamenhofa proverbaro* on Esperanto Wikiquote ([the name research](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/research.md)).

---

## How the names are written and said

| Name | Written | Said | Never |
| --- | --- | --- | --- |
| Product | LingoBlack | LING-go-black | "Lingo Black", "Lingoblack", "LINGOBLACK" in running text, "Lingo-Black" |
| Short form | LB | el-bee | "L.B.", "Lb", and never as a logo (see rule 6) |
| Mascot, full | Klopodo | klo-PO-do | "Klopado", "Clopodo" |
| Mascot, short | Klopo | KLO-po | "Klopp", "Clopo" |
| Domain | `lingoblack.com` | | |

Rules:

1. **One word, always.** Written as two words, a search engine returns products in a colour called "Lingo Black" ([the name research](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/research.md)). One word is the only form that can become ours.
2. **Never translated.** LingoBlack, LB, Klopodo and Klopo stay as they are in every language. `BrandMark` already sets `translate="no"`, and the same goes for Klopo's name.
3. **The proverb is shown in Esperanto.** Its translation comes from the message catalog in each language. Mark the Esperanto text `lang="eo"` so a screen reader pronounces it correctly.
4. **No em dashes in customer-facing copy,** as everywhere else in the product.
5. **"Black" is a difficulty, never a description of people.** Copy uses "the black run", "the black diamond" and "LingoBlack". It does not use "black" as a loose adjective for the product's users or community.
6. **"LB" is shorthand in text, not a logo.** A South African musician who performs as Lingo Black uses a gold "LB" on black. The mark is the diamond.

## Klopo: the rules so far

The full character brief is [`docs/designs/identity/klopo.md`](../designs/identity/klopo.md). The short version:

- **He is a blacksmith.** Not an animal, not an anvil with a face.
- **He is on the learner's side.** He never mocks a wrong answer, a missed day or another app's users.
- **He is honest about the work.** "This will feel hard. That is it working." is his kind of line.
- **He is not in the way.** He appears where there is room: empty states, a finished session, a streak, a 404 page. He does not interrupt a study session.
- **He has no art yet.** Nothing ships with a placeholder character. Until there is art, there is no Klopo on screen.

---

## What was rejected

| Name | Why not |
| --- | --- |
| Mnemno | The first name. Too hard to pronounce |
| Memli | `memli.com` is taken, and the owner had already decided to move on |
| FluentVine | The planned brand until now. Not memorable, hard to build a character from, and a vine grows by itself, which is the opposite of effort |
| LingoForge | Already an iOS language-learning app, at `lingoforge.app`. The domain was also listed at 9,000 USD |
| IronLingo | The cleanest in search and the assistant's pick for most of the research. The owner: "solid, but just doesn't stick out" |
| Klopodo, as the product name | The owner's second choice. Clean in search and it keeps the current colours, but it is opaque to the public and sounds playful. It became the mascot |
| FlintLingo, LingoGuild, ForgeMems | Liked, then set aside. "Guild" stays available for a community or ranks feature |
| Anything with "Smithy" | Confused with "Smitty" when spoken |
| Names from other languages | GrintaLingo, Tanren, Hardita and others. The owner did not take to them, apart from the Esperanto idea |
| "-lang" names | Read as programming languages, and most were taken |

The full list, with availability, is in [the name research](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/research.md).

---

## Risks accepted

1. **The name is ambiguous in search today.** Google answers "lingoblack" with "Did you mean" and calls it ambiguous: gloves, a speaker and boots in a colour called "Lingo Black", a song, and a Facebook page. None is a language product. A real site at `lingoblack.com` should take the one-word search in time. That is a judgment, not a measurement, and #212 measures it.
2. **"Lingo" is a crowded word.** More than a dozen language apps use it, and several unrelated owners hold LINGO by itself as a US trademark in software and entertainment (see Checks done). It costs nothing in search ranking, but it makes the name less distinctive.
3. **The interface needed work.** The owner expected a real pass on colours that still meets accessibility and translation rules. It turned out to be a token change: the hero and the dark theme moved from navy to black with no component edits, and every contrast pairing still passes.
4. **A rename resets brand search.** Every brand search and every title starts again ([seo.md](../seo.md)). It is cheap now, with a small invite-only beta, and gets dearer with every month.
5. **Someone else is called Lingo Black.** A musician in South Africa performs under the name and holds the "official" handles, and an old personal account holds @LingoBlack on X. Neither is a product. A search or an assistant may still answer about the musician, which is one more reason the product is always written as one word.

---

## Open questions

| Question | Who | Blocks |
| --- | --- | --- |
| Is LingoBlack too close to one of the live LINGO marks to register as a trademark? A search can't answer that | A trademark attorney, if and when the owner wants to register the name. It costs money and is not planned | Registering the name. Not using it |
| Can five people read "LingoBlack" and "Klopodo" aloud, cold, and get them right? | Owner | Nothing, but Mnemno failed this test |
| Who draws Klopo? He has a [character brief](../designs/identity/klopo.md) and no art. The owner decided on 2026-12-23 to hire an illustrator once sign-up is open and there is a budget (#225) | Owner, after sign-up opens | Klopo appearing anywhere |

---

## Checks done on 2026-11-28

Run by the owner, by hand, and shared as screenshots.

### Trademarks

USPTO Trademark Search (`tmsearch.uspto.gov`), filtered to classes 009 (software) and 041 (education and entertainment).

| Search | Mode | Result |
| --- | --- | --- |
| `lingoblack` | Wordmark | No results found |
| `KLOPODO` | Wordmark | No results found |
| `lingoblack` | General search | 378 results, lookalikes only: LINKUP, LINGOBLOOM, LANGBOSS, LINGPEI and others. None is the name |
| `KLOPODO` | General search | 429 results, lookalikes only: CLIPPD, CLIPT, KLEPTOCATS and others. None is the name |
| `lingo black` | Wordmark | 6,675 results, because it matches either word. The first page is LINGO by itself: live registrations held by The Noun Project (software), ID-TV Film en Video Productions (computer games, quiz shows) and Lingo Management (telephony), and several dead ones |
| `lingo black` | General search, class 009 | 1,527 results, 703 of them live. The first page: EARLY LINGO, BIOLINGO, LINGO GO TALK, LINGOZING! and LEX LINGO, all dead, and LINGO ON THE GO, live, for language interpreter services |

**What this shows.** Nobody has registered or applied for LINGOBLACK or KLOPODO in these two classes. The plan's stop condition, a live mark with this name for language-learning software, is not met, so the work goes on.

**What it does not show.**

- Whether LingoBlack is close enough to a live LINGO mark to be refused or challenged. That is a legal judgment about likelihood of confusion, and a search can't make it. LINGO being held by several unrelated owners suggests no single one controls the word, but that is a reading, not legal advice.
- Anything past the first page of the two large result sets.
- Marks outside the United States, and names in use without a registration.

### Who else is called Lingo Black

| Where | What was found |
| --- | --- |
| Facebook | "Lingo Black- SA" (@LingoBlackOfficial): a musician's page from South Africa, about 1,000 followers. Its recent posts are about a role-play game server |
| Instagram | @lingoblack_official: the same musician ("Singer, songwriter, keyboard player"), 492 followers. The logo is a gold "LB" on black |
| TikTok | @lingoblack_official1 exists. Not looked at |
| YouTube | A "LINGO BLACK OSRP" channel (@LINGO.BLACKOSRP), a six-year-old song called "LINGO - BLACK", and a small "Black Lingo" channel |
| X | @LingoBlack is taken: a personal account that joined in 2011 and last posted in 2015, 417 followers |
| LinkedIn | No company called lingoblack |
| GitHub | No repositories, and the account name is free |

**What follows.**

1. **Lingo Black is a performer's name, not a product.** It is a different field, in another country, with no US registration found.
2. **The plain handle is gone on X,** so the owner chose `lingoblackapp` for every network.
3. **"LB" stays shorthand** (naming rule 6).

---

## The handle, network by network

Four networks carry `lingoblackapp`: three since 2026-12-22, and X since 2026-12-23 (#224). Instagram and Facebook are not planned (decided 2026-12-23).

| Network | Handle | Status | Address |
| --- | --- | --- | --- |
| LinkedIn | `lingoblackapp`, a Page named LingoBlack | Claimed on 2026-12-22 | [linkedin.com/company/lingoblackapp](https://www.linkedin.com/company/lingoblackapp) |
| YouTube | `@lingoblackapp`, a channel named LingoBlack | Claimed on 2026-12-22 | [youtube.com/@lingoblackapp](https://www.youtube.com/@lingoblackapp) |
| GitHub | `lingoblackapp`, an organization named LingoBlack | Claimed on 2026-12-22. The owner owns it, and it has no repositories. The code stays at `hereisphil/lingoblack` | [github.com/lingoblackapp](https://github.com/lingoblackapp) |
| X | `@lingoblackapp`, a professional account named LingoBlack, in the Education category | Claimed on 2026-12-23 | [x.com/lingoblackapp](https://x.com/lingoblackapp) |
| Instagram | `lingoblackapp` | Not planned any time soon (the owner, 2026-12-23). Not checked | |
| Facebook | `lingoblackapp` | Not planned any time soon (the owner, 2026-12-23). Not checked | |

No network refused the handle, so no fallback has been needed. If one does, the fallback and the reason go in this table. A free address is not a claim: a network can still refuse a name at sign-up.

**What each profile says.** The display name is LingoBlack, the link is `https://lingoblack.com/`, and the description is the short one from [aeo.md](../aeo.md), "One description, everywhere", word for word. On LinkedIn it is both the tagline and the overview.

**The picture.** A profile picture is the app icon, the backlit diamond on a black ground (`apps/web/public/apple-touch-icon.png`, drawn in [`app-icon.svg`](../designs/identity/app-icon.svg)). It holds up in a round frame and in a square one. The link-preview image (`og/default.png`) is too wide for a profile picture: a square frame shrinks it and adds bars above and below. X and YouTube show the app icon. On 2026-12-22 LinkedIn shows the link-preview image, and GitHub shows its generated default picture. The last two are the owner's to change.

---

## Answered on 2026-11-28

| Question | Answer |
| --- | --- |
| The domain | `lingoblack.com`, bought through Cloudflare Registrar in the account that runs the Workers. 11.17 USD a year, renews 2027-11-28. `klopodo.com` and `lingoblack.app` were not bought |
| Does the app go black? | Yes, where it was navy. The hero is black in both themes and the dark theme runs on a near-black ramp. The light theme's page stays light, amber stays the one main action, and blue stays for links and progress. Done 2026-11-28 |
| Who draws the mark? | It is drawn in SVG, in the repository. The brief: luxury, premium, and it should feel difficult. Done 2026-11-28: [`docs/designs/identity/`](../designs/identity/README.md) |
| Where is the proverb? | On the 404 page, with a link to its source |
| Who are the starter mnemonics credited to? | Klopo, and the author's id becomes `usr_klopo` |
| Where does "Memli" remain when this is done? | Only in git history and a few dated documents that record how the product evolved. Not in the app, the code, the data or Cloudflare. The owner: the domain is bought, the name is settled, and there are no plans to pivot |
| The handle | `lingoblackapp`, on every network. `LingoBlack` is taken on X, and the musician uses `lingoblack_official`. Each network is confirmed when it is claimed (see The handle, network by network) |
| "LB" | Shorthand in text only, never a logo (naming rule 6) |

The rest of the owner's answers were engineering decisions, recorded in [the rename plan](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/rebranding/plan.md).

---

## How the move was done

Cloudflare can't rename a Worker or a D1 database: deploying under a new name makes a new Worker, and secrets stay with the old one. So the rename made new Workers (`lingoblack`, `lingoblack-staging`, `lingoblack-api-production`, `lingoblack-api-staging`) and new databases (`lingoblack-production`, `lingoblack-staging`), and copied the data across. Staging went first, on 2026-11-28, and production followed on 2026-11-29, with writes stopped for about four minutes.

For each environment:

1. **Stop writes** on the old address with a "moving" page.
2. **Export** the old database with `wrangler d1 export`, to a folder outside the repository, because the file holds accounts.
3. **Reorder** the export with `bun run db:order-export`, then **import** it into the new, empty database with `wrangler d1 execute --file`. A raw export won't load. It writes each table's rows right after that table, so `cards` rows arrive before `courses` exists, and D1 doesn't keep the export's `defer_foreign_keys` across the file. `db:order-export` puts every table first, then the rows parents first, read from the export's own `REFERENCES`, and keeps the indexes and triggers as written. The import is one transaction: if it fails, the database is empty again.
4. **Compare** both databases: the row count of every table, a checksum of each learner table, `PRAGMA foreign_key_check`, and the indexes and triggers. `d1_migrations` must come across, or CI runs every migration from `0000` on top of the data.
5. **Then merge,** so CI applies new migrations and deploys the new Workers. The data goes in first, into a database CI has never touched.
6. **Redirect** the old address to the same path on the new one, and delete the export files.

Accounts kept their passwords: Better Auth stores `salt:scrypt(password, salt)`, with no part for `BETTER_AUTH_SECRET`. The old Workers and databases were deleted on 2026-12-10 (#223), and nothing on Cloudflare says Memli. The commands to export, reorder and load a database are in [the maintenance plan](../maintenance-plan.md#64-restore-the-database), section 6.4.

## History of the name

| When | Name | What happened |
| --- | --- | --- |
| 2026, proposal | Mnemno | The first proposal's name. Dropped: hard to pronounce |
| 2026, build | Memli | The name in the code, the beta and the Cloudflare Workers |
| 2026-10 | FluentVine | Recorded in the roadmap as the planned public brand. Never used |
| 2026-11-28 | LingoBlack | Decided, with Klopo as mascot (#215) |
