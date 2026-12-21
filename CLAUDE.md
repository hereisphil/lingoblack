# LingoBlack — Claude Code instructions

The rules for this project live in `.cursor/rules/` so Cursor and Claude Code share one source of truth. Edit the `.mdc` files there, not copies here. Each one is always-on: follow all of them.

@.cursor/rules/lingoblack-stack.mdc
@.cursor/rules/architecture-guardrails.mdc
@.cursor/rules/product-ux.mdc
@.cursor/rules/ui-design.mdc
@.cursor/rules/react-state.mdc
@.cursor/rules/i18n-foundations.mdc
@.cursor/rules/git-workflow.mdc
@.cursor/rules/commit-messages.mdc
@.cursor/rules/no-auto-commit.mdc
@.cursor/rules/browser-verification.mdc
@.cursor/rules/shadcn-components.mdc

## Skills

`.claude/skills` links to `.cursor/skills`, so `/issue`, `/pr`, `/pr-watch`, and `/pr-merge` work in both tools. `pr-conventions/reference.md` is shared reference for the PR skills, not a skill of its own.

## Claude Code notes

- Paths in the rules (`docs/…`, `apps/web/…`, `packages/…`) are relative to the repository root, which is the monorepo. Until #336 it sat in `dev/lingoblack/`, and the repository was named `2606-WDV349-CantuPhillip`.
- `docs/` holds the product and architecture decisions, with the designs in `docs/designs/`. The Full Sail course material (proposal, tech stack, research notes, the PDF deliverables) was removed after the course and is kept at the git tag `capstone-final`, in `docs/capstone/`. The changelog is `CHANGELOG.md` at the root.
- When a new rule file is added to `.cursor/rules/`, add an `@` import for it above.
- The product is LingoBlack, with Klopo the blacksmith as mascot. It was called Memli until #215. `docs/rebranding/decision.md` holds the decision and how the move was done, live on `lingoblack.com` since 2026-11-29. Write the names as `docs/rebranding/decision.md` says.
