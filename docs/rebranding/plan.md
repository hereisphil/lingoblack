# Rebranding plan

**Related:** [README.md](./README.md) · [decision.md](./decision.md) · [research.md](./research.md) · [architecture.md](../architecture.md) · [security.md](../security.md) · [seo.md](../seo.md) · [aeo.md](../aeo.md) · [marketing.md](../marketing.md) · [i18n.md](../i18n.md) · issue #215 · issue #175

**Status:** planned 2026-11-28. The owner answered the open questions and bought the domain the same day. Stages 1 to 5 are done, apart from Klopo's art: LingoBlack has been live on https://lingoblack.com since 2026-11-29, and the old Workers and databases were deleted on 2026-12-10 (#223). Stage 6 is under way. The tasks are in #215.

How Memli becomes LingoBlack everywhere: what carries the old name today, what the owner still has to decide, the six stages, the cutover, and how to go back if it fails. Paths are relative to the app folder. It was `dev/memli/` when this was written, became `dev/lingoblack/` in Stage 4, and moved to the repository root in #336, which also moved the course documents to `docs/capstone/` and the changelog to `CHANGELOG.md`. The stages below are a record and keep the paths of their day.

---

## Decision

| Question | Answer |
| --- | --- |
| How is it sequenced? | Six stages: checks, docs, identity, the name in the app, internal names, Cloudflare. Each stage can ship by itself |
| What ships first for learners? | The visible name (Stage 3). Internal names and Cloudflare follow |
| How many times does the address change? | Once. The Worker rename and the move to `lingoblack.com` are one cutover |
| Do learners lose anything? | No account data. They sign in again once, because the address changes |
| Are the databases renamed? | Yes, the owner's decision. D1 has no rename, so the data is copied to new databases during the cutover (Stage 5) |
| Are old course documents rewritten? | No. `docs/research/`, `docs/designs/`, the postmortem and the changelog keep the name they were written under |
| Is the GitHub repository renamed? | No. It is the Full Sail course repository |
| Where does "Memli" remain at the end? | Only in git history and the dated course documents. Not in the app, the code, the data or Cloudflare (the owner, 2026-11-28) |
| What can go wrong? | A lost secret at cutover (signs everyone out for good), and a nightly job running twice. See Risks |
| Cost | The domain: 11.17 USD a year at Cloudflare Registrar, bought 2026-11-28. Everything else is 0 USD |

---

## Principles

1. **Check before spending.** Trademark, handles and the Facebook page come before the domain.
2. **One coordinated pass per layer.** The roadmap's Phase 0 rule stands: no brand renames scattered through unrelated pull requests.
3. **Visible first.** A learner sees a title and a logo, never a package name. The name they see changes first.
4. **Change the address once.** Every address change signs learners out and breaks bookmarks, so the Worker rename waits for the domain.
5. **Move data by copying.** The old databases stay untouched until the new ones are verified, and for 30 days after.
6. **Leave the record alone.** A research note from September describes Memli because that was its name.
7. **Rename is not redesign.** The name can ship on today's colours. The black diamond and the palette are their own stage.

---

## What carries the name today

Counted on 2026-11-28 with `git grep -i memli`: **998 matches in 164 files**. "FluentVine" appears 24 times in 13 files, and "Mnemno" 29 times in 7.

### By area

| Area | Files | Matches | Stage |
| --- | --- | --- | --- |
| `apps/web` | 34 | 98 | 3 (visible), 4 (tests, storage keys) |
| `apps/api` | 28 | 124 | 4, 5 |
| `packages/schemas` | 11 | 27 | 4 |
| `packages/eslint-config` | 7 | 22 | 4 |
| `packages/core`, `ui`, `typescript-config` | 8 | 10 | 4 |
| Root config: `package.json`, `wrangler.jsonc`, `worker-configuration.d.ts`, `src/index.ts` | 4 | 9 | 4, 5 |
| `.cursor/rules` and `.cursor/skills` | 11 | 20 | 4 |
| `docs` (these plans) | 16 | 219 | 1 (the decision), 3 (the name) |
| `.github/workflows` | 4 | 27 | 4 (paths), 5 (Worker names) |
| `lefthook.yml`, `.gitignore`, root and `dev/` READMEs, both `CLAUDE.md` | 6 | 34 | 4 |
| `docs/` at the repository root (course documents) | 34 | 397 | Not rewritten. See below |

