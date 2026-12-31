# Maintenance plan

How [lingoblack.com](https://lingoblack.com/) is kept running: what to do, how often, and how. It covers the content and the technology.

Last checked: 2026-12-21.

**Sections**

1. [The short version](#1-the-short-version)
2. [What runs where](#2-what-runs-where)
3. [The schedule](#3-the-schedule)
4. [Getting set up](#4-getting-set-up)
5. [Content: how to do each task](#5-content-how-to-do-each-task)
6. [Technical: how to do each task](#6-technical-how-to-do-each-task)
7. [When something breaks](#7-when-something-breaks)
8. [Known gaps](#8-known-gaps)
9. [Accounts and secrets](#9-accounts-and-secrets)
10. [The maintenance log](#10-the-maintenance-log)

---

## 1. The short version

If you only do five things:

1. **Every week, read the feedback and the contact inbox.** Feedback deletes itself after 30 days.
2. **Every week, save a backup of the database.** Nothing does it for you, and Cloudflare keeps only 7 days of history on the free plan.
3. **Every week, merge the dependency update** once its checks are green, then release it.
4. **Every week, look at Cloudflare's usage numbers.** Past the free plan's daily limits, the site stops until midnight UTC.
5. **Keep the domain paid.** `lingoblack.com` renews on 2027-11-28. Automatic renewal is on, so the card on file has to work.

---

## 2. What runs where

| Piece | Where | What it does |
| --- | --- | --- |
| The website | Cloudflare Worker `lingoblack` | Serves every page at lingoblack.com, adds the security headers, and passes `/api/*` to the API |
| The API | Cloudflare Worker `lingoblack-api-production` | Accounts, courses, study sessions and progress. It has no public address of its own |
| The database | Cloudflare D1 `lingoblack-production` | Every learner's account and progress, the courses, invites and feedback |
| Staging | `lingoblack-staging`, `lingoblack-api-staging`, and the D1 database `lingoblack-staging` | A rehearsal copy at [lingoblack-staging.thereisphil.workers.dev](https://lingoblack-staging.thereisphil.workers.dev/), behind a password |
| The domain | Cloudflare Registrar | `lingoblack.com`, bought 2026-11-28 |
| The code, checks and deploys | GitHub, [hereisphil/lingoblack](https://github.com/hereisphil/lingoblack) | A merge to `main` deploys the site. A merge to `stage` deploys staging |
| Analytics | PostHog, EU region | Anonymous visit counts on production only, with no cookies |
| Continue with Google | Google Cloud project `lingoblack` | One set of keys for each environment |

**What it costs today:** 11.17 USD a year for the domain. Cloudflare, GitHub, PostHog and Google are on free plans.

### What already runs by itself

| When | What | Where to see it |
| --- | --- | --- |
| Every day, 04:00 UTC | Deletes expired sessions and codes, old request counts, and feedback older than 30 days. The Privacy Policy promises this | Cloudflare, `lingoblack-api-production`, its cron trigger's past events |
| Mondays, 13:00 UTC | Opens or refreshes one pull request with dependency updates. GitHub can start it many hours late | [Actions, Dependency update](https://github.com/hereisphil/lingoblack/actions/workflows/dependency-update.yml) |
| Mondays, 13:00 UTC | Dependabot proposes updates to the GitHub Actions | [Pull requests](https://github.com/hereisphil/lingoblack/pulls) |
| Every pull request | Every check and test. Nothing can reach `stage` or `main` without passing | The pull request's `validate` check |
| A merge to `stage` or `main` | Updates that database's structure, then deploys | [Actions](https://github.com/hereisphil/lingoblack/actions) |

**The weekly job can stop.** GitHub turns off scheduled jobs in a public repository after 60 days with no activity. If the Monday pull request stops coming, open the workflow's page (linked above) and choose **Enable workflow**.

---

## 3. The schedule

### Every week

| Task | Type | How |
| --- | --- | --- |
| Open the site and check that it works | Technical | [6.1](#61-check-that-the-site-is-healthy) |
| Look at Cloudflare's usage and errors | Technical | [6.2](#62-check-the-limits-and-the-errors) |
| Back up the production database | Technical | [6.3](#63-back-up-the-database) |
| Merge the dependency update, then release it | Technical | [6.5](#65-install-updates-and-release-them) |
| Read new feedback, and turn what matters into issues | Content | [5.1](#51-read-the-feedback) |
| Answer the contact inbox | Content | [5.2](#52-answer-the-contact-inbox) |
| Check how many invites are left, and send new ones | Content | [5.3](#53-invites) |
| Read the analytics | Content | [5.7](#57-analytics-and-marketing) |
| Write down which AI agents visited, for the first 30 days | Content | [5.8](#58-what-ai-assistants-say) |

### Every month

| Task | Type | How |
| --- | --- | --- |
| Fix words people reported, and add new words or stories | Content | [5.4](#54-courses-words-and-stories) |
| Read the homepage, the FAQ and the pricing page as a visitor. Is every line still true? | Content | [5.5](#55-the-text-on-the-site) |
| Test sign-up, a study session and sign-in on staging, on a phone and a computer | Technical | [6.1](#61-check-that-the-site-is-healthy) |
| Delete backups older than 30 days | Technical | [6.3](#63-back-up-the-database) |
| Check GitHub's [security tab](https://github.com/hereisphil/lingoblack/security) for alerts and reports | Technical | [SECURITY.md](../SECURITY.md) |
| Ask the 20 questions on five AI assistants, and log every answer | Content | [5.8](#58-what-ai-assistants-say) |
| Fix or follow up every wrong thing an assistant said about LingoBlack | Content | [5.8](#58-what-ai-assistants-say) |
| Review analytics, search, answer engines and marketing together | Content | [5.7](#57-analytics-and-marketing) |
| Add what changed to [CHANGELOG.md](../CHANGELOG.md) | Content | One dated entry |

### Every three months

| Task | Type | How |
| --- | --- | --- |
| Practice a restore on your own computer. A backup nobody has restored is a guess | Technical | [6.4](#64-restore-the-database) |
| Compare the Privacy Policy with what the site really stores and who it sends data to | Content | [5.6](#56-the-legal-pages) |
| Review who has access to GitHub, Cloudflare, PostHog and Google, and remove anyone who shouldn't | Technical | [9](#9-accounts-and-secrets) |
| Look at major versions and the packages held back on purpose | Technical | [dependencies.md](./dependencies.md#deliberate-holds) |
| Close stale [issues](https://github.com/hereisphil/lingoblack/issues), and check that `up-next` still marks the few to do next | Content | On GitHub |

### Every year

| Task | Type | How |
| --- | --- | --- |
| Confirm the domain renewed and the card is current | Technical | Cloudflare, Domain Registration. Check the card in early October, and the renewal in November |
| Replace the deploy tokens, and the staging password if people have left | Technical | [6.6](#66-change-a-password-or-a-key) |
| Read the Terms, the Privacy Policy and the Code of Conduct from top to bottom | Content | [5.6](#56-the-legal-pages) |
| Check that Node.js 26 is still supported, and plan the next version | Technical | [nodejs.org](https://nodejs.org/en/about/previous-releases), then `.nvmrc` |

### Fixed dates

| Date | What |
| --- | --- |
| **2027-01-12** | The Founding Member offer ends. Everyone who joined from 2026-12-14 through this day was promised every Premium feature free for life. Count them and save the number ([5.3](#53-invites)) |
| **About 2027-10-29** | Cloudflare first tries to renew the domain, about 30 days early. It emails the owner if the card fails |
| **2027-11-28** | `lingoblack.com` expires if it was not renewed |
| **Expiry of the two Cloudflare deploy tokens** | Look them up in Cloudflare, My Profile, API Tokens, and write it here: `____-__-__`. When one expires, its deploys fail |

---

## 4. Getting set up

Once on each computer you run these tasks from.

1. Install LingoBlack for development: [Getting started](../README.md#getting-started).
2. Sign in to Cloudflare:

   ```bash
   bun run wrangler login
   ```

3. Make a folder for backups **outside** the repository, on an encrypted disk. Backups hold people's email addresses, and the repository is public.

**Every command in this plan runs from the repository's main folder.** Commands with `production` in them touch the real site. Read each one before you run it.

---

## 5. Content: how to do each task

### 5.1 Read the feedback

Learners send notes with **Send feedback** in the app. Nothing on the site shows them, so read them from the database. This prints the newest 50, each with when it was sent, who sent it, the page, and the word if it came from a study session:

```bash
bun run --cwd apps/api db:feedback --target production
```

To see only what came in since you last looked, add `--since 2026-12-03`, with the day you last read them. `--limit 200` shows more, up to 500. The command changes nothing.

It prints what a learner typed as plain text, and every line of a message starts with `|`. A line without the bar is never part of a note, whatever the note says. Read feedback with this command, not with a `wrangler d1 execute` query of your own.

Turn each problem into a [GitHub issue](https://github.com/hereisphil/lingoblack/issues/new/choose). **Never copy a learner's name or email into an issue.** Issues are public.

### 5.2 Answer the contact inbox

The Contact page, the About page, the Privacy Policy, the Terms and the Code of Conduct all give `phil@lingoblack.com`, an inbox on Zoho (#333). A reply to any account email arrives there too, and the welcome email is sent from it (#364). These arrive there:

| Request | What to do | How fast |
| --- | --- | --- |
| "Delete my account" | [6.7](#67-delete-a-learners-account). There is no delete button yet | Within 30 days, as the Privacy Policy says |
| "Send me my data" | [6.8](#68-give-a-learner-a-copy-of-their-data) | Within 30 days |
| "I forgot my password" | The site cannot reset it yet. See [Known gaps](#8-known-gaps) | This week |
| A child under 13 has an account | Delete the account, as the Privacy Policy promises | The same day |
| A copyright complaint, or a report about a mnemonic | Follow the steps in the [Terms](https://lingoblack.com/terms). To remove a starter story, take it out of the course file ([5.4](#54-courses-words-and-stories)) | The same week |
| A security report | Follow [SECURITY.md](../SECURITY.md). Never discuss it in a public issue | The same day |

Before deleting an account or sending data, confirm that the request came from the learner: [6.7](#67-delete-a-learners-account), step 1.

**To change the address,** edit `legalEmail` in `apps/web/src/routes/_marketing/-components/LegalPage.tsx`, the `email` link in `contact.tsx` and `about.tsx` beside it, and `REPLY_TO` in `apps/api/src/email/send.ts`, allow the new one in `allowed_sender_addresses` in `apps/api/wrangler.jsonc`, and forward the old one for a year. Keep the address the pages gave until 2026-12-22, on `phillipcantu.com`, forwarding here until 2027-12-22: emails already sent reply to it.

### 5.3 Invites

Nobody can sign up without an invite code. Each code makes one account. Where account emails are on, a code is used up when its account confirms the email, and allows 3 sign-ups until then. "Out of tries" in the list below means all 3 were used and none is confirmed yet: send that person a new code.

See how many are left and who used which:

```bash
bun run --cwd apps/api db:invites --target production
```

Make 20 more. Each code is printed **once**, with its link, so save them in a password manager before you close the window:

```bash
bun run --cwd apps/api db:create-invites --count 20 --target production --yes
```

To see later which channel brought learners, give each run a batch label, and count the batches ([marketing.md](./marketing.md#invite-batches)):

```bash
bun run --cwd apps/api db:create-invites --count 20 --batch meetup-2027-02 --target production --yes
bun run --cwd apps/api db:invite-batches --target production
```

Stop a code that leaked:

```bash
bun run --cwd apps/api db:invites --target production --revoke THE-CODE --yes
```

**After 2027-01-12,** count the Founding Members, and put the number in the log:

```bash
bun run --cwd apps/api wrangler d1 execute lingoblack-production --env production --remote --command "SELECT count(DISTINCT users.id) AS founding_members FROM users JOIN accounts ON accounts.user_id = users.id WHERE users.created_at >= unixepoch('2026-12-14') * 1000 AND users.created_at < unixepoch('2027-01-13') * 1000"
```

Nothing in the app marks a Founding Member. The date an account was made is the only proof, so it has to survive any future change to the `users` table. The count uses UTC days, so treat anyone who joined within a few hours of either end as a member.

### 5.4 Courses, words and stories

Each course is one file in [`apps/api/courses/`](../apps/api/courses). Spanish Starter has 130 words and French Starter has 128. The first 70 words of each have a memory story, so **118 words still need one**. That is the most useful content work there is.

1. Edit the file. [course-files.md](./course-files.md) explains every field, how to choose words, and which sources are allowed.
   - **Never change or remove a `cardId`.** Learners' progress is tied to it.
   - Add a source line for every new picture in [its folder's README](../apps/web/public/meaning-pictures/README.md).
2. Try it on your computer:

   ```bash
   bun run --cwd apps/api db:import-course courses/spanish-starter.json
   ```

   ```bash
   bun run test
   ```

3. Commit it and open a pull request into `dev`, as [CONTRIBUTING.md](../CONTRIBUTING.md) says.
4. **Deploys do not import courses.** After the release, import it to staging, and look at it there:

   ```bash
   bun run --cwd apps/api db:import-course courses/spanish-starter.json --target staging --yes
   ```

5. Then to production. Run it first without `--yes`. It prints what would change and changes nothing:

   ```bash
   bun run --cwd apps/api db:import-course courses/spanish-starter.json --target production
   ```

   ```bash
   bun run --cwd apps/api db:import-course courses/spanish-starter.json --target production --yes
   ```

6. Tell the search engines the course page changed. A deploy does this for the pages it changes, and an import is not a deploy ([seo.md](./seo.md#stage-4-tell-the-search-engines-needs-the-owner-and-best-after-the-domain)):

   ```bash
   bun run indexnow /courses/spanish-starter /courses
   ```

If the import stops because words are missing from the file, **believe it**. Deleting a word deletes every learner's progress on it. Use `--remove-missing` only when that is what you want.

### 5.5 The text on the site

The text is in the code, so a change goes through a pull request like any other.

| Text | File |
| --- | --- |
| The line above the headline: "Invite-only beta · Spanish and French" | `apps/web/src/routes/_marketing/-components/Hero.tsx` |
| The FAQ: who can join, what it costs | `apps/web/src/routes/_marketing/-components/Faq.tsx` |
| "Free during the beta" on the profile | `apps/web/src/routes/_app/profile.tsx` |
| The invite hint on the sign-up page | `apps/web/src/routes/_auth/signup.tsx` |
| The other public pages | `apps/web/src/routes/_marketing/` |

Change them **together** when the beta opens, when a price is decided, or when a language is added. Write "course", never "deck", and use no em dashes in text that visitors read. The year in the footer updates by itself.

### 5.6 The legal pages

| Page | File | When you change it |
| --- | --- | --- |
| [Privacy Policy](https://lingoblack.com/privacy) | `apps/web/src/routes/_marketing/privacy.tsx` | Change its `updated` date too |
| [Terms](https://lingoblack.com/terms) | `apps/web/src/routes/_marketing/terms.tsx` | If the change matters, change `TERMS_VERSION` in `packages/schemas/src/auth/sign-up.ts`. New learners then accept the new version |
| [Code of Conduct](https://lingoblack.com/code-of-conduct) | `apps/web/src/routes/_marketing/code-of-conduct.tsx` | Change its `updated` date too |

**The Privacy Policy makes promises that this plan has to keep:** feedback is deleted after 30 days, request counts within 2 days, and database backups after 30 days at most. A new table with personal data, a new outside service, or a longer storage time changes the policy in the same pull request.

### 5.7 Analytics and marketing

- **Weekly:** open the "LingoBlack marketing" dashboard in PostHog. It shows visitors by channel, the top pages, and the path from first visit to a finished study session. [analytics.md](./analytics.md) says what each event means.
- **Posting:** [marketing.md](./marketing.md#weekly-rhythm) plans three posts a week on X and one on LinkedIn. The plan is tracked in [#213](https://github.com/hereisphil/lingoblack/issues/213).
- **Monthly:** review search and the answer engines in the same sitting. The search steps are in [seo.md](./seo.md), once that work has shipped ([#212](https://github.com/hereisphil/lingoblack/issues/212)). The answer-engine run is [5.8](#58-what-ai-assistants-say), and [aeo.md](./aeo.md#review) says what to do with its results.

### 5.8 What AI assistants say

Once a month, ask five AI assistants about LingoBlack and write down what they answer. It takes about 2 hours. Do it in the same week each month, so the runs can be compared. The first run was from 2026-12-22 to 2026-12-24, so that is the fourth week.

**Ask the questions.**

1. Open [aeo.md](./aeo.md#the-questions) for the 20 questions: 16 that a learner might ask, and 4 that name LingoBlack.
2. Ask each one on ChatGPT, Claude, Gemini, Perplexity and Microsoft Copilot, in the free app. Use a new signed-out or temporary chat for every question, paste the question exactly, and ask nothing after it. Perplexity does not answer without an account, so it runs on the owner's free one, in incognito. The rules and the reasons are in [aeo.md](./aeo.md#the-monthly-run).
3. Add one row per answer to [aeo-log.md](./aeo-log.md): whether LingoBlack was named, whether one of its pages was linked, whether it was recommended, who was recommended, and which pages were cited. An answer you could not get is logged as not measured.

**Count the AI agents that visit.** Every week, until 30 days are written down. Cloudflare keeps the lines for 7 days, so a missed week is lost.

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages**, then `lingoblack`, then **Observability**. Set the time to the last 7 days.
2. Open the Query Builder, the button left of **Events**. Under **Group By**, add `agent`, then `path`. The list offers a longer name that ends in `user-agent` first: that is another Worker's field, not this one. Under **Order By**, raise "up to 10 results" to 100. Press **Run Query**.
3. Change **Events** to **Visualizations**. The table under the chart has one row per agent and path, with its count.
4. Remove `agent` from the groups and run it again. `/llms.txt` and `/.well-known/search` are counted for any caller, and a caller that is not on our list has no agent name, so the first table leaves those out.
5. Add one row per agent to "AI agent visits" in [aeo-log.md](./aeo-log.md#ai-agent-visits). After 30 days, [aeo.md](./aeo.md#counting-ai-agents) says what the count decides.

**What the first run taught.**

- **Perplexity's free plan ran out of searches after 11 questions.** Spread its 20 over two days.
- **Use free accounts where you can.** Claude and Gemini were asked from paid plans in December, and the log says so. A paid plan may search more than a free one.
- **One answer proves little.** The same question got two different lists within minutes. Read three months together, not one row.

**When an answer says something wrong about LingoBlack.**

1. Write the claim in the log, with the assistant, the question and the pages it cited.
2. Find where it came from. If the page is LingoBlack's (the site, the README, a post), fix it. If it is someone else's, ask them to correct it, once, politely.
3. Check that the true fact is in "At a glance" on [/about](https://lingoblack.com/about).
4. Ask again next month, and write down whether the answer changed. Nobody says how long an assistant takes to catch up.

[#214](https://github.com/hereisphil/lingoblack/issues/214) asks for the first three runs: January, February and March 2027. The task goes on after that.

---

## 6. Technical: how to do each task

### 6.1 Check that the site is healthy

In a browser, every week:

| Open | You should see |
| --- | --- |
| [lingoblack.com](https://lingoblack.com/) | The homepage, with a padlock in the address bar |
| [lingoblack.com/courses](https://lingoblack.com/courses) | Both courses. This also proves that the database answers |
| [lingoblack.com/api/health](https://lingoblack.com/api/health) | `{"status":"ok"}` |
| [www.lingoblack.com](https://www.lingoblack.com/) | It sends you to `lingoblack.com` |
| [The staging site](https://lingoblack-staging.thereisphil.workers.dev/) | A password prompt. **If it opens without one, treat it as an emergency** |

Every month, go further on staging: make an account, study five words, sign out, and sign in again.

### 6.2 Check the limits and the errors

In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages**, then a Worker, then **Metrics**. For the database, open **D1**, then `lingoblack-production`, then **Metrics**.

| Number | Free plan's limit | Act when |
| --- | --- | --- |
| Requests, for the whole account | 100,000 a day | It passes 50,000 |
| Database rows written, for the whole account | 100,000 a day | It passes 50,000. One learner can use about 10,000 |
| Database rows read, for the whole account | 5 million a day | It passes 2.5 million |
| Database size | 500 MB | It passes 250 MB |
| "Exceeded CPU Time Limits", on `lingoblack-api-production` | 10 ms a request | It is **ever above 0**. Signing in uses about 120 ms, which Cloudflare has allowed so far |
| Errors | None | Any you cannot explain |

"Act when" is half of each limit, to leave time. The action is almost always the same: move to Workers Paid, 5 USD a month. It raises every limit above, and it lets the site send account emails. The limits are explained in [security.md](./security.md#the-databases-limits-182). Check them against Cloudflare's pages before you rely on a number.

Staging and any other project on the same Cloudflare account share these limits.

To watch requests as they happen, with their errors:

```bash
bun run --cwd apps/api wrangler tail --env production
```

Press Control and C to stop. Nothing stores the API's logs, so an error that nobody was watching is only a count in Metrics. The gate Worker's lines are stored for 7 days, under **Observability**: one for each visit from an AI agent, and any error the gate itself throws ([aeo.md](./aeo.md#counting-ai-agents)).

### 6.3 Back up the database

Cloudflare keeps a history of the database that cannot be turned off, called Time Travel. It reaches back **7 days** on the free plan and 30 days on the paid plan. The weekly file covers what it cannot: a mistake found later, or a lost account.

Pick a quiet hour, because the database does not answer while the export runs. Change the path to your backup folder, and the date:

```bash
bun run --cwd apps/api wrangler d1 export lingoblack-production --env production --remote --output "/full/path/to/backups/lingoblack-2026-12-16.sql"
```

- **Check that the file is not empty,** and is about as large as last week's.
- **Keep it private.** It holds names, email addresses and scrambled passwords. Never put it in this repository, in an email or in a shared drive.
- **Delete files older than 30 days.** The Privacy Policy promises it.
- Keep the four newest. If someone asked to be deleted, their data leaves your backups within those 30 days.

The courses need no backup. They are files in this repository.

### 6.4 Restore the database

**Practice first.** This loads a backup into a separate local database. The real site is not touched.

1. Put the file in an order the database can load. A raw export fails with `no such table`:

   ```bash
   bun run --cwd apps/api db:order-export "/full/path/to/backups/lingoblack-2026-12-16.sql" "/full/path/to/backups/ordered.sql"
   ```

2. Load it into a practice database:

   ```bash
   bun run --cwd apps/api wrangler d1 execute lingoblack --local --persist-to "/full/path/to/backups/practice" --file "/full/path/to/backups/ordered.sql"
   ```

3. Count what came back:

   ```bash
   bun run --cwd apps/api wrangler d1 execute lingoblack --local --persist-to "/full/path/to/backups/practice" --command "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM reviews) AS reviews, (SELECT count(*) FROM cards) AS cards"
   ```

4. Delete the `practice` folder and `ordered.sql`. They hold real people's data.

**A restore also brings back access that was ended.** A backup is older than the moment you need it. Whatever a learner or you ended after it was made is in force again in the restored database: a session that was signed out, the password from before a change, a removed passkey or sign-in method, a deleted account, and an invite that was revoked or used. So both real restores below end with **the access steps**. They need the export of the damaged database, which is why each restore starts with one:

1. **Change the key that signs sessions** ([6.6](#66-change-a-password-or-a-key)). It signs everyone out. It is not enough alone, because old passwords and passkeys would still work.
2. **Empty the sessions and the emailed links:**

   ```bash
   bun run --cwd apps/api wrangler d1 execute lingoblack-production --env production --remote --command "DELETE FROM sessions; DELETE FROM verifications"
   ```

3. **Write out what was ended.** The first file is an export of the database as restored, the second is the export of the damaged database, and the third is written for you:

   ```bash
   bun run --cwd apps/api db:ended-since "/full/path/to/backups/restored.sql" "/full/path/to/backups/damaged.sql" "/full/path/to/backups/ended.sql"
   ```

   It prints how many accounts were deleted, passwords changed, sign-in methods and passkeys removed, and invites used or revoked between the two. **Read `ended.sql` before you load it.** If the damage itself deleted accounts or passkeys, those lines would repeat the damage, so remove them.

4. **Load it,** then delete the three files:

   ```bash
   bun run --cwd apps/api wrangler d1 execute lingoblack-production --env production --remote --file "/full/path/to/backups/ended.sql"
   ```

The access steps only end things. An account or an invite made after the backup is still lost, and an invite used by a lost account stays used, so those learners need a new code ([5.3](#53-invites)).

**Without an export of the damaged database** nobody can know what was ended. Do steps 1 and 2, then write to every learner: ask them to choose a new password in Settings and to look at their passkeys there. Compare `bun run --cwd apps/api db:invites --target production` with your own notes of who got which code, and revoke the ones you had revoked.

**Practiced once, on a local database, on 2026-12-23** (#398). Two learners, three sessions, two passkeys and four invites went into the backup. After it, a password was changed, a passkey removed, an invite revoked, another used and an account deleted. Loading the backup alone made the old password, the deleted account and both invites work again. After the access steps, only the new password signed in, the removed passkey and the deleted account were gone, no old session answered, and both invites were refused. The commands ran for 6 seconds to order and load the backup, and 8 seconds for steps 2 to 4. On the real site each command also crosses the network, and step 1 and reading `ended.sql` take a few minutes of your own time.

**For real, when the damage is less than 7 days old,** use Time Travel. It replaces the whole database with how it was at that minute, so **everything since then is lost**. Export the damaged database first (6.3), as `damaged.sql`. Then look up the moment, in UTC:

```bash
bun run --cwd apps/api wrangler d1 time-travel info lingoblack-production --env production --timestamp="2026-12-16T09:00:00Z"
```

Do access step 1 now, right before the restore, because the site stays up through it. Then restore:

```bash
bun run --cwd apps/api wrangler d1 time-travel restore lingoblack-production --env production --timestamp="2026-12-16T09:00:00Z"
```

It asks before it starts. When it is done it prints a **bookmark that undoes the restore**. Save it.

Then, without a break, because until they are done an old password works:

1. Do access step 2.
2. Export the database again (6.3), as `restored.sql`.
3. Do access steps 3 and 4.

**For real, when it is older, or the database is gone,** load the backup into a **new** database, and point the site at it. The old one stays untouched until you are sure. This has not been rehearsed on the real site:

1. Export what is left, if anything is, as `damaged.sql`.
2. Make a new database. Cloudflare prints its `database_id`:

   ```bash
   bun run wrangler d1 create lingoblack-production-2
   ```

3. In `apps/api/wrangler.jsonc`, under `production`, replace the old `database_id` with the new one. **Leave `database_name` as it is,** because the other commands look the database up by it.
4. Put the backup in order, as in practice step 1.
5. Load it **before** anything is deployed, because a deploy would create empty tables first:

   ```bash
   bun run --cwd apps/api wrangler d1 execute lingoblack-production --env production --remote --file "/full/path/to/backups/ordered.sql"
   ```

6. Do access steps 2 to 4 on the new database, which nobody can reach yet. The backup file itself is the first file for step 3, in place of `restored.sql`.
7. Do access step 1.
8. Release the new id through `dev`, `stage` and `main`. The site uses the new database once `main` deploys.
9. Check the site. Delete the old database in the dashboard only after a week without problems.

### 6.5 Install updates and release them

**1. The weekly pull request.** It is named **[DX] Weekly dependency update**. When `validate` is green, read the list of packages, and merge it into `dev` with a merge commit. Merge it before the next Monday, because each run rebuilds it. Do the same with Dependabot's pull requests. [dependencies.md](./dependencies.md#weekly-update-automatic) says what to look at.

**2. Rehearse on staging:**

```bash
gh pr create --base stage --head dev --title "[DEPLOY] Promote dev to stage: weekly updates" --body "Weekly dependency updates."
```

Merge it when `validate` is green. Wait for the [staging deploy](https://github.com/hereisphil/lingoblack/actions/workflows/staging.yml) to finish, then sign in and study a few words there.

**3. Release:**

```bash
gh pr create --base main --head stage --title "[RELEASE] stage to main: weekly updates" --body "Weekly dependency updates, checked on staging."
```

Merge it when `validate` is green. Wait for the [production deploy](https://github.com/hereisphil/lingoblack/actions/workflows/production.yml), then do the check in [6.1](#61-check-that-the-site-is-healthy).

Always use **merge commits**, never squash. `stage` and `main` refuse unsigned commits.

**A release with new features gets a longer check.** The weekly updates need only step 2's few words. When a release adds pages, routes or a change to the study loop, check these before step 3. They come from the checks before the beta (#113, #114), and most of them run in CI already:

| Check | Automatic | By hand |
| --- | --- | --- |
| No development code ships: router devtools, previews, fixtures | `apps/web/dev-only-guard.ts` fails `vite build` if any of it is in the bundle | |
| A new page is reachable by keyboard: every Tab stop named, with the focus outline, never hidden under the header or the outcome dock | `keyboard-walk.spec.ts` and the axe specs, once the page is added to them | Add the new page to those specs |
| Who can open what | `viewer.test.ts` fails a new API route that skips `requireViewer`. `auth.spec.ts` checks which pages need a session | Add a new page to `auth.spec.ts`, public or signed-in |
| The security headers hold | `apps/gate/src/index.test.ts` and `security-headers.test.ts` | On staging, with the browser console open: no Content Security Policy errors on a new page. The browser tests run on the Vite server, which never sends the policy |
| The way in works | | On staging, signed out: home, Courses, a course, **Start learning**, sign up with an invite, land in that course |
| The study loop works | | Study five words with one miss on purpose. The missed word comes back in the session, a mnemonic and its picture show, and after a refresh the progress is still there and the dashboard counts it |
| The courses are there | | If a course file changed, import it on staging first (`bun run db:import-course <file> --target staging --yes`, from `apps/api`), then on production |

Keep the staging test account's details out of the repository, in the git-ignored `.staging-test-learners.local` at the root.

**If the release changes the database,** it has a new file in `apps/api/drizzle/migrations/`. Make a backup first, and write down the time. The deploy changes the database before it changes the code.

**When the advisory check fails,** a package that ships has a serious known flaw. Fix it that day: [dependencies.md](./dependencies.md#advisories).

### 6.6 Change a password or a key

Change one at once if it may have leaked, or when someone who knew it leaves. A value typed into these commands goes straight to Cloudflare or GitHub. **Keep a copy in a password manager,** because neither shows it again.

| What | Command or place | What happens |
| --- | --- | --- |
| The staging password. Use 24 characters or more | `bun run wrangler secret put BASIC_AUTH_PASS --env staging` | Tell everyone who tests |
| The key that signs sessions on production | `bun run --cwd apps/api wrangler secret put BETTER_AUTH_SECRET --env production` | **Signs every learner out.** Their passwords still work |
| The same for staging. Never reuse production's | `bun run --cwd apps/api wrangler secret put BETTER_AUTH_SECRET --env staging` | Signs testers out |
| The Cloudflare deploy tokens, one for each environment | Make a new one in Cloudflare, then `gh secret set CLOUDFLARE_API_TOKEN --env production` (or `staging`) | Deploys use it from the next run. Delete the old one after a good deploy. The permissions are in [security.md](./security.md#still-to-do-in-the-settings-183) |
| Google's client secret | Google Cloud, then the API Worker's **Settings**, **Variables and secrets** | Steps in [the API's README](../apps/api/README.md#google-sign-in-107) |

For a new signing key or a new password:

```bash
openssl rand -base64 32
```

### 6.7 Delete a learner's account

1. **Confirm that the request came from the learner.** The name and address a message shows as its sender prove nothing by themselves. So:
   - Find the account by the address the request names (step 2). If there is none, ask which address they signed up with.
   - Send a **new** message to the address on the account, not a reply to the request. Say that someone asked for this LingoBlack account to be deleted, that it can't be undone, and ask them to answer "yes, delete it".
   - Go on only when that answer arrives, as a reply to your message, from the address on the account. No answer means no deletion: write again once, then answer the first message that the account stays.
   - A request that comes from another address, or as a feedback note, or on social media, gets the same message to the account's address. Never delete because someone knows the address.
   - The one exception is a child under 13 ([5.2](#52-answer-the-contact-inbox)): a parent can't answer from the child's address. Ask for enough to be sure which account it is, such as the address and the name on it, then delete.
2. Look first. This shows the account's id, address, name, the day it joined and what it holds, and changes nothing. The address may be typed in any case:

   ```bash
   bun run --cwd apps/api db:account --target production --email "learner@example.com"
   ```

3. Delete it, with the id step 2 showed. **This cannot be undone.** The command finds the account by the address again, and refuses unless the id is that account's:

   ```bash
   bun run --cwd apps/api db:account --target production --email "learner@example.com" --delete THE-ID --yes
   ```

   It ends by checking that the account is gone, and says so.
4. Reply to the person. Say that copies in backups are gone within 30 days.

Step 3 also removes their sessions, sign-in methods, passkeys, courses, progress, reviews, settings and feedback. Learners cannot share mnemonics yet. Once they can, the ones this person shared stay, without their name. If they want those gone too, add `--mnemonics` to the command in step 3.

Try both commands on your own computer first: without `--target` they use the local database.

### 6.8 Give a learner a copy of their data

Confirm the request and find their `id` as in 6.7, steps 1 and 2. Then run this once for each table, with the table's name in place of `reviews` and the id in place of `THE-ID`:

```bash
bun run --cwd apps/api wrangler d1 execute lingoblack-production --env production --remote --json --command "SELECT * FROM reviews WHERE user_id = 'THE-ID'"
```

The tables are `enrollments`, `user_progress`, `spelling_progress`, `reviews`, `study_quarter_hours`, `learner_settings`, `course_settings` and `feedback`. Add their name, their email and the date they joined from `users`, and their stories from `mnemonics` (by `author_id`). **Leave out `accounts`, `sessions` and `passkeys`:** they hold sign-in secrets. Keep `--json`, and send the files, not text copied from the terminal.

---

## 7. When something breaks

**First, find out how far it reaches.** Does [lingoblack.com](https://lingoblack.com/) fail for you and for someone else? Is [Cloudflare](https://www.cloudflarestatus.com/) having an outage? Was there a [deploy](https://github.com/hereisphil/lingoblack/actions) in the last hour?

| What you see | Likely cause | What to do |
| --- | --- | --- |
| The site broke right after a deploy | The release | **Roll back** (below), then fix it calmly |
| `Error 1027` on every page | The day's 100,000 requests are used up | It comes back at 00:00 UTC. Move to Workers Paid to fix it now |
| Pages open, but courses and sign-in fail | The database's daily limit, or the API | Check D1's Metrics. If a limit was passed, it resets at 00:00 UTC. If not, watch the logs ([6.2](#62-check-the-limits-and-the-errors)) |
| Nobody can sign in or sign up, but courses open | The signing key is missing or too short, or the service that checks for breached passwords is down (that stops sign-up only) | Watch the logs while someone tries. Set the key again ([6.6](#66-change-a-password-or-a-key)) |
| "Continue with Google" fails, and email works | Google's keys, or the person is not on the test list while the Google app is in Testing | [The API's README](../apps/api/README.md#google-sign-in-107) |
| A deploy fails with an authentication error | The Cloudflare token expired or was deleted | [6.6](#66-change-a-password-or-a-key), then run the workflow again |
| A deploy fails at "Apply D1 Migrations" | The database change did not apply, so the new code was not deployed | The old version is still running. Read the log and fix the migration in a **new** file |
| The domain shows nothing, or a parking page | The domain expired, or its DNS record was deleted | Cloudflare, Domain Registration and DNS |
| The wrong data was changed or deleted | A command run by mistake | Stop. Note the time in UTC. Restore from just before it ([6.4](#64-restore-the-database)) |
| Someone is abusing the site | A script, or a leaked invite code | Revoke the code ([5.3](#53-invites)), and delete the account ([6.7](#67-delete-a-learners-account)). Cloudflare's dashboard can block an address |

### Roll back a release

**In the dashboard (fastest):** open **Workers & Pages**, choose the Worker, then **Deployments**. Open the menu beside the last good version, and choose **Rollback**. Do it for `lingoblack`, and for `lingoblack-api-production` if the API changed too.

**In the terminal:**

```bash
bun run wrangler rollback --env=""
```

```bash
bun run --cwd apps/api wrangler rollback --env production
```

**What a rollback does not do:**

- **It does not change the database.** If the release had a migration, check that the old code still works with the new structure. If it does not, fix forward.
- **It does not change GitHub.** The next merge to `main` deploys the broken code again. So revert the pull request on `dev`, and release the revert.

---

## 8. Known gaps

What is missing today, so nobody is surprised.

| Gap | What it means for you | Fixed by |
| --- | --- | --- |
| **Account emails are off on production** | Learners cannot confirm an email or reset a password. "Forgot password?" is on the sign-in page, and its form fails there. Someone locked out can still use Google or a passkey, if they connected one. If not, the only way back is to delete the account and send a new invite, which loses their progress | Workers Paid (5 USD a month), then the steps in [security.md](./security.md#account-emails-175). [#175](https://github.com/hereisphil/lingoblack/issues/175) |
| **Backups are made by hand** | If nobody runs [6.3](#63-back-up-the-database), only Cloudflare's 7 days exist | Not planned yet |
| **Nothing watches the site** | No one is told when it goes down. You find out from the weekly check or from a learner | Not planned yet |
| **The API's logs are not stored** | You can only see an error while you watch. The gate's are kept for 7 days | Not planned yet |
| **No "Delete my account" button** | Deletions are done by hand | Not planned yet |
| **No DMCA agent is registered** | The Terms accept copyright notices, but the law's protection needs a registration: 6 USD, every 3 years | [security.md](./security.md#compliance), before learners can publish stories |
| **Google sign-in may be limited to a test list** | It was in Google's Testing mode when it was set up on 2026-12-14. Check **Audience** in Google Cloud | [The API's README](../apps/api/README.md#google-sign-in-107) |

---

## 9. Accounts and secrets

The code is the small part: these accounts are the site. Every value stays out of this repository.

| Account | What it controls | Notes |
| --- | --- | --- |
| **Cloudflare** | The Workers, both D1 databases, the domain and its DNS | The deploy tokens are made here, one for each environment |
| **GitHub**, [hereisphil/lingoblack](https://github.com/hereisphil/lingoblack) | The code, the issues, the checks and the deploys | The Actions secrets are below |
| **PostHog**, EU region | The analytics | Production only ([analytics.md](./analytics.md)) |
| **Google Cloud**, project `lingoblack` | Continue with Google | One OAuth client for each environment |
| **Zoho Mail**, the contact inbox `phil@lingoblack.com` | Legal, privacy and account requests, and replies to account emails. The welcome email is sent from this address, through Cloudflare | [5.2](#52-answer-the-contact-inbox) |
| **Social accounts** | `lingoblackapp` on LinkedIn, YouTube and GitHub. X, Instagram and Facebook are not claimed yet | [The handle, network by network](./rebranding/decision.md#the-handle-network-by-network) |

**Secrets, and where each is kept.** Cloudflare and GitHub never show a secret again, so each also has a copy in a password manager. [6.6](#66-change-a-password-or-a-key) changes them.

| Secret | Set on | Used for |
| --- | --- | --- |
| `BASIC_AUTH_USER`, `BASIC_AUTH_PASS` | Cloudflare, the gate Worker `lingoblack-staging` | The staging password |
| `BETTER_AUTH_SECRET`, one for each environment | Cloudflare, `lingoblack-api-production` and `lingoblack-api-staging` | Signs sessions |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, one pair for each environment | Cloudflare, the same two API Workers. Made in Google Cloud | Continue with Google |
| `CLOUDFLARE_API_TOKEN` | GitHub, the `production` and `staging` environments, one token each | The deploys |
| `VITE_POSTHOG_KEY` | GitHub, a repository variable (#394). A public key, built into the page. The same key is the secret `POSTHOG_PROJECT_KEY` on `lingoblack-api-production`: change both together | Analytics |

**Kept outside every account:** the unused invite codes, shown once when they are made ([5.3](#53-invites)), and the database backups, on an encrypted disk ([6.3](#63-back-up-the-database)).

**To give LingoBlack to someone else,** add them to each account above, or move it to accounts of its own: [self-hosting](./self-hosting.md), then the newest backup, then a domain transfer. Change every secret afterward.

---

## 10. The maintenance log

Copy this into a private document, and add one row each week. It shows what is normal, so you notice what is not. Do not keep it in this repository, because it is public.

| Week of | Site check | Requests, busiest day | Errors | Backup saved | Updates released | Feedback read | Invites left | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-21 | | | | | | | | |
