# LingoBlack

**LingoBlack** is a free web app for learning vocabulary with mnemonics and spaced repetition. Its courses teach words with short memory stories, and reviews are scheduled with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs), the open algorithm that Anki also ships. It is in an invite-only beta with two courses, French Starter and Spanish Starter, and runs in the browser. Live at **[lingoblack.com](https://lingoblack.com/)**.

![The LingoBlack homepage: the headline "Stop Brute-Forcing Your Vocabulary." beside a card that asks what the Spanish word "el gato" means](./docs/images/home.png)

It began in June 2026 as my Full Sail University capstone, under the name Memli; the course material is kept at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/capstone), and [`docs/rebranding/decision.md`](./docs/rebranding/decision.md) explains the name.

An AI agent reading this repository should start at [AGENTS.md](./AGENTS.md).

## Status

**Live, in an invite-only beta.** Anyone can browse the two starter courses at [lingoblack.com/courses](https://lingoblack.com/courses) without an account. Studying needs an account, and sign-up needs an invite code: ask me for one through the links at the [bottom](#author).

| Works today | Not built yet |
| --- | --- |
| Spanish Starter (130 words) and French Starter (128), each with IPA, an example sentence and a part of speech, read aloud by the browser's own voices | Learners writing and sharing their own mnemonics ([#187](https://github.com/hereisphil/lingoblack/issues/187)) |
| A memory story on 140 of the 258 words, and the plan is one on every word | Recorded audio for the words, and courses made by learners |
| Learn and review sessions: type the meaning, typos told apart from misses, FSRS-7 scheduling | Open sign-up, and the interface in other languages |
| Email and password, Google and passkeys, a dashboard with progress and the days studied this week | A mobile app |

What comes next is in the [roadmap](./docs/roadmap.md) and the [open issues](https://github.com/hereisphil/lingoblack/issues).

| Environment | Address |
| --- | --- |
| **Production** | [lingoblack.com](https://lingoblack.com/) |
| **Staging** | [lingoblack-staging.thereisphil.workers.dev](https://lingoblack-staging.thereisphil.workers.dev/), behind a password |

## Stack

A Bun and Turborepo monorepo, all TypeScript, running on Cloudflare's free plan.

| Part | Built with |
| --- | --- |
| Web app | React 19, Vite, TanStack Router and Query, Tailwind CSS 4, shadcn/ui on Base UI |
| API | Hono on a Cloudflare Worker, Drizzle ORM, D1 (SQLite), Better Auth |
| Shared domain | `ts-fsrs` for scheduling, Zod for the contracts between the web app and the API |
| Hosting | A gate Worker serves the web app and passes `/api/*` to the API through a service binding |
| Checks | Vitest, Playwright with axe-core, ESLint, Prettier, knip, gitleaks |
| Analytics | PostHog, cookieless |

Why each piece was picked is in [docs/architecture.md](./docs/architecture.md).

## Getting started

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
│   ├── api/           # The API: Hono on a Cloudflare Worker, Drizzle and D1.
│                      #   Migrations in drizzle/, the two starter courses in courses/
│   └── gate/          # The gate Worker: serves the web app, sets the security headers,
│                      #   asks for staging's password, passes /api/* to the API
├── packages/
│   ├── core/          # The domain, with no React: answer checking, FSRS-7 scheduling, the session reducer
│   ├── schemas/       # Zod contracts shared by the web app and the API
│   ├── ui/            # Shared components (shadcn/ui on Base UI) and the color tokens
│   ├── eslint-config/ # Shared ESLint config and LingoBlack's own lint rules
│   └── typescript-config/
├── scripts/           # Dependency updates, the advisory check, the workflow check
├── docs/              # The maintenance plan, self-hosting, and the product and architecture decisions
│   └── designs/       # The design system and the identity
├── .github/           # CI, the two deploys, the weekly dependency update, the templates
├── .cursor/           # The detailed rules and the skills for AI agents (Cursor and Claude Code share them)
├── AGENTS.md          # Where any AI agent starts: what this is, how to run it, what never to do
├── LICENSE            # MIT, for the code. NOTICE.md says what it does not cover
└── package.json       # The workspace root: Bun and Turborepo
```

## Documentation

- **[`docs/`](./docs/README.md)** holds the product and architecture decisions. Start with [architecture](./docs/architecture.md) and the [roadmap](./docs/roadmap.md).
- **[docs/self-hosting.md](./docs/self-hosting.md)** puts your own copy on your own Cloudflare account.
- **[docs/maintenance-plan.md](./docs/maintenance-plan.md)** is how the live site is run: the weekly, monthly and yearly tasks, and what to do when something breaks.
- **[`docs/designs/`](./docs/designs/README.md)** holds the design system (tokens, contrast, type, spacing, dark mode) and the identity (the mark, the ink ramp, Klopo's brief).
- **[CHANGELOG.md](./CHANGELOG.md)** is the dated record of what shipped.
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** covers branches, commits, the git hooks and the checks.
- **[AGENTS.md](./AGENTS.md)** is the same ground for an AI agent, in one page: what LingoBlack is, the commands, the conventions lint can't check, and what never to do.

## How it ships

Work goes from a feature branch to `dev`, then `stage`, then `main`, through pull requests.

| Branch | What it is | What a push does |
| --- | --- | --- |
| `dev` | Where features are combined and checked | Nothing deploys |
| `stage` | The rehearsal | Deploys to staging |
| `main` | Production | Deploys to lingoblack.com |

Every pull request runs [verify.yml](./.github/workflows/verify.yml): the checks above, an accessibility pass and the browser tests, behind one required check named `validate`. `stage` and `main` take only pull requests whose `validate` passed, so a deploy never runs code that was not checked. The two deploys ([staging.yml](./.github/workflows/staging.yml), [production.yml](./.github/workflows/production.yml)) apply database migrations, then deploy the API, then the gate Worker with the web app. [CONTRIBUTING.md](./CONTRIBUTING.md) has the details.

## What you may reuse

The code is under the [MIT License](./LICENSE): use it, change it and ship it, as long as the copyright notice stays. The license covers the code only. The name LingoBlack, the black diamond mark, Klopo, the mnemonic pictures and the documents are not under it, and two parts have a license of their own: the two starter courses are CC BY 4.0, as each course file says, and the [meaning pictures](./apps/web/public/meaning-pictures/README.md) are Google's Noto Emoji, under Apache 2.0. [NOTICE.md](./NOTICE.md) has the full list.

## Author

Hi! 👋 I'm **Phillip Cantu**. Reach me on:

- **[X @relentlessphil](https://x.com/relentlessphil)**
- **[LinkedIn](https://linkedin.com/in/phillipcantu)**
