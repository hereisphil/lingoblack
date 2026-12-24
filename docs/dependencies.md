# Dependencies

**Related:** [dx-tooling.md](./dx-tooling.md) · [roadmap.md](./roadmap.md) · issue #148

How LingoBlack keeps its packages current, and which upgrades are on hold and why.

---

## How versions are chosen

| Piece | What it decides |
| --- | --- |
| `package.json` ranges (`^`, `~`, a bare major) | Which versions a package may move to. Keep each range's style when you edit it |
| `bun.lock` | The exact versions installed, locally and in CI (`bun install --frozen-lockfile`) |
| `bunfig.toml` `exact = true` | `bun add` saves an exact pin. That is why some packages are pinned: it records how they were added, not a decision to hold them |
| `bunfig.toml` `minimumReleaseAge` | Bun skips any release younger than 3 days, a buffer against a compromised or broken publish. `bun outdated` marks those rows with `*` |
| `package.json` `trustedDependencies` | The only packages whose install scripts run: `lefthook`, whose script repeats our own `prepare`. It replaces Bun's built-in allow-list (#183). A new package whose install script matters goes here on purpose, after reading the script. `bun install --verbose` prints a `[Scripts] Starting scripts for` line for each one that runs (`bun pm untrusted` said 0 skipped even when `workerd`'s was) |

---

## Weekly update (automatic)

[`.github/workflows/dependency-update.yml`](../.github/workflows/dependency-update.yml) runs every Monday at 13:00 UTC, and on demand from the Actions tab. It runs `bun run deps:update` on a fresh `dev` and opens or refreshes one PR, **[DX] Weekly dependency update**, from `dx-weekly_dependency_update` into `dev`.

`bun run deps:update` ([`scripts/update-deps.sh`](../scripts/update-deps.sh)):

1. Runs `bun update` in the root and every workspace (it only touches the one it runs in).
2. Restores every `package.json`, because `exact = true` makes `bun update` rewrite ranges as pins. The lockfile keeps the new versions.
3. Leaves one `playwright-core` in `bun.lock`, runs `bun install`, then writes the new image's digest to `scripts/playwright-image.digest` when Playwright moved ([Playwright and the CI image](#playwright-and-the-ci-image)).
4. Regenerates both `worker-configuration.d.ts` files (`bun run cf-typegen`), since a new wrangler brings new runtime types.
5. Prints the direct bumps by comparing lockfiles. Bun's own output leaves some out.

It never crosses a major version or moves an exact pin. Those stay manual (below).

**Setup it needs:**

- "Allow GitHub Actions to create and approve pull requests" in Settings → Actions → General. Without it the PR step fails with a 403.
- The workflow on `main`. GitHub runs schedules from the default branch only.