### Things that are more than text

| What | Today | Why it needs care |
| --- | --- | --- |
| The app folder | `dev/lingoblack/` | Four workflows, `lefthook.yml`, `.gitignore` and both `CLAUDE.md` files hard-code the path |
| Gate Workers | `memli` (production), `memli-staging` | The name is the address: `memli.thereisphil.workers.dev` |
| API Workers | `memli-api-production`, `memli-api-staging` | Reached only through a service binding that names them. Each has a nightly cron |
| D1 databases | `memli-production`, `memli-staging`, and `memli` locally | They hold every learner's account and progress. Renaming means new databases with new ids |
| Secrets | `BETTER_AUTH_SECRET` on each API Worker. `BASIC_AUTH_USER` and `BASIC_AUTH_PASS` on the staging gate | Secrets belong to a Worker. A new Worker starts with none |
| `BETTER_AUTH_URL` | The `workers.dev` address, per environment | Sign-in breaks if it does not match the address the browser is on |
| Staging gate realm | `"Memli Staging"` in `src/index.ts` | Shown in the browser's password prompt |
| Starter mnemonic author | A `users` row: id `usr_memli`, name "Memli", `authors@memli.invalid` | The name is shown as the credit on every starter mnemonic. The id is stored on each one |
| Course file format | `"format": "memli-course/1"` in `packages/schemas` and both starter courses | The importer rejects a file whose tag it does not know |
| ESLint plugin | `eslint-plugin-memli`, six rules named `memli/...` | Every `eslint-disable` comment and config that names a rule |
| Browser storage keys | `memli.invite`, `memli:pseudo` | Stored per address, so they are lost at the cutover whatever they are called |
| Test fixtures | `@memli.test` and `@seed.memli.test` addresses, about 45 uses | Mechanical |
| Cursor rule file | `.cursor/rules/memli-stack.mdc`, imported by `CLAUDE.md` | The import must change with the file name |
| Favicon | `/vite.svg`, the build tool's default | There has never been a real one |
| Brand mark | `BrandMark`: a book icon and the word "Memli" | The one component that draws the logo |
| A leftover worktree | `.claude/worktrees/happy-neumann-ba2a66` | It holds a copy of the old folder. Remove it before the folder moves |

### What does not change

- **The GitHub repository,** `hereisphil/2606-WDV349-CantuPhillip`. It was renamed `lingoblack` later, in #336.
- **The `@workspace/*` packages** and the `web` and `api` app names. None carries the brand.
- **Doc file names.** `seo.md` stays `seo.md`, so links and issues don't rot.
- **Course documents at the repository root:** `docs/research/` (R1 to R14), `docs/designs/`, `Postmortem.md`, `BetaReleaseAudit.md`, `StagingVerification.md`, `TechStack.md`, `ProjectProposal.md` and `changelog.md`. They are a dated record. `docs/README.md` gets one line saying the product was called Memli when they were written.
- **Closed issues and merged pull requests.**

---

## Decisions on the open questions

Answered by the owner on 2026-11-28.

