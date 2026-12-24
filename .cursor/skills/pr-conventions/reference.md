# LingoBlack PR conventions

Shared by the `pr`, `pr-watch`, and `pr-merge` skills. Read this before opening or merging a PR.

These skills are the owner's own workflow (`owner-workflow.mdc`): they assume push access to `hereisphil/lingoblack`. A contributor's path is in `CONTRIBUTING.md`.

## Repo & auth

- Repo: `hereisphil/lingoblack`
- Always unset forced tokens so `gh` uses the `hereisphil` login:

```bash
env -u GITHUB_TOKEN -u GH_TOKEN gh <command> --repo hereisphil/lingoblack
```

## Branch flow

| PR | Base ← head | Issue link keyword | Effect on issues |
|----|-------------|--------------------|------------------|
| Feature | `dev` ← feature branch | `Refs #N` | None |
| Promote | `stage` ← `dev` | (none; read from the commits) | **Issues close** once every box is checked (`close-finished-issues.yml`) |
| Release | `main` ← `stage` | (none) | None |

Default for these skills: **feature → `dev`**. Do not open or merge a `dev → stage` or `stage → main` promotion unless the user explicitly asks for a promotion.

## Before opening

1. Confirm the user asked to open/push a PR (`owner-workflow.mdc`).
2. Working tree clean (or only intentional uncommitted files the user knows about).
3. Branch pushed: `git push -u origin HEAD` if needed.
4. Base is `dev` unless the user names another base.

## PR title & body

Title: short summary matching the change (prefer the `[area]` style from `commit-messages.mdc` when it fits).

Body (HEREDOC):

```markdown
## Summary
- <1–3 bullets of what / why>

## Test plan
- [ ] <checks the reviewer or CI should cover>

Refs #N
```

Rules:

- Use `Refs #N` (any case; optional colon). **Never** `Closes` / `Fixes` / `Resolves` on PRs into `dev` — that would skip Staging review when GitHub auto-closes on `main`.
- Link every issue the PR advances, in the PR and in a commit's body. `close-finished-issues.yml` reads these keywords in the commit messages only, so an issue named only in a PR's title or body stays open (#401).

## CI

Required check context: **`validate`** (workflow `CI Verification` / `verify.yml`).

Watch with:

```bash
env -u GITHUB_TOKEN -u GH_TOKEN gh pr checks <number> --repo hereisphil/lingoblack --watch
```

Or poll `gh pr view <n> --json statusCheckRollup,state,mergeable,url` until `validate` is success or failure.

## Merge (feature → `dev` only)

Only when:

1. User invoked `pr-merge` (or clearly asked to merge if CI is green).
2. `validate` succeeded.
3. PR is mergeable (no blocking conflicts).
4. Base is `dev` (refuse silent promotion merges).
5. The head is still the commit that was reviewed and that `validate` ran on (#401).
6. The PR is from this repository, or the user named a fork's PR by number.

This repo allows merge commits only. Squash and rebase are disabled in the GitHub settings.

```bash
env -u GITHUB_TOKEN -u GH_TOKEN gh pr merge <number> --repo hereisphil/lingoblack --merge --match-head-commit <reviewed SHA>
```

`--match-head-commit` makes GitHub refuse the merge if anyone pushed after the review. Do not pass `--squash` or `--rebase`. Do not `--admin` or skip checks.

## Report back

Always return: PR URL, base←head, linked `Refs #N`, CI result (pending / pass / fail + job URL if failed), and merge result if applicable.
