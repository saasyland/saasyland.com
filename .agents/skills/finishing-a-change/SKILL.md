---
name: finishing-a-change
description: Runs SaaSy Land's definition of done in order, from the checks to a queued pull request with its changelog entry. Use before saying a change is done, and before pushing, opening or updating a pull request.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Commands" and "Definition of done".
- `content/docs/conventions/git-workflow.en-US.mdx` for commits, rebasing and the merge queue.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Format and lint only the files you changed: `bunx vp fmt <files>` and `bunx vp lint --fix <files>`.
- [ ] `bun run check` exits 0.
- [ ] `bun run test:coverage` exits 0, at 100% for lines, statements, functions and branches. Delete an unreachable branch rather than adding a test that pretends to reach it.
- [ ] `bun run build:test` exits 0. A change can pass the first two and still break the build.
- [ ] Pick a free port from 3020 to 3029: `lsof -nP -iTCP:<port> -sTCP:LISTEN` prints nothing. Recreate the test database with `bun run db:reset:test`, then run the browser specs your change touches: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:<port> bunx playwright test e2e/specs/<spec>.spec.ts --project=chromium`. A documentation-only change skips this step, not the build.
- [ ] Update the README, the docs in every locale and the site copy the change affects.
- [ ] Commit with a conventional message that gives the change and its technical reasons: no AI attribution, no typed emoji, no account of a conversation, and a mention of any human-review path you touched.
- [ ] Rebase onto `main` and push; push a rewritten branch with `git push --force-with-lease`.
- [ ] Open the pull request, then write `content/changelog/<number>.<locale>.mdx` in every locale as one-line bullets without a date, and push again.
- [ ] Ask for a fresh-context review of the diff, or run the `reviewing-a-change` skill when the repository has it.
- [ ] Once CI is green on the pull request, queue it with `bun scripts/enqueue-pr.ts <number>`.
- [ ] End with a report: the tests you changed and why, each check you skipped or saw fail, and anything you special-cased or left undone.

## Done when

- `bun run check`, `bun run test:coverage` and `bun run build:test` exited 0 on the commit you pushed, and so did the browser specs the change touches.
- The pull request has its changelog entry in every locale and every required check is green.
- `bun scripts/enqueue-pr.ts <number>` put it in the merge queue. Nothing else counts as done, a summary that says so included.

## Gotchas

- Browser suites of several worktrees collided on one machine until each worktree took its own trusted port; never stop or reuse a server you did not start (#269).
- The whole browser suite runs in CI and again in the merge queue, so locally you run only the specs you touch (#277).
- `bun run check` fails a pull request until its changelog entry exists, because the entry is named after the pull request number (#204).
- A new worktree had no commit hooks until the install learned to add them; bring a branch up to date by rebasing, never by merging `main` in (#256).
- Comments, escape hatches, multi-line ternaries and AI attribution in commit messages fail `bun run check` and the commit hooks; fix the cause instead of looking for a way around (#274).
- A visual test that fails on rendering alone takes CI's own `-actual` image as its baseline, and only once every retry rendered the same image.
- A change to a human-review path fails the `Human review label` check until a person adds the label; never add it yourself.

## Enforced by

- `bun run check`
- `bun run test:coverage`
- `bun run build:test`
- `vite.config.ts`
- `playwright.config.ts`
- `scripts/verify-build.ts`
- `scripts/check-content.ts`
- `scripts/verify-commit-msg.ts`
- `.vite-hooks/commit-msg`
- `scripts/enqueue-pr.ts`
- `.github/workflows/ci.yml`

## Not covered by checks

- Whether the docs, the README and the site copy say what the change now does.
- Whether the commit message and the pull request describe the change and its reasons, plainly.
- Whether the browser specs you ran are the ones the change touches.

## Docs

- `/docs/agents/skills/finishing-a-change`