| # | Question | Decision | What it means |
| --- | --- | --- | --- |
| 1 | Rename the D1 databases? | **Yes.** `lingoblack-production` and `lingoblack-staging` | The recommendation was to keep the old names. The owner chose a clean rename. No rename command was found, so the data is exported and imported into new databases during the cutover, with the old ones kept for 30 days (Stage 5) |
| 2 | Who are the starter mnemonics credited to? | **Klopo**, and the id changes too | The author row becomes id `usr_klopo`, name "Klopo", email `authors@lingoblack.invalid`. The recommendation was to leave the id, since nobody sees it. The owner chose to rename it: nothing in the data keeps the old name |
| 3 | Keep reading the old course format tag? | **No. Rename outright** to `lingoblack-course/1` | The only course files are the two in this repository |
| 4 | Does the app go black? | **Yes, where it was navy,** as a Stage 2 design task | Done 2026-11-28. The hero is black in both themes and the dark theme uses a near-black ramp. Only tokens changed, so Stage 3 was never blocked |
| 5 | Draw the identity or hire? | **Draw the diamond as SVG now. Klopo comes later** | The owner's brief for the mark: far more luxury and premium than a stock icon, and it should feel difficult. It also becomes the first real favicon |
| 6 | Where is the proverb hidden? | **The 404 page,** with a link to where the proverb comes from | The not-found screen in `apps/web/src/routes/__root.tsx` |
| 7 | Which domains? | **`lingoblack.com`, bought 2026-11-28** through Cloudflare Registrar, in the same account as the Workers | 11.17 USD a year, renews 2027-11-28, auto-renew on. No other domain was bought |

Still open, and the owner's: the read-aloud test. The trademark search, the Facebook page and the handles were checked the same day, and the handle is `lingoblackapp` ([decision.md](./decision.md)).

---

## The stages

### Stage 0: checks before spending (owner)

Nothing here needs code, and nothing after it should start until the first item is clean.

1. **Trademark.** Search the USPTO trademark database for LINGOBLACK, LINGO BLACK and KLOPODO in classes 9 (software) and 41 (education). Done 2026-11-28: no exact match. A live mark with this name for language-learning software would have stopped this plan.
2. **The Facebook page.** Open "Lingo Black- SA" (@LingoBlackOfficial) and record what it is. Done 2026-11-28: a South African musician.
3. **Handles.** Check X, LinkedIn, Instagram, YouTube and GitHub. Done 2026-11-28: `LingoBlack` is taken on X, so the handle is `lingoblackapp` everywhere. Each network is confirmed when it is claimed in Stage 6.
4. **Say it aloud.** Ask five people to read "LingoBlack" and "Klopodo" cold. Mnemno failed this test.
5. **Buy `lingoblack.com`** and add it to Cloudflare. Done 2026-11-28. This was also the first task of #175.
6. **Answer the open questions** and record the answers in this file. Done 2026-11-28, see above.

Exit: the trademark result is written down, the domain is owned, and the seven questions have answers. All three are done. What is left of Stage 0 is the read-aloud test, which does not block the build.

### Stage 1: docs

1. Write this folder.
2. Record the decision in the roadmap, the docs index, both READMEs, the two Cursor rules that mention the brand, and the SEO, AEO, marketing, architecture, mobile and product plans.

The docs keep saying "Memli" where they describe what is built, because that is still its name in the code. They change with the code in Stage 3 and Stage 4.

Exit: no doc calls FluentVine the planned brand, and each one that touches the brand links here.

### Stage 2: identity

1. **The mark.** A black diamond and the word "LingoBlack", as SVG. It must read at 16 pixels, in one colour, on light and on dark. The owner's brief: far more luxury and premium than a stock icon, and it should feel difficult.
2. **`BrandMark`.** Replace the book icon and the word. Keep `translate="no"`.
3. **Icons and images.** A favicon to replace `/vite.svg`, an app icon, a social share image, and the `theme-color` values in `index.html`.
4. **The palette (decision 4).** The tokens stay for the rename. If the hero and dark background later move toward black, both themes are checked: 4.5:1 for body text, 3:1 for large text and for the edges of controls, and a visible focus ring. The amber main button on a navy hero was chosen in #151 after testing with four respondents, so a change to it needs a reason.
5. **Klopo's brief.** Who he is, how he talks, where he appears and where he never does, with example lines in `en` and `es-419`. The rules in [decision.md](./decision.md) are the start.
6. **Klopo's art.** At least one pose that works small.
7. **Write it down.** Update `.cursor/rules/ui-design.mdc` and add the identity to `docs/designs/`.

