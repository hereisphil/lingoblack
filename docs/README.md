# Docs

The product and architecture decisions for **LingoBlack**, a web app for learning vocabulary with mnemonics and spaced repetition, with Klopo the blacksmith as its mascot. GitHub issues track _what_ to build next. These docs record _why_, and _how the system should work_. The rules in `.cursor/rules/` keep only what must hold while writing code.

Start with the [roadmap](./roadmap.md): where LingoBlack stands, the plan, and the phases. Then read the doc for the area you are about to change.

## The product

| Doc | What it covers |
| --- | --- |
| [roadmap.md](./roadmap.md) | Where it stands today, the plan, the phases and what each must not do yet, and the decision log |
| [product.md](./product.md) | Who LingoBlack is for, the problem it solves, the persona, how it is used, and the competition |
| [product-ux.md](./product-ux.md) | The rules the screens follow: the one-site rule, `/`, sign-in, onboarding, study sessions, accessibility |
| [research/study-before-signup.md](./research/study-before-signup.md) | Why a visitor will study a course's first words before making an account, with the research behind it (#193). Decided. The session page is built and switched off (#386) |
| [rebranding/decision.md](./rebranding/decision.md) | Why LingoBlack and Klopo, how each name is written and said, and how the move from Memli was done (#215) |

## Building it

| Doc | What it covers |
| --- | --- |
| [architecture.md](./architecture.md) | The stack and why, the system's shape, the API, what gets server-rendered, the environments |
| [state-management.md](./state-management.md) | Who owns each kind of React state: `useReducer` first, lint-enforced |
| [i18n.md](./i18n.md) | Localization: the UI language kept apart from the learning language, `en` then `es-419` |
| [designs/](./designs/README.md) | The design system (tokens, contrast, type, spacing, dark mode) and the identity (the mark, the ink ramp, Klopo's brief) |
| [course-files.md](./course-files.md) | The JSON format courses are written in, and what the import checks. Example: [course-file.example.json](./course-file.example.json) |
| [mobile.md](./mobile.md) | The Expo plan, and what it shares with the web app |
| [dx-tooling.md](./dx-tooling.md) | Development-only tools, and when to add them |

## Running it

| Doc | What it covers |
| --- | --- |
| [maintenance-plan.md](./maintenance-plan.md) | How lingoblack.com is kept running: the weekly, monthly and yearly tasks, backups, releases, what to do when something breaks, the known gaps, and the accounts and secrets |
| [self-hosting.md](./self-hosting.md) | Your own copy on your own Cloudflare account: the Workers, the database, the secrets, the deploy order and the CI settings |
| [security.md](./security.md) | What the API and the Workers enforce today, where each rule lives in the code, the GitHub settings, and what is still open |
| [dependencies.md](./dependencies.md) | The weekly dependency update, manual and major upgrades, and the holds with their reasons |
| [analytics.md](./analytics.md) | What LingoBlack measures: PostHog in cookieless mode, the events, and the privacy rules (#211) |

## Getting found

| Doc | What it covers |
| --- | --- |
| [seo.md](./seo.md) | The 14 keywords, the title and description of every public page, the search engines covered, and the staged plan (#212) |
| [marketing.md](./marketing.md) | The audience, the channels online and offline with their costs, when to hire an expert, and how each channel is measured (#213) |
| [marketing-log.md](./marketing-log.md) | The weekly log: hours, dollars, posts, visits, sign-ups and finished sessions, one row a week. Started 2026-12-24 (#213) |
| [aeo.md](./aeo.md) | How AI assistants name and describe LingoBlack: the 20 questions, one set of facts used everywhere, and the monthly log (#214) |
| [aeo-log.md](./aeo-log.md) | What the assistants said, run by run. The first branded answers are from 2026-12-22 (#224) |

`images/` holds the pictures the root README shows.

## Not in this folder

| Concern | Where it is |
| --- | --- |
| Getting the app running | The root [README.md](../README.md#getting-started) |
| Branches, commits, checks and deploys | [CONTRIBUTING.md](../CONTRIBUTING.md) |
| Where an AI agent starts | [AGENTS.md](../AGENTS.md), then the detailed rules in `.cursor/rules/` |
| Stack conventions (TanStack Router, shadcn, Bun) | `.cursor/rules/lingoblack-stack.mdc` |
| The API's routes, errors, tables and scripts | [apps/api/README.md](../apps/api/README.md) |
| Reporting a vulnerability | [SECURITY.md](../SECURITY.md) |
| Work to do | [GitHub issues](https://github.com/hereisphil/lingoblack/issues) |
| What shipped, and when | [CHANGELOG.md](../CHANGELOG.md) |

## Keeping them true

- A pull request that changes a decision changes its doc too. Don't leave the new answer only in a closed pull request or a chat.
- When the way the site is run changes (a new service, secret, scheduled job or limit), update [maintenance-plan.md](./maintenance-plan.md) in the same pull request.
- Be decisive: state the choice, then the rejected alternatives briefly.
- Keep filenames stable, so links and issues don't break.
- Rules in `.cursor/rules/` stay short and always true. The reasoning lives here.