**Two jobs, and only one can write** (#183). The update runs code nobody has reviewed yet: the new `wrangler` runs in `wrangler types`, the new `lefthook` in `bun install`'s `prepare` script. So that job, `update`, gets a read-only token and a checkout that keeps no credentials, and Bun's binary isn't cached, because the deploys could restore a cache saved on `main`. It hands the changed files (`bun.lock`, the two `worker-configuration.d.ts` files, and `scripts/playwright-image.digest` when Playwright moved) and the bump list to the second job as an artifact. `publish` holds `contents`, `pull-requests` and `actions: write`, and runs no bun, no repository script and no git hook: it checks nothing out. It accepts only those five files, as plain files, the digest only as one line of a tag and a sha256, and only a starting commit that is on `dev`, then makes the commit and the PR through GitHub's API. The "Write Jobs Run No Package Code" step in `verify.yml` keeps it that way.

**Signed commits.** `stage` and `main` take signed commits only, admins included, and a plain `git commit` in a workflow is unsigned: one blocked the promotion in #277. So the job never commits with git. GitHub makes the commit through its API (`createCommitOnBranch`), which signs it, on a scratch branch cut from `dev`. The job checks the signature, then moves `dx-weekly_dependency_update` to that commit in one step and deletes the scratch branch. If GitHub didn't sign it, the job fails and the update branch is left alone. (Resetting the update branch to `dev` first would put the open PR's head inside `dev`, and GitHub would mark the PR as merged.)

**Its own pull request, exactly** (#400). The job looks its pull request up through GitHub's REST route, by the owner and the branch together, with `dev` as the base, and checks the answer again before using it. So it refreshes only a pull request from this repository's own `dx-weekly_dependency_update`, and opens one when none matches. A branch name alone was the earlier lookup. [`scripts/check-dependency-publish.ts`](../scripts/check-dependency-publish.ts) runs the real step against a stand-in for `gh`, with unrelated pull requests in the list. It is part of `bun run check:workflows`, so CI runs it.

**CI on the PR.** PRs and pushes made with `GITHUB_TOKEN` don't fire `pull_request` workflows, so the job starts `verify.yml` on its branch with `workflow_dispatch`. The `validate` result shows on the PR as usual.

**Reviewing it:**

- Merge it once `validate` is green, before the next Monday. Each run rebuilds the branch from `dev` and moves it to the new commit, which drops any commit added to it by hand. A commit you add must be signed too, or the next promotion stops on it.
- Read the release notes for anything that touches studying, saving reviews or the API.
- If Prettier or the router plugin changed their output, `validate` fails on format. Run `bun run format` (and `bun run build` for `routeTree.gen.ts`) on the branch and commit.

---

## GitHub Actions

Every `uses:` in `.github/workflows/` names a full commit SHA, with the release it came from in a trailing comment:

```yaml
uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
```

A tag such as `v4` can be moved to point at other code, so a hijacked action would run inside CI, including the deploys that hold `CLOUDFLARE_API_TOKEN`. A commit SHA can't move (#171). The "Actions Pinned to SHAs" step in [`verify.yml`](../.github/workflows/verify.yml) fails a PR that uses an action by tag or branch. Local `./` actions and `docker://` images are exempt.

**Keeping them current.** [`.github/dependabot.yml`](../.github/dependabot.yml) checks for newer releases every Monday at 13:00 UTC and opens PRs into `dev`, labelled `dx`, that move the SHA and its comment together. Minor and patch releases share one PR. Each new major gets its own, since it can change an action's inputs or the Node it runs on. It covers GitHub Actions only: `bun.lock` stays with the weekly update above. Like that workflow, it starts once the file is on `main`, because Dependabot reads its config from the default branch.

**Reviewing a Dependabot PR.** Read the action's release notes for changed inputs or a new Node runtime, and merge once `validate` is green.

**Adding an action.** Pin the commit its release tag points at, never the tag:

```bash
git ls-remote --tags https://github.com/actions/checkout.git 'refs/tags/v4*'
```

When a tag also has a `^{}` line, use that SHA: it is the commit an annotated tag points to. Write the exact release in the comment (`# v4.4.0`, not `# v4`), so Dependabot and readers know what the SHA is.

---

## Advisories

`bun run deps:audit` ([`scripts/audit.ts`](../scripts/audit.ts)) runs `bun audit` and sorts each advisory by whether its package **ships**: reached from the run-time `dependencies` of `apps/web` or `apps/api`, through workspace packages, their dependencies and required peers, at a version the advisory covers. Optional peers don't count: `better-auth` lists `vitest` and `drizzle-kit`, which are installed for other reasons.

- **A high or critical advisory in a package that ships fails CI** (the "Dependency Advisories" step in `verify.yml`, #183).
- Everything else is listed in the log, with one warning. On 2026-12-09 that was 54 advisories, all in build and dev tools (wrangler's `undici`, the shadcn CLI's `fast-uri` and `ip-address`, eslint's `cross-spawn`), none in the 65 packages that ship. The weekly update moves most of them. A dev tool never reaches a learner, but it does run on this machine and in CI, so a serious one is still worth a manual update.

When it fails, move the package to a fixed version: `bun update <name>` if its range allows one, or an `overrides` entry in the root `package.json` for a transitive dependency. If the advisory can't apply to LingoBlack, add its URL to `accepted` in `scripts/audit.ts`, with the reason and a date to look again.

---

## Manual updates

### In range, now

From the repository root:

```bash
bun run deps:update
```

It refuses to run with uncommitted `package.json` or `bun.lock` changes, since step 2 restores those files. Then run the same gate as CI: `format:check`, `typecheck`, `lint`, `test`, `knip`, `build`, and in `apps/web` both `bun run test:a11y` and `bun run test:e2e` (or `bun run test:browser` for both).

**Playwright after a lockfile change.** The first run re-optimizes Vite's dependencies, and on that cold start the retry-timing tests in `api-sync.spec.ts` can fail. Run the suite again before blaming the upgrade. Don't edit `vite.config.ts` mid-run either: Vite restarts its server.

### Playwright and the CI image

The `axe` and `e2e` jobs in [`verify.yml`](../.github/workflows/verify.yml) run inside Microsoft's Playwright image, `mcr.microsoft.com/playwright:v<version>-noble`. It comes with Chromium, its system libraries and the CJK fonts `pseudo.spec.ts` needs, so those jobs install no Ubuntu packages and download no browser. Before #264, each job ran `playwright install --with-deps chromium`, about 35 MB from Ubuntu's mirror, and a slow mirror could stall it past the job's 15 minutes.

**The version rule.** Each Playwright release expects its own browser build, so the image must match the Playwright in `bun.lock`. Nobody writes the tag by hand. The `playwright image` job runs [`scripts/playwright-image.sh`](../scripts/playwright-image.sh), which reads the version from `bun.lock`, and the browser jobs run in the image it prints. Bumping `@playwright/test`, by hand or through `bun run deps:update`, moves the image with it. (The weekly update couldn't edit a tag in `verify.yml`: it pushes with `GITHUB_TOKEN`, which GitHub doesn't allow to change workflow files.)

**The digest rule** (#401). A tag can be moved to another image, so the image is named by tag and digest: `mcr.microsoft.com/playwright:v<version>-noble@sha256:<digest>`. [`scripts/playwright-image.digest`](../scripts/playwright-image.digest) holds one line, the tag and the digest of its image index, which covers every platform. `playwright-image.sh` prints the image only when that line names the tag `bun.lock` asks for. `bash scripts/playwright-image.sh --pin` asks Microsoft's registry for a new tag's digest and writes the line, and leaves a line that already names the tag alone, so a digest never moves by itself. `bun run deps:update` runs it, and the weekly pull request carries the new line for review. To check a line by hand, compare it with `docker buildx imagetools inspect mcr.microsoft.com/playwright:v<version>-noble`. Rejected: pinning by hand in `verify.yml`, which the weekly update can't edit, and trusting the tag, since the jobs hold only a read token but still build what the browser tests judge.

The `playwright image` job fails, naming what to change, when:

- `bun.lock` holds two Playwright versions (`@playwright/test`, `playwright`, `playwright-core`). `bun run deps:update` prevents the one known case (below). For any other, find which package holds the other one with `grep -n '"playwright' bun.lock`.
- `scripts/playwright-image.digest` has no line for the version. Run `bash scripts/playwright-image.sh --pin` and commit the file. A bump made by `bun run deps:update` already did.
- Microsoft hasn't published an image for the version yet. It ships one with each release, and `minimumReleaseAge` keeps us 3 days behind, so this should be rare. Hold `@playwright/test` at the last version that has an image, or re-run later.

**One `playwright-core`.** `bun update` can leave two. `@playwright/test` and `playwright` pin their exact release, but `@axe-core/playwright` asks only for `playwright-core >= 1.0.0`, so the shared copy can stay a release behind while the new one lands beside it as `playwright/playwright-core`. That stopped the weekly update of 2026-12-21 before the browser tests (#351). So `deps:update` runs [`scripts/playwright-one-version.sh`](../scripts/playwright-one-version.sh) before its `bun install`: when `bun.lock` has a `playwright/playwright-core` entry, the script moves that entry to the shared `playwright-core` line and removes the nested one. A lockfile with no such entry is not written at all. `bun install` then checks the edited lockfile against every `package.json`, and `playwright-image.sh` runs last, so an update that still holds two versions stops there and names them.

The script adds no version of its own. It only promotes the one Bun already chose for `playwright`, so `minimumReleaseAge` holds as before. Rejected:

- `bun update playwright-core` in `apps/web`, then restoring `package.json`. It gives the same lockfile today, but it adds a dependency for a moment and takes the newest `playwright-core`, not the one `playwright` pins.
- An `overrides` entry in the root `package.json`. It would need a new version written by hand with every Playwright release.
- Letting `playwright-image.sh` accept two versions. One image fits one version.

**Inside the image.** It has Node and git but no `unzip`, which `oven-sh/setup-bun` needs, so these jobs install Bun with `npm install --global --allow-scripts=bun bun@<version>` (npm skips a global package's install script unless it's allowed). The container runs as root while the checkout belongs to the runner's user, so a step adds the workspace to git's `safe.directory`; without it, lefthook's install in `bun install` fails with "dubious ownership". `setup-node` still runs, so `.nvmrc` picks Node there as everywhere else. When you bump Bun, change it in every job of `verify.yml`, this `npm install` line included.

**Timeouts.** Every step that downloads something (checkout, Node, Bun, `bun install`) has its own `timeout-minutes`, a few times its usual length. A slow source then fails that one step in minutes and the log names it. Re-run the job. Pulling the image happens before the first step, so it can't carry a timeout of its own.

**Locally** nothing changes: `bun run playwright install chromium` in `apps/web` gets the browser, and `bash scripts/playwright-image.sh` prints the image CI will use.

### The lockfile

`bun install --frozen-lockfile` installs exactly what `bun.lock` says, and a lockfile entry can name a tarball URL or a git commit as easily as a registry release. So `bun run check:lockfile` ([`scripts/check-lockfile.ts`](../scripts/check-lockfile.ts), #401) reads every entry under `packages`: each is a workspace of this repository, or `["name@version", "", {…}, "sha512-…"]`, where the empty second field is the default registry. CI runs it in `verify.yml` before the install. A dependency from git or a URL would need a reason and a change to that script.

### gitleaks

gitleaks is a Go binary, not an npm package, so neither `bun.lock` nor Dependabot covers it. [`scripts/gitleaks.sh`](../scripts/gitleaks.sh) pins it: one version, and the SHA-256 of each platform's release archive. It uses a `gitleaks` on `PATH` if that is exactly the pinned version (Homebrew's, say). Otherwise it downloads the release once into `node_modules/.cache/gitleaks/`, refuses it if the checksum differs, and runs it. CI always downloads. On Windows outside WSL it prints a notice and skips, and CI still scans.

**Moving the pin.** Read the [release notes](https://github.com/gitleaks/gitleaks/releases) for changed rules or flags. Then put the new version and the four digests in the script. GitHub's API lists each archive's digest, so nothing needs downloading by hand:

```bash
gh api repos/gitleaks/gitleaks/releases/tags/v<version> \
  --jq '.assets[] | select(.name | test("(darwin|linux)_(x64|arm64)\\.tar\\.gz$")) | "\(.name) \(.digest)"'
```

Run `bun run secrets`. A new rule can flag something old: handle it as [security.md](./security.md#secrets-in-the-repository) says, never by loosening `.gitleaks.toml`.

### A major version or an exact pin

One package per commit, so each can be reverted alone.

1. Read the changelog from the current version to the target. Search the code for any API it changes.
2. Edit the range by hand in every workspace that lists the package, keeping its style (`"24"` → `"26"`, `"^24"` → `"^26"`, an exact pin stays exact). Then `bun install`.
3. Check peer ranges: `grep -o '"<package>@<version>"[^]]*' bun.lock`.
4. Run the full gate above. Commit with `[DX]` and the issue it advances.

`@types/node` follows the Node major in `.nvmrc`. Move them together.

---

## Deliberate holds

`bun outdated -r` should list only these, plus `*` rows that are simply too new.

| Package | Held at | Why | Revisit when |
| --- | --- | --- | --- |
| `typescript` | 6.0.3 (`~6`) | `typescript-eslint` peers on `typescript >=4.8.4 <6.1.0`, canary included (checked at 8.72.2 and 8.72.3-alpha.8). TypeScript 7 ships its compiler API only under `unstable/*`, and type-aware lint rules need it | `typescript-eslint` accepts 7 in its peer range |
| `drizzle-orm`, `drizzle-kit` | 0.45.4, 0.31.11 (exact) | 1.0 is still a release candidate. `drizzle-kit` writes the migrations that the "Migrations Match Schema" CI step diffs, so a bump can change generated SQL | 1.0 is stable. Move both together, then run `bun run db:generate` in `apps/api` and read any new migration (`apps/api/README.md`, table rebuilds) |

Exact pins that are current, not held: `hono`, `@tanstack/react-query`. Bump them on purpose, as above.