Exit: the mark, the icons and the palette decision exist. Klopo's art can follow later, because nothing ships with a placeholder character. Reached 2026-11-28. The result is documented in [`docs/designs/identity/`](../designs/identity/README.md).

Stage 2 and Stage 3 can run side by side, because the rename ships on today's colours (decision 4).

### Stage 3: the name in the app

1. **One constant.** Add the brand name, the short name and the mascot's name next to each other in `apps/web/src/lib/`. [seo.md](../seo.md) and [aeo.md](../aeo.md) already plan a brand constant in `seo.ts`, so this is the same one.
2. **Replace the literals** in `apps/web`: the marketing pages, the catalog, the dashboard greeting, the auth screens and their messages, the footer and the preview switchers. `index.html` gets the new title.
3. **Legal pages.** Privacy Policy, Terms and Code of Conduct name the service. Each gets the new name and a new effective date. The rename is announced in the message to beta learners (Stage 5), not in the pages.
4. **The staging gate's realm** in `src/index.ts`.
5. **Translations.** Every changed message changes in `es-419` too. The name and "Klopo" are not translated. Lines that rely on an English pun ("served black") get a real translation, not a literal one.
6. **The easter egg.** On the 404 page: the proverb in Esperanto, marked `lang="eo"`, with its translation from the message catalog and a link to its source, the *Proverbaro Esperanta*.
7. **READMEs and docs.** Now the docs can say LingoBlack where they describe the product.
8. **Tests and a look.** Update the unit and Playwright tests that assert on the name, then verify in the browser at phone and desktop widths, in both themes.

**Course text already in a database.** The two starter courses' `source` and `attribution` now say LingoBlack in their files. Rows already imported keep the old words until the import runs again, and deploys don't import. The import updates both fields on a course that exists, so Stage 5 re-runs it on staging and production.

Exit: a learner sees "LingoBlack" on every screen, in the tab title and in the legal pages, and "Memli" nowhere.

### Stage 4: internal names

One pull request, opened when no other feature branch is in flight, because it moves every file.

1. **Remove the stale worktree** under `.claude/worktrees/`.
2. **Move the folder:** `git mv dev/memli dev/lingoblack`. Untracked local files move with it: `.cf/` (the invite lists), `.wrangler/`, `.staging-test-learners.local` and `node_modules`.
3. **Fix the paths:** `verify.yml`, `staging.yml`, `production.yml`, `dependency-update.yml`, `lefthook.yml`, `.gitignore`, the root `CLAUDE.md`, `dev/README.md`, the root `README.md`, and the links from `docs/` into the app folder.
4. **Rename** the root package, `eslint-plugin-memli` and its six rules (with every `eslint-disable` that names one), and `.cursor/rules/memli-stack.mdc` with its import in `CLAUDE.md`.
5. **Rename the mechanical strings:** test fixture domains, the two storage keys, the Vite plugin name `memli:dev-only-guard`, and the import script's temp folder prefix.
6. **The course format tag** (decision 3): `packages/schemas`, both starter courses, `docs/course-files.md` and `docs/course-file.example.json`.
7. **The starter mnemonic author** (decision 2): a migration that moves the author to id `usr_klopo`, name "Klopo" and email `authors@lingoblack.invalid`, and points every starter mnemonic at the new id. Check how the foreign key is declared first: without `ON UPDATE CASCADE`, the migration adds the new row, repoints the mnemonics, then deletes the old row. The constant in `apps/api/src/import/course-import.ts` changes to match.
8. **Verify:** `bun install`, `bun run cf-typegen`, typecheck, lint, knip, the unit tests and the Playwright tests. Then `git grep -i memli` and account for every remaining match.

Exit: the only matches left for "memli" are the Cloudflare names, which go in Stage 5, and the course documents.

Reached 2026-11-28, in seven commits on the #215 branch. What `git grep -i memli` still finds, and why:

