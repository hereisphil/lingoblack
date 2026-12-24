# CLAUDE.md

Claude Code reads this file. What the project is, how to run it and what never to do are in `AGENTS.md`, which every agent reads. It is imported here, not repeated.

@AGENTS.md

## The detailed rules

The rules live in `.cursor/rules/` so Cursor and Claude Code share one source. Claude Code loads them through these imports. Edit the `.mdc` files there, not copies here.

How the project is written, for everyone:

@.cursor/rules/lingoblack-stack.mdc
@.cursor/rules/architecture-guardrails.mdc
@.cursor/rules/product-ux.mdc
@.cursor/rules/ui-design.mdc
@.cursor/rules/react-state.mdc
@.cursor/rules/i18n-foundations.mdc
@.cursor/rules/shadcn-components.mdc
@.cursor/rules/browser-verification.mdc
@.cursor/rules/git-workflow.mdc
@.cursor/rules/commit-messages.mdc
@.cursor/rules/untrusted-text.mdc

How the owner works, in his own checkout:

@.cursor/rules/owner-workflow.mdc

## Claude Code notes

- Paths in the rules (`docs/…`, `apps/web/…`, `packages/…`) are relative to the repository root.
- `.claude/skills` links to `.cursor/skills`, so `/issue`, `/pr`, `/pr-watch` and `/pr-merge` work in both tools. `pr-conventions/reference.md` is shared reference for the PR skills, not a skill of its own.
- When a rule file is added to `.cursor/rules/`, add an `@` import for it above, in the group it belongs to. Cursor picks it up by itself.
