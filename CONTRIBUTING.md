# Contributing to LingoBlack

Bug reports, fixes and improvements are welcome. LingoBlack is one person's product, so the owner reviews every pull request and decides what fits [the plan](./docs/roadmap.md#the-plan). This page is how to make that quick: setting up, opening a good issue, and opening a pull request that passes the checks.

The same conventions are written as rules for AI agents in [`.cursor/rules/`](./.cursor/rules/), which Cursor and Claude Code both read. If you use an agent, point it there. When this page and a rule disagree, the rule is what is enforced day to day, and this page needs fixing.

## Set up

Follow [Getting started](./README.md#getting-started) in the README: Bun 1.3 or newer, Node.js 26, then `bun install`, the local secrets, the local database and an invite code. Nothing needs a Cloudflare account.

`bun install` also installs the git hooks, which lint, format and scan for secrets before each commit, and run the checks before each push ([Git hooks](#git-hooks)).

Before you change an area, read its page in [`docs/`](./docs/README.md). Those pages say why things are the way they are, and what was tried and rejected.

## Open a good issue

- **Search first,** open and closed. A closed issue often says why something is the way it is.
- **Pick a template:** [Bug](./.github/ISSUE_TEMPLATE/bug.md) or [Feature or task](./.github/ISSUE_TEMPLATE/task.md).
- **Title it `[Area] What happens, in one line`,** for example `[web:session] The answer field loses focus after Undo`.
- **One problem for each issue.** For a bug: what happens, what should happen, the steps, and where (the address, the browser and device, and production, staging or local). A screenshot helps.
- **A security problem never goes in an issue.** Report it privately, as [SECURITY.md](./SECURITY.md) says.

## Open a pull request

1. **Fork the repository, and branch from `dev`:** `git checkout -b {issue#}-{type}-{slug}`, for example `123-web-session_focus_after_undo`. The type is a short area tag, and the slug is a snake_case summary.
2. **Keep it to one change.** A fix and an unrelated cleanup are two pull requests.
3. **Sign your commits.** `stage` and `main` accept only signed commits, and an unsigned commit on `dev` blocks the next release. GitHub explains [signing with SSH or GPG](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification). Then `git config commit.gpgsign true`.
4. **Write the commit messages this way:**

   Lead with a bracketed area tag, then say what changed and why:

   ```
   [web:auth] The sign-in form keeps the email after a wrong password.

   Refs #108
   ```

   Common tags are `[web]`, `[web:marketing]`, `[web:auth]`, `[api]`, `[core]`, `[schemas]`, `[ui]`, `[content]`, `[docs]` and `[DX]`. The full list and the examples are in [`commit-messages.mdc`](./.cursor/rules/commit-messages.mdc).

5. **Run the checks before you push.** The pre-push hook runs most of them. The rest:

   ```bash
   bun run format:check
   bun run build
   cd apps/web && bun run test:browser   # Playwright: the browser tests and the accessibility pass
   ```

6. **Open the pull request into `dev`,** not `main`. Fill in the [template](./.github/PULL_REQUEST_TEMPLATE.md): a Summary, a Test plan, and `Refs #N` for the issue. Never `Closes` or `Fixes`: the issue closes when the work reaches `stage`.
7. **Wait for `validate`.** It is the one check that must pass ([Checks in CI](#checks-in-ci)). On a first pull request from a fork, GitHub holds the checks until the owner approves them.

**What makes a review quick:**

- A test for the behavior you changed. [Tests](#tests) says where each kind lives.
- The doc in `docs/` updated in the same pull request, when your change touches a decision there.
- User-facing text that follows [the copy rules](./.cursor/rules/ui-design.mdc): plain words, no em dashes, and copy kept in a `messages` object ([i18n.md](./docs/i18n.md)). Lint catches most of it.
- Screenshots for a visual change, in light and dark, on a phone and a computer.

## What you agree to

By opening a pull request you confirm that you wrote the change, or have the right to send it.

The code is under the [MIT License](./LICENSE), and a pull request is offered under the same license, the way [GitHub's Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) (section D.6) treat contributions to a licensed repository. There is no contributor agreement to sign. You keep the copyright in what you wrote.

MIT was chosen because the code is meant to be read, learned from and reused, and because it is what a visitor expects from a public repository ([#335](https://github.com/hereisphil/lingoblack/issues/335)). The license covers the code only. The name LingoBlack, the black diamond mark, Klopo, the course content and the documents are not under it: [NOTICE.md](./NOTICE.md) says what each is under.

## Reference

### Scripts

Run these at the repository root.

| Script | What it does |
| --- | --- |
| `bun run dev` | Starts the web app (`:5173`) and the API (`:8787`) with Turbo. The web app proxies `/api/*` to the API ([`apps/api/README.md`](./apps/api/README.md)), and answers on this computer only |
| `bun run dev:lan` in `apps/web` | Opens the web app to your network, for trying it on a phone on the same Wi-Fi. Anyone on that network can reach it, so use a network you trust |
| `bun run lint` | ESLint in every workspace |
| `bun run format` / `format:check` | Prettier, write or check |
| `bun run typecheck` | TypeScript in every workspace, the gate Worker in `apps/gate` included |
| `bun run test` | Vitest in every workspace |
| `bun run knip` | Unused dependencies, exports and files |
| `bun run build` | The production build |
| `bun run preview:web` | Serves the production build of the web app |
| `bun run deps:update` | Moves every dependency to the newest release its range allows (the lockfile and the Worker types only). It also runs weekly and opens a pull request ([docs/dependencies.md](./docs/dependencies.md)) |
| `bun run deps:audit` | Fails on a high or critical advisory in a package the web app or the API ships |
| `bun run cf-typegen` | Regenerates both `worker-configuration.d.ts` files with `wrangler types`. Run it after editing a `wrangler.jsonc` or upgrading Wrangler, and commit the result |
| `bun run headers:write` | Rewrites `apps/web/public/_headers` from `apps/gate/src/security-headers.ts`, after a security header changes |
| `bun run check:workflows` | Checks that no GitHub Actions job that can write also runs package code, and that no job beside a deploy secret runs a build |
| `bun run check:lockfile` | Checks that every `bun.lock` entry is a workspace or a registry package with a sha512 hash |
| `bun run test:workflows` | Runs the tests of those two checks |

In `apps/web`, `bun run test:a11y` runs the accessibility pass and `bun run test:e2e` runs the browser tests, both with Playwright. In `apps/api`, the `db:*` scripts create, migrate and seed the local database and import courses.

### Git hooks

[`lefthook.yml`](./lefthook.yml) defines them, and `bun install` installs them.

| Hook | What runs |
| --- | --- |
| **pre-commit** | ESLint with `--fix` on the staged files of `apps/web`, `apps/api`, `packages/ui` and `packages/core`, each from its own workspace so its config resolves. `apps/gate` has no ESLint config (#334). Then Prettier on the staged files, and the fixes are staged again. Last, [gitleaks](./docs/security.md#secrets-in-the-repository) scans what is about to be committed for secrets |
| **pre-push** | `typecheck`, `lint`, `knip` and `test`, in parallel |

To skip them on purpose for one command:

```bash
LEFTHOOK=0 git commit -m "..."
```

To install them again after a fresh clone:

```bash
bun run lefthook install
```

### Checks in CI

Every pull request into `dev`, `stage` or `main` runs [verify.yml](./.github/workflows/verify.yml). Its jobs are `checks` (the workflow check, the lockfile check, format, stale Worker types, typecheck, lint, tests, migrations that match the schema, knip, advisories, the build and a dry-run deploy of all four Workers), `secrets` (gitleaks over the whole history), `axe`, and `e2e` in four shards. The last job, `validate`, passes only when all of them did, and it is the one check the protected branches require.

Other workflows:

| Workflow | When | What |
| --- | --- | --- |
| [staging.yml](./.github/workflows/staging.yml) | A push to `stage` | Migrates the staging database, deploys the API, then the gate Worker with the web app |
| [production.yml](./.github/workflows/production.yml) | A push to `main` | The same, for production. Then it tells IndexNow which pages changed ([seo.md](./docs/seo.md#stage-4-tell-the-search-engines-needs-the-owner-and-best-after-the-domain)) |
| [dependency-update.yml](./.github/workflows/dependency-update.yml) | Mondays, 13:00 UTC | Opens or refreshes one pull request with in-range dependency updates |
| [close-finished-issues.yml](./.github/workflows/close-finished-issues.yml) | A pull request merges into `stage` | Closes each issue its commits name with `Refs #N`, once every box in it is checked. It reads commit messages only, never a pull request's title or body |
| [delete-merged-branch.yml](./.github/workflows/delete-merged-branch.yml) | A pull request merges | Deletes the feature branch |

### Tests

[`packages/core`](./packages/core) covers the domain logic and the session reducer. [`apps/api`](./apps/api) tests its routes with Hono's `app.request()` against a local D1, with no server running, and checks that `@workspace/schemas` and `@workspace/core` agree. [`packages/schemas`](./packages/schemas) tests its validation rules, and [`packages/ui`](./packages/ui) tests the color tokens against the contrast floors. The gate Worker's tests are in [`apps/gate/src/`](./apps/gate/src). Marketing pages and route components are covered by the browser tests, not unit tests.

### Adding a shadcn/ui component

Copy it in by hand, never with the shadcn CLI: the registry makes every component depend on an unrelated npm package named `cn`. Open the component's page under Base UI, choose **Installation → Manual**, paste it into `packages/ui/src/components/`, and import `cn` from `@workspace/ui/lib/utils`. Lint refuses an import from `cn`. Components are imported like this:

```tsx
import { Button } from "@workspace/ui/components/button"
```

[`shadcn-components.mdc`](./.cursor/rules/shadcn-components.mdc) has the rest: what to adapt, and what to keep out.

### Dependencies

`bunfig.toml` saves exact versions and refuses any release younger than three days. Majors and exact pins move by hand, each with a reason. [docs/dependencies.md](./docs/dependencies.md) explains the weekly update, the holds and how the GitHub Actions are pinned.

## The owner's routine

How the owner works day to day. A contributor needs none of it: a pull request into `dev` is enough.

| Branch | Purpose |
| --- | --- |
| `main` | Production. Takes only pull requests from `stage` |
| `stage` | The rehearsal before production. Takes only pull requests from `dev` |
| `dev` | Where features are combined and checked |

- Branch protection makes `stage` and `main` take pull requests only. Which branch a pull request comes from is the owner's check when merging: no workflow refuses another source, since `main` is merged back into `stage` now and then.
- A release is two more pull requests: `dev` into `stage`, then `stage` into `main`. Every merge is a merge commit: squash is off, so the three branches keep the same history.
- A change that touches only documentation (Markdown and rule files, with no code, config or workflows) is committed straight to `dev`.
- Several issues done in one go share a batch branch. Each issue gets its own pull request into `batch-…`, with `verify.yml` started by hand on its branch, and one pull request then takes the batch into `dev`.
- Issues have no milestones. Each has a type (Bug, Feature or Task), labels for its area, and `up-next` or `backlog` for when.
- When a commit finishes a task on an issue, that box is checked on the issue. An issue closes when its work reaches `stage` and every box is checked.
- A deploy is skipped when the pushed commit's message contains `[skip deploy]`, and when the push changes only `docs/`, Markdown at the root, `.cursor/` or `.claude/`.
- Running the live site, backups and releases included, is in [docs/maintenance-plan.md](./docs/maintenance-plan.md).

## Security

Report a vulnerability privately, as [SECURITY.md](./SECURITY.md) says, not in a public issue.