| Where | Why it stays |
| --- | --- |
| Both `wrangler.jsonc` files, both `worker-configuration.d.ts` files, the `db:*` scripts in `apps/api/package.json`, `apps/api/src/scripts/d1.ts`, the staging origin in `auth-guards.test.ts`, the workflow step names | The Worker and database names. Stage 5 |
| The addresses and Worker names in the READMEs, `security.md`, `seo.md`, `aeo.md`, `marketing.md` and the API README | True until Stage 5 moves them |
| `0011_klopo_author.sql` and `migrations-d1.test.ts` | The migration renames the old values, so it names them |
| The test that refuses `memli-course/1` | It proves the old tag is gone |
| Sentences about the rename itself: this folder, the docs index, the roadmap, `course-files.md` | History |
| `docs/` at the repository root | The dated course record (see "What does not change") |

Stage 5's config then renamed the first two rows. What it added instead was on purpose: `src/old-address/`, which had to deploy as the old `memli` Workers, and the cutover steps below, which name the old databases they copy from. `src/old-address/` was removed with the old Workers on 2026-12-10 (#223); the steps stay as the record.

A scheduled dependency update pull request touches paths under the app folder. Merge or close it before this stage, and expect the next one to be clean.

### Stage 5: Cloudflare, with the domain (#175)

Staging goes first and proves every step, the database move included.

**Done 2026-11-29: steps 1 to 17.** Step 18 is the owner's. **Step 19 done 2026-12-10** (#223), earlier than the 30 days: the app was never promoted, and the only learners besides the owner were instructors and classmates testing it for course assignments, so nobody needed the old addresses and no rollback was needed. Checked again on 2026-12-20: Cloudflare has none of the six old Workers, and D1 holds only `lingoblack-production`, `lingoblack-staging` and the unrelated project's database.

| What | Result |
| --- | --- |
| Staging | Data copied and compared (identical rows and checksums). The promotion deployed `lingoblack-staging` and `0011` ran. The starter courses were re-imported. Sign-up, a study session and Klopo's credit checked in a browser. The old address redirects |
| Production | The "moving" page was up from 02:40:13 to 02:44:37 UTC, and `lingoblack.com` was serving from 02:42. The data was copied and compared the same way, the release deploy took under a minute, and a new account signed up with the new Terms, studied and saved a review |
| Passwords | Copied accounts keep theirs. Better Auth stores `salt:scrypt(password, salt)`, with no part for `BETTER_AUTH_SECRET` |
| Data | Klopo holds the 20 starter mnemonics on both, and no row on either says Memli. Neither database has `@memli.test` accounts: those were only ever local |

Three things the plan didn't foresee:

- **`main` was ahead of `stage`.** The last two releases were merged outside a pull request, and `main` requires branches to be up to date, so the release couldn't merge. #221 merged `main` into `stage` without changing a file, as #203 had before.
- **A custom domain doesn't force HTTPS, and `www` doesn't exist by itself.** The closing review found `http://lingoblack.com` serving the app unencrypted, and no `www`. The owner turned on Always Use HTTPS and added the `www` record and redirect rule the same day ([security.md](../security.md), "Origin and exposure").
- **A machine that looked up `lingoblack.com` before it existed keeps the empty answer for a while.** Cloudflare and public resolvers had the address at once. On macOS, `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder` clears it.

**One rule for the cutover.** CI applies migrations to the new database on every deploy. So each environment's data is copied in *before* its merge: into an empty database, never into one CI has already set up.

**Config, in the #215 pull request (done)**

1. **Workers.** The gate is `lingoblack` and `lingoblack-staging`, bound to `lingoblack-api-production` and `lingoblack-api-staging`. Production answers only on `lingoblack.com`, a custom domain in `wrangler.jsonc`, with no `workers.dev` address, so sign-in has one origin. Staging stays at `lingoblack-staging.thereisphil.workers.dev`.
2. **Databases.** `lingoblack-staging` (`9116d13f-…`) and `lingoblack-production` (`14ca7463-…`) were made with `wrangler d1 create --location enam`, the old databases' region, and are in `apps/api/wrangler.jsonc` with the new `BETTER_AUTH_URL` values. The local database is `lingoblack`, on the same local state, so nothing local is lost.
3. **Everything that names them:** the workflow steps, the `db:*` scripts, `src/scripts/d1.ts`, the Worker types, a test, the READMEs and the docs. `src/old-address/` (deleted once the old addresses were gone) was a small Worker that stands in for the old addresses: a "moving" page that also stops writes, then a permanent redirect that keeps the path. Each `wrangler deploy --dry-run` passes.

