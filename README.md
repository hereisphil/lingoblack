# LingoBlack

**LingoBlack** is a free web app for learning vocabulary with mnemonics and spaced repetition. Learners write and share their own memory hooks (pictures, stories and jokes) instead of drilling a fixed set of cards, and a spaced-repetition system (FSRS) decides what comes back up and when.

It began as my Full Sail University Web Development capstone and is live at [lingoblack.com](https://lingoblack.com/). Until 2026-11-28 it was called Memli. The research, the decision and the plan for the new name are in [`docs/rebranding/`](./docs/rebranding/README.md).

| Environment | Address |
| --- | --- |
| **Production** | [lingoblack.com](https://lingoblack.com/) |
| **Staging** | [lingoblack-staging.thereisphil.workers.dev](https://lingoblack-staging.thereisphil.workers.dev/) |

Staging asks for a password before it serves anything. Its credentials are Cloudflare secrets, not files in this repository. Production is public.

## Try it

Open [Courses](https://lingoblack.com/courses) to browse Spanish Starter and French Starter, no account needed. To study, pick a course, tap **Start learning**, and create an account. The beta is invite-only, so sign-up asks for an invite code. Ask me for one.

In a session you see a word, type what it means, and press Enter. LingoBlack tells a typo apart from a miss, shows a community mnemonic when you need one, and asks how it went in plain words. FSRS decides when each word comes back, and your progress waits on the dashboard.

## Handoff

For whoever keeps LingoBlack running after me. Start with the first two.

| Document | Written for | Where |
| --- | --- | --- |
| **Maintenance plan** | The person who keeps the site healthy: what to do every week, month and year, for the content and the technology, what to do when something breaks, and how to hand over the accounts | **[docs/maintenance-plan.md](./docs/maintenance-plan.md)** |
| **Installation plan** | Someone who is not a developer. Run LingoBlack on your own computer, or put your own copy on the internet, one step at a time | **[docs/installation-plan.md](./docs/installation-plan.md)** |
| Getting started | Developers | [Below](#getting-started) |
| How the work is done | Developers: branches, commits, checks and deploys | [CONTRIBUTING.md](./CONTRIBUTING.md) |
| Why it is built this way | Anyone changing the product or the architecture | [`docs/`](./docs/README.md) |
| The capstone record | The proposal, change orders, research, designs and weekly deliverables | [`docs/capstone/`](./docs/capstone/README.md) |

## Getting started

This is the short version, for developers. The [installation plan](./docs/installation-plan.md) covers the same ground step by step, needs no git, and also shows how to host your own copy.

**You need:** [Bun](https://bun.com/) 1.3 or newer and Node.js 26. The exact Node version is in [`.nvmrc`](./.nvmrc), which CI reads and nvm picks up.

1. Clone the repository and install everything. This also installs the git hooks:

   ```bash
   git clone https://github.com/hereisphil/lingoblack.git
   cd lingoblack
   bun install
   ```

2. Give the API its local secrets. Copy the example file and put a random value in it (`openssl rand -base64 32`). The copy is gitignored:

   ```bash
   cd apps/api
   cp .dev.vars.example .dev.vars
   ```

3. Still in `apps/api`, create and seed the local database. Run it again after pulling a new migration:

   ```bash
   bun run db:setup
   ```

   The seed is a few sample words. Add the two real courses, the ones on lingoblack.com:

   ```bash
   bun run db:import-course courses/spanish-starter.json
   bun run db:import-course courses/french-starter.json
   ```

4. Sign-up is invite-only, locally too. Make yourself a code, and open the link it prints once the apps are running:

   ```bash
   bun run db:create-invites --count 1
   ```

5. Back at the repository root, start the web app (`http://localhost:5173`) and the API (`:8787`) together:

   ```bash
   cd ../..
   bun run dev
   ```

6. Open the invite link, pick a course and sign up. The page then says "Check your inbox", but **no email is sent locally**. The terminal prints the path of a text file under `apps/api/.wrangler/tmp/email/`. Open that file and follow the link in it. The files are deleted when the server stops.

The web app proxies `/api/*` to the API, so the browser only ever talks to `localhost:5173`. The local database is SQLite, kept by Wrangler in `apps/api/.wrangler/`, so nothing here needs a Cloudflare account. The [API's README](./apps/api/README.md) covers secrets, importing courses and invite codes in detail.

**Checks**, the same ones CI runs:

```bash
bun run typecheck      # TypeScript, every workspace
bun run lint           # ESLint, every workspace
bun run test           # Vitest: core, schemas, ui, the API against a local D1, and the gate Worker
bun run knip           # Unused files, exports and dependencies
bun run format:check   # Prettier
bun run build          # Production build
```

## What is in the repository

```
lingoblack/
├── apps/
│   ├── web/           # The web app: Vite, React, TanStack Router and Query
│   └── api/           # The API: Hono on a Cloudflare Worker, Drizzle and D1.
│                      #   Migrations in drizzle/, the two starter courses in courses/
├── packages/
│   ├── core/          # The domain, with no React: answer checking, FSRS-7 scheduling, the session reducer
│   ├── schemas/       # Zod contracts shared by the web app and the API
│   ├── ui/            # Shared components (shadcn/ui on Base UI) and the color tokens
│   ├── eslint-config/ # Shared ESLint config and LingoBlack's own lint rules
│   └── typescript-config/
├── src/               # The gate Worker: serves the web app, sets the security headers,
│                      #   asks for staging's password, passes /api/* to the API
├── scripts/           # Dependency updates, the advisory check, the workflow check
├── docs/              # The maintenance and installation plans, and the product and architecture decisions
│   ├── designs/       # The identity, wireframes, prototypes and mockups
│   └── capstone/      # The Full Sail record: proposal, research, deliverables
├── .github/           # CI, the two deploys, the weekly dependency update, the templates
├── .cursor/           # Rules and skills for the AI agents (Cursor and Claude Code share them)
├── wrangler.jsonc     # The gate Worker's Cloudflare config (the API has its own in apps/api/)
└── package.json       # The workspace root: Bun and Turborepo
```

## Documentation

- **[`docs/`](./docs/README.md)** is the source of truth for product and architecture decisions. Start with the [roadmap](./docs/roadmap.md). A maintainer needs the [maintenance plan](./docs/maintenance-plan.md) first, then the [architecture](./docs/architecture.md), [security](./docs/security.md) and [dependencies](./docs/dependencies.md) pages.
- **[CHANGELOG.md](./CHANGELOG.md)** is the dated record of what shipped.
- **[`docs/designs/`](./docs/designs/README.md)** holds the identity (the mark, the palette, Klopo's brief), the wireframes, the Figma prototype and the mockups behind each redesign.
- **[`docs/capstone/`](./docs/capstone/README.md)** holds the course material: the project proposal and tech stack with their change orders, the postmortem, the beta release checks, fifteen research notes, and the marketing, release and launch documents.
- **The tag [`capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final)** keeps the repository as it stood when the Full Sail capstone ended, on 2026-12-20. Course documents and design mockups removed after that date are still there.

## How it ships

Work goes from a feature branch to `dev`, then `stage`, then `main`, through pull requests.

| Branch | What it is | What a push does |
| --- | --- | --- |
| `dev` | Where features are combined and checked | Nothing deploys |
| `stage` | The rehearsal | Deploys to staging |
| `main` | Production | Deploys to lingoblack.com |

Every pull request runs [verify.yml](./.github/workflows/verify.yml): the checks above, an accessibility pass and the browser tests, behind one required check named `validate`. `stage` and `main` take only pull requests whose `validate` passed, so a deploy never runs code that was not checked. The two deploys ([staging.yml](./.github/workflows/staging.yml), [production.yml](./.github/workflows/production.yml)) apply database migrations, then deploy the API, then the gate Worker with the web app. [CONTRIBUTING.md](./CONTRIBUTING.md) has the details.

## Follow along

Work is tracked on the public [project board](https://github.com/users/hereisphil/projects/1/views/1), titled Capstone on GitHub. Its default view is the issue board: the backlog, what is ready to pick up, what is in progress and what is in review. The Roadmap view on the same project is the estimated timeline.

## License

No license has been chosen yet, so for now all rights are reserved. The decision is tracked in [#335](https://github.com/hereisphil/lingoblack/issues/335). The name LingoBlack, the black diamond mark, Klopo and the documents here are not open for reuse either way. Two parts have a license of their own already: the two starter courses are CC BY 4.0, as each course file says, and the [meaning pictures](./apps/web/public/meaning-pictures/README.md) are Google's Noto Emoji, under Apache 2.0.

## Author

Hi! 👋 I'm **Phillip Cantu**. Reach me on:

- **[X @relentlessphil](https://x.com/relentlessphil)**
- **[LinkedIn](https://linkedin.com/in/phillipcantu)**
