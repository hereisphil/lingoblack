# Product & architecture docs

This folder is the **source of truth** for long-lived product and architecture decisions for **LingoBlack**, the community mnemonic language-learning product, with Klopo the blacksmith as its mascot. Until 2026-11-28 it was called Memli (#215). The research, the decision and the plan are in [rebranding/](./rebranding/README.md).

GitHub milestones and issues track *when* and *what* to build next. These docs track *why* and *how the system should work*. Cursor rules under `.cursor/rules/` encode only the constraints that must hold **while writing code today**.

## Running the site

| Doc | Purpose |
| --- | --- |
| [maintenance-plan.md](./maintenance-plan.md) | What keeps lingoblack.com healthy: the weekly, monthly and yearly tasks for content and technology, backups, releases, what to do when something breaks, the known gaps, and the handover checklist |
| [installation-plan.md](./installation-plan.md) | Installing LingoBlack with no developer experience: on your own computer, then on your own Cloudflare account |

## Start here

For product and architecture work:

1. **[Roadmap](./roadmap.md)** — phased plan; hub that links to every topic below.
2. Skim the deep-dives for any area you are about to implement.

## Document index

| Doc | Purpose |
| --- | --- |
| [roadmap.md](./roadmap.md) | Phases, sequencing, what *not* to do yet, links outward |
| [product.md](./product.md) | Who LingoBlack is for, the problem it solves, the persona, how it is used, and the competition |
| [architecture.md](./architecture.md) | Target system shape: marketing, web app, API, mobile, domains |
| [product-ux.md](./product-ux.md) | Consumer UX rules: `/`, auth redirects, logged-in marketing access |
| [i18n.md](./i18n.md) | Localization strategy (LATAM-first: `en` + `es-419`) |
| [mobile.md](./mobile.md) | React Native / Expo plan and what to share from the monorepo |
| [state-management.md](./state-management.md) | Who owns each kind of React state; `useReducer`-first, lint-enforced; when to add `use-effect-reducer` |
| [dx-tooling.md](./dx-tooling.md) | Dev-only tools (e.g. Reactotron), when to introduce them |
| [security.md](./security.md) | What the API and Worker enforce today (validation, errors, origin, content), compliance plans, and the open security issues |
| [analytics.md](./analytics.md) | What LingoBlack measures and how: PostHog in cookieless mode, the event list, the privacy rules, and the plan to build it (#211) |
| [seo.md](./seo.md) | How LingoBlack gets found: the 14 keywords and how they were chosen, the title and description for every public page, the content changes, the search engines covered, and the staged plan to build it (#212) |
| [marketing.md](./marketing.md) | How LingoBlack reaches learners: the audience, X and LinkedIn first, the offline and out-of-the-box methods with their costs, when to hire an expert and for what, and how each channel is measured (#213) |
| [aeo.md](./aeo.md) | How LingoBlack gets named and described correctly by AI assistants: the 20 questions and how they were chosen, one set of facts used everywhere, counting AI agent visits, Cloudflare's Search for Agents, and the monthly hand-run log (#214) |
| [rebranding/](./rebranding/README.md) | The move from Memli to LingoBlack: the name research, the decision record (the name, the mascot, how each is written and said), and the six-stage plan through the app, the code and Cloudflare (#215) |
| [course-files.md](./course-files.md) | The JSON format courses are written in, and what the import checks |
| [dependencies.md](./dependencies.md) | Weekly dependency update PR, manual and major upgrades, and the holds with their reasons |

## Also in this folder

| Folder | What it holds |
| --- | --- |
| [designs/](./designs/README.md) | The identity (the mark, the palette, Klopo's brief), the wireframes, the Figma prototype, and the mockups and research behind each redesign. [REDESIGN.md](./designs/REDESIGN.md) is the dashboard's plan |
| [capstone/](./capstone/README.md) | The Full Sail course record: the project proposal and tech stack with their change orders, the postmortem, the beta release checks, the weekly research notes, and the marketing, release and launch documents. Dated, and kept as written |

The dated record of what shipped is [CHANGELOG.md](../CHANGELOG.md), at the repository root.

## How to use these docs

- **Before a large change:** read the relevant deep-dive and the matching roadmap phase.
- **When deciding “should we split / subdomain / add a package?”:** prefer [architecture.md](./architecture.md) and [product-ux.md](./product-ux.md) over chat history or another product’s monorepo layout.
- **When touching strings, schemas, or user-facing copy:** read [i18n.md](./i18n.md).
- **When a component needs state (a second `useState`, a loading flag, a multi-step flow):** read [state-management.md](./state-management.md) first.
- **When renaming anything from Memli to LingoBlack:** follow [rebranding/plan.md](./rebranding/plan.md), one stage at a time, and write the names as [rebranding/decision.md](./rebranding/decision.md) says; keep doc *filenames* stable so links and issues do not rot.

## What does *not* live here

| Concern | Where it lives instead |
| --- | --- |
| Getting the app running, for developers | The root [README.md](../README.md#getting-started). Without a developer: [installation-plan.md](./installation-plan.md) |
| Day-to-day stack conventions (TanStack Router, shadcn, Bun) | `.cursor/rules/lingoblack-stack.mdc` |
| Branches, commits, checks and deploys | [CONTRIBUTING.md](../CONTRIBUTING.md), and `.cursor/rules/*` for the agents |
| Reporting a vulnerability | [SECURITY.md](../SECURITY.md) |
| Executable work items | GitHub [issues](https://github.com/hereisphil/lingoblack/issues) and milestones, on the [project board](https://github.com/users/hereisphil/projects/1/views/1) |
| The API's routes, errors, tables and scripts | [`apps/api/README.md`](../apps/api/README.md) |

## Maintenance

- When the way the site is run changes (a new service, secret, scheduled job or limit), update [maintenance-plan.md](./maintenance-plan.md) in the same pull request.
- Prefer **editing these files** when a decision changes; do not leave contradictory guidance only in a closed PR or chat.
- Keep docs **decisive**: state the chosen default, then note rejected alternatives briefly.
- Avoid duplicating the full roadmap into Cursor rules—rules should stay short and always-applicable.