**Before the first deploy (owner)**

- **The CI token.** `CLOUDFLARE_API_TOKEN` needs **Zone, Workers Routes, Edit** on `lingoblack.com`, on top of Workers Scripts Edit and D1 Edit. Without it the production deploy can't attach the domain, and fails.
- **The secrets are the owner's to set.** Their values never pass through the assistant. Cloudflare never shows a secret again, so "the same value" means the one in the password manager. If it is lost, a new long random value is fine: passwords are hashed without it, and a new secret only signs everyone out, which the new address does anyway.

**Staging cutover**

Steps 4 to 7 were done on 2026-11-28: 19 users, 12 accounts, 274 cards, 26 mnemonics, 50 invites and 11 recorded migrations, identical on both databases, row for row. The export was deleted after. If old staging changes before step 8, run steps 5 to 7 again into a fresh, empty `lingoblack-staging`: delete it, create it again, and put the new id in `apps/api/wrangler.jsonc`.

4. **Secrets on the new staging Workers.** `wrangler secret put` on a Worker that doesn't exist yet creates it, so this can come first:

   From the repository root, in any shell (fish included). Each asks for the value at a hidden prompt, then whether to create the Worker: yes, it holds the secret until the first deploy replaces it.

   ```bash
   cd apps/api
   bunx wrangler secret put BETTER_AUTH_SECRET --env staging
   cd ../..
   bunx wrangler secret put BASIC_AUTH_USER --env staging
   bunx wrangler secret put BASIC_AUTH_PASS --env staging
   ```

   Production's `BETTER_AUTH_SECRET` (step 13) can go on at the same time, from `apps/api` with `--env production`: a placeholder Worker changes nothing live.

5. **Export** the old database, from `apps/api`, to a folder outside the repository, because the file holds accounts: `bunx wrangler d1 export memli-staging --remote --output=<outside>/staging.sql`.
6. **Reorder, then import** into the empty new one:

   ```bash
   bun run db:order-export <outside>/staging.sql <outside>/staging-ordered.sql
   bunx wrangler d1 execute lingoblack-staging --remote --env staging --file=<outside>/staging-ordered.sql
   ```

   The export can't be loaded as it comes. It writes each table's rows right after that table, and `cards` comes before `courses`, so its rows point at a table that doesn't exist yet. And D1 doesn't hold the export's `defer_foreign_keys` across the file, so a child's rows can't come before its parent's either. `db:order-export` puts every table first, then the rows parents first, read from the export's own `REFERENCES`, and keeps the indexes and triggers as written. The import is one transaction: if it fails, the database is empty again and it can be run again.
7. **Compare.** The row count of every table on both, a checksum of each learner table's rows, `PRAGMA foreign_key_check`, the indexes and triggers, and `bunx wrangler d1 migrations list lingoblack-staging --remote --env staging`, which should list only `0011_klopo_author` as pending. If `d1_migrations` did not come across, stop: CI would run every migration from `0000` on top of the data.
8. **Merge to `stage`.** CI applies `0011`, deploys `lingoblack-api-staging`, then `lingoblack-staging`. These are new Workers. The old ones keep serving.
9. **Verify** at the new address: the password prompt, sign-in with an existing account, a study session that shows earlier progress, and the checks in `docs/StagingVerification.md`. Then re-import both starter courses (`bun run db:import-course courses/<file>.json --target staging --yes`), so their source, attribution and author say LingoBlack and Klopo.
10. **The old staging address redirects:** `bunx wrangler deploy -c src/old-address/wrangler.jsonc --env staging`, from `dev/lingoblack`.

