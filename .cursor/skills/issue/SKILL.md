---
name: issue
description: >-
  Begin a LingoBlack GitHub issue: pull fresh `dev`, open a correctly named feature
  branch, then implement only the first remaining task. Use when the user
  invokes /issue or /issue N (e.g. /issue 109). With no number, pick the best
  incomplete open issue by reading task checkboxes — issues stay open until
  they merge to stage.
---

# issue

Start work on one GitHub issue: land on a clean feature branch, then immediately
implement **only the first remaining unchecked task**.

## Triggers

| Invocation | Behavior |
|------------|----------|
| `/issue N` | Begin issue **N** (after confirming unfinished tasks), then do the first remaining task only. |
| `/issue` | Review open issues, pick the best unfinished one, begin it, then do the first remaining task only. |

## Repo & auth

- Repo: `hereisphil/lingoblack`
- Always unset forced tokens:

```bash
env -u GITHUB_TOKEN -u GH_TOKEN gh <command> --repo hereisphil/lingoblack
```

## Incomplete vs still-open

Issues stay **open until they merge to `stage`**. An open issue can already be
finished in `dev`. Treat an issue as **done for picking / starting** when:

1. Every checkbox under `## Tasks` (and `## Side Work`, if present) is `[x]`, **or**
2. There is no Tasks list, but every `## Done when` checkbox is `[x]`, **or**
3. A merged pull request shows the work already shipped and only board-close is pending (e.g. all tasks checked, merged PR into `dev`).

Skip those when auto-picking. If the user named one with `/issue N` and it looks finished, say so and stop — do not open a branch unless they insist.

Also skip: closed issues, issues labeled `backlog` when an `up-next` one is left, unless the user named them, and issues with no remaining actionable work.

## Pick order (`/issue` with no number)

1. List open issues labeled **`up-next`** first. The repository has no milestones: an issue's type (Bug, Feature, Task) says what kind of work it is, its labels say the area, and `up-next` or `backlog` say when.
2. Filter to **incomplete** issues (unchecked Tasks remain).
3. Prefer a Bug over a Feature or Task; then the one earliest in "The plan" in `docs/roadmap.md`; then a lower issue number that unblocks others.
4. With no `up-next` issue left, take the `backlog` issue the plan puts first, and say so.
5. State the pick in one short sentence (why this issue, what was skipped as already done).

## Begin the issue

1. Confirm working tree is clean (or only intentional local files the user knows about). If dirty with unrelated work, stop and ask.
2. `git checkout dev && git pull origin dev`
3. Name the branch `{issue#}-{type}-{slug}` per `git-workflow.mdc`:
   - **type** from title/labels: `docs`, `web`, `dx`, `ui`, `api`, `auth`, `core`, `deploy`, …
   - **slug**: short `snake_case` from the title (not the whole title)
4. `git checkout -b <branch>`
5. Move the issue to **In progress** on the [Capstone project board](https://github.com/users/hereisphil/projects/1). Do it every time, even when the issue was already started (it may sit in Todo or Review). Use the same token-free `gh` (the `hereisphil` login has the `project` scope):

   ```bash
   g() { env -u GITHUB_TOKEN -u GH_TOKEN gh "$@"; }
   ITEM=$(g project item-list 1 --owner hereisphil --limit 500 --format json \
     --jq '.items[] | select(.content.number==N and .content.repository=="hereisphil/lingoblack") | .id')
   g project item-edit --project-id PVT_kwHOC_YUkc4BZjSD --id "$ITEM" \
     --field-id PVTSSF_lAHOC_YUkc4BZjSDzhUhJqY --single-select-option-id 47fc9ee4
   ```

   Replace `N` with the issue number. The IDs are the board, its Status field, and the "In progress" option. If they stop working (the board or field was rebuilt), look them up again with `g project view 1 --owner hereisphil --format json --jq .id` and `g project field-list 1 --owner hereisphil --format json`. If `ITEM` is empty, the issue isn't on the board yet: add it with `g project item-add 1 --owner hereisphil --url <issue URL> --format json --jq .id` and use that ID. Moving a card is a reversible board edit, so run it without asking (`commit-messages.mdc`, GitHub edits).
6. Read the issue body. Identify the **first unchecked** item under `## Tasks` (skip already `[x]` items; ignore `## Done when` for sequencing).
7. Briefly state Goal, which task is first, and what remains after it — then **immediately begin implementing that first task only**. Stop when that task is done (or blocked); do not continue to the next task in the same turn unless the user asks.

## Report

- Issue number, title, URL
- Type and labels
- Branch name
- Board status (moved to In progress)
- First task started (and remaining unchecked tasks)
- If auto-picked: one line on why, plus any open-but-complete issues skipped

## Do not

- Commit, push, or open a PR as part of this skill (unless the user separately asks).
- Implement more than the first remaining task in one `/issue` run.
- Start on a stale `dev` without pulling.
- Reuse an unrelated existing feature branch.
- Pick a completed-but-still-open issue when `/issue` has no number.
- Close the issue (board closes on `stage` merge).
- Use `Closes` / `Fixes` language while starting work.
