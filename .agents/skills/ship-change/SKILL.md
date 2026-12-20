---
name: ship-change
description: Ships a finished SaaSy Land change with the done checks, a conventional commit, the pull request, its changelog entry, green CI and the merge queue. Use before saying a change is done, or pushing, opening or queueing a pull request.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Commands" and "Definition of done".
- `content/docs/conventions/git-workflow.en-US.mdx` for commits, rebasing and the merge queue.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Format and lint only the files you changed: `bunx vp fmt <files>` and `bunx vp lint --fix <files>`, which the agent hook already runs after each edit in Claude Code.
- [ ] Run `bun run check`, `bun run test:coverage` and `bun run build:test`, in that order, then the browser specs the change touches with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029, which also resets the test database and builds the test Worker. A documentation-only change skips the specs, not the build.
- [ ] Commit with a conventional message that gives the change and its technical reasons: no AI attribution, no typed emoji, no account of a conversation, and a note when the change touches a path under human review.
- [ ] Rebase onto `main`, never merge it in, and push a rewritten branch with `git push --force-with-lease`.
- [ ] Open the pull request with what the change must do, the flows it adds or changes and how it was checked.
- [ ] Once the pull request has its number, write `content/changelog/<number>.<locale>.mdx` in all nine locales and push again; `bun run check` fails the pull request until then.
- [ ] Ask for a fresh review of the diff with the `review-change` skill.
- [ ] When the change touches a human-review path, wait for a person to add the `human-review-approved` label; never add it yourself.
- [ ] Once CI is green on the head commit, queue the pull request with `bun scripts/enqueue-pr.ts <number>`; never merge by hand.
- [ ] Once it is merged, or closed because another pull request replaced it, delete its worktree and its local and remote branch in the same step.
- [ ] End with a report: the tests you changed and why, the checks you skipped or saw fail, and anything you special-cased or left undone.

## Done when

- `bun run check`, `bun run test:coverage` and `bun run build:test` exited 0 on the pushed commit, and so did the browser specs the change touches.
- The pull request has its changelog entry in every locale and every required check is green.
- `bun scripts/enqueue-pr.ts <number>` put it in the merge queue.

## Not covered by checks

- Whether the commit message and the pull request describe the change plainly.
- Whether the browser specs you ran are the ones the change touches.