**Production cutover, in a quiet hour**

11. **Stop writes.** `bunx wrangler deploy -c src/old-address/wrangler.jsonc` puts the "moving" page on the old `memli` Worker. From here no learner can change the old database.
12. **Copy the data** as in steps 5 to 7: export `memli-production`, reorder it with `db:order-export`, import into `lingoblack-production`, compare. Delete the export files after: they hold accounts.
13. **Production's secret:** `bunx wrangler secret put BETTER_AUTH_SECRET --env production`, from `apps/api`.
14. **Merge to `main`.** CI applies `0011`, deploys `lingoblack-api-production`, then `lingoblack` with `lingoblack.com` attached. Verify with a real account: sign in, see the dashboard's numbers, finish a session.
15. **Redirect the old address:** `bunx wrangler deploy -c src/old-address/wrangler.jsonc --env redirect`. Every old link lands on the same page at `lingoblack.com`.
16. **Re-import the two starter courses** on production, as in step 9. The import refuses to overwrite a mnemonic whose author is not `usr_klopo`, so it only works after `0011`.
    - **Accounts made while testing.** The local database has sign-ups from browser checks at `@memli.test` (`verify-…`, `audit-…`, `invite-check`). Count any on staging and production. The owner decides whether to delete them; the migration leaves them, because an address is how someone signs in.
17. **Invite links.** New invites print the new address. Codes already sent still work, because the data moved with them.
18. **Tell the beta learners:** the new address, and that they sign in again with the same email and password. There is no email service yet (#175), so this goes out the way the invites did.

**After 30 days**

19. Delete the four old Workers (`memli`, `memli-staging`, `memli-api-staging`, `memli-api-production`), the two old databases, and `src/old-address/`. Until then the old API Workers' nightly crons clean only the old databases, which is harmless.
    - **Done 2026-12-10 (#223).** The owner deleted the Workers and databases. The account's Worker list (read through the API that day) holds only `lingoblack`, `lingoblack-staging`, `lingoblack-api-staging`, `lingoblack-api-production` and an unrelated project; `mnemno` and `mnemno-staging` are gone too, and D1 holds only the two `lingoblack-*` databases besides that project's. `src/old-address/` and its `knip.json` entry were removed. The old `workers.dev` addresses no longer answer.

Exit: `https://lingoblack.com` serves production from `lingoblack-production`, and staging is on its new address and database. The old addresses redirected until step 19 removed them.

### Stage 6: off the site

1. **Claim `lingoblackapp`** on each network, make the LinkedIn Page, and set the repository description. The description and website were set on 2026-11-29, with the short description from [aeo.md](../aeo.md).
2. **Update the open issues** that wait on "the brand decision" (#212, #213, #214) or name Memli in their titles (#211, #212, #214). Change the wording, not the scope. Done 2026-11-29: #211 to #214 say LingoBlack, and #213's brand decision is ticked.
3. **Search engines.** Add `lingoblack.com` to Google Search Console and Bing Webmaster Tools as #212 plans.
4. **Answer engines.** Run the four branded prompts from [aeo.md](../aeo.md) with the new name, with web search on and off, and log what each assistant says "LingoBlack" is. On day one the honest expectation is that they describe something else or nothing.
5. **Listings and print** from [marketing.md](../marketing.md) can now start: they were waiting for a name that won't change.

Exit: the name is the same on the site, the handles and the listings.

---

## Cloudflare notes

Read on 2026-11-28. Check each against Cloudflare's current documentation before Stage 5, because two of them rest on community sources.

| Question | What was found | Source |
| --- | --- | --- |
| Does changing `name` in the config rename a Worker? | No. Deploying under a new name creates a new Worker, and the old one keeps serving | A Wrangler GitHub issue and several project write-ups. Not an official page |
| Can a Worker be renamed in the dashboard? | Unverified. A permissions page says the Editor role can "rename existing Workers", and does not say how | Cloudflare Workers docs, roles and permissions |
| Do secrets move to a new Worker? | No. Secrets are stored per Worker | Project write-ups |
| Can a D1 database be renamed? | No command for it was found. A community tool renames by creating a new database, exporting, importing, verifying and deleting the original, and says D1 does not support renaming | A community project. No official statement was found |
| How is a D1 database copied? | `wrangler d1 export <name> --remote --output=<file>`, then `wrangler d1 execute <new> --remote --file=<file>` into a database created first | Cloudflare D1 docs, Wrangler commands |
| Is the database usable during an export? | The API reference says it may be unavailable to serve queries while the export runs | Cloudflare API reference, D1 export |

If the dashboard does offer a rename that keeps a Worker's secrets, Stage 5 gets simpler: the secrets steps go away, and the rest stands.

---

## What a learner notices

| At | They see |
| --- | --- |
| Stage 3 | A new name and, if Stage 2 is done, a new logo. Same address, still signed in |
| Stage 4 | Nothing |
| Stage 5 | A new address. The old one redirects. They sign in once, with the same password. Their courses, progress and streak are as they left them. Their theme choice resets, because browser storage belongs to an address |
| Stage 6 | Nothing |

---

## Rolling back

| Stage | How to go back |
| --- | --- |
| 1, 3, 4 | Revert the pull request. Nothing outside the repository changed |
| 2 | The old `BrandMark` is one revert away |
| 5, before the redirect | The old Workers are still running on the old address with their secrets. Point the workflows back and redeploy |
| 5, after the redirect | Redeploy the old gate Worker's real code from the last commit before Stage 5's config (`ca1dac7`). This is why the old Workers stayed until step 19 (2026-12-10). Since then there is no way back to the old Workers or databases |
| 5, the database move | The old databases are untouched until deleted. Point the binding back at them and redeploy. Anything written to the new database since the move is lost, so decide within the first hour, while the only writes are the verification account's |

---

## Risks

| Risk | How likely | What limits it |
| --- | --- | --- |
| A trademark problem | Searched 2026-11-28: no mark is exactly LINGOBLACK or KLOPODO in classes 9 and 41. Whether the name is too close to a live LINGO mark is a legal question nobody has answered | A trademark attorney, before applying to register the name |
| `BETTER_AUTH_SECRET` is set to a new value on the new Worker | Easy to do by accident | Every existing session and anything else signed with it stops working. The plan says "same value" at both places it is set, and staging proves the step first |
| The nightly cron runs on the old and the new API Worker | Certain, unless steps 10 and 16 are done | Stop the old cron the day the new Worker is verified |
| Rows are lost or changed in the database move | Low, and serious | Writes are stopped before the export, every table's row count is compared, staging does it first, and the old databases stay for 30 days |
| The export fails or blocks the database | Unknown. The API reference says a database may be unavailable during an export, and exports don't support virtual tables | Staging shows how long it takes. Production is already showing the "moving" page |
| Learners don't find the new address | Low. The beta is small and invite-only | The 30-day redirect and a message to each learner |
| The folder move collides with open branches | Likely if timing is ignored | Stage 4 runs alone, right after a merge to `dev` |
| The name stays ambiguous in search | Possible | One word everywhere, a real site on the exact domain, and the brand search check in #212 |
| A half-renamed product: new name on screen, old name in an email or a legal page | Likely without a final sweep | The `git grep` at the end of Stage 4, and the exit line of each stage |
| The redesign grows and delays the rename | Likely if they are tied together | Decision 4: the rename ships on today's colours |

---

## Measuring that it worked

1. `git grep -i memli` returns only the matches the plan allows, and `git grep -i fluentvine` returns only this folder and the course documents.
2. Every public page's title ends in "LingoBlack".
3. The four branded prompts in [aeo.md](../aeo.md) are logged for the new name.
4. A brand search for "lingoblack" shows the site first. Checked in Search Console and Bing Webmaster Tools under #212, and it may take weeks.
5. No learner has reported being unable to sign in after the cutover.
