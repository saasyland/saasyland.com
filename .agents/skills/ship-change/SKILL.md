---
name: ship-change
description: Ships a finished SaaSy Land change with the checks before the push, a commit, a draft pull request with its changelog, green CI, a person's review and the merge queue. Use before calling a change done, or pushing, opening or queueing a pull request.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Commands" and "Definition of done".
- `content/docs/conventions/git-workflow.en-US.mdx` for commits, the review before the merge, rebasing and the merge queue.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Format and lint only the files you changed: `bunx vp fmt <files>` and `bunx vp lint --fix <files>`, which the agent hook already runs after each edit in Claude Code.
- [ ] Run `bun run check:types` and `bun run test <files>` with the tests of the code you changed, then the browser specs of the flows you changed with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029, which also resets the test database and builds the test Worker. CI runs everything else.
- [ ] Commit with a conventional message that gives the change and its technical reasons: no AI attribution, no typed emoji, no account of a conversation, and a note when the change touches a path under human review.
- [ ] Keep the branch one commit, rebase it onto `main`, never merge `main` in, and push a rewritten branch with `git push --force-with-lease`.
- [ ] Open the pull request as a draft, with what the change must do, the flows it adds or changes and how it was checked.
- [ ] Once the pull request has its number, write `content/changelog/<number>.<locale>.mdx` in all nine locales and push again; `bun run check` fails the pull request until then.
- [ ] Run `git switch --detach` in your worktree so the branch is free, and tell the person which branch and pull request to read and what the change does. CI runs meanwhile. For each change they ask for, amend the commit, move the branch with `git branch -f <branch> HEAD`, or, when they have it checked out, with `git reset --keep <commit>` in their checkout while its working tree is clean, and push it.
- [ ] Ask for a fresh review of the diff with the `review-change` skill.
- [ ] When the change touches a human-review path, wait for a person to add the `human-review-approved` label; never add it yourself.
- [ ] Once CI is green on the head commit and the person has said that it may merge, mark the pull request as ready with `gh pr ready <number>` and queue it with `bun scripts/enqueue-pr.ts <number>`; never merge by hand.
- [ ] When that command says that the journey on `main` did not pass, queue nothing and never work around it: tell the person, link the failed run, and follow `content/docs/testing/journey-suite.en-US.mdx`, section "When the journey fails". A pull request that repairs the journey is queued once the whole journey has passed on its head commit.
- [ ] Once it is merged, or closed because another pull request replaced it, delete its worktree and its local and remote branch in the same step.
- [ ] End with a report: the tests you changed and why, the checks you skipped or saw fail, and anything you special-cased or left undone.

## Done when

- The pull request has its changelog entry in every locale and every required check is green on its head commit.
- A person read the change and said that it may merge.
- `bun scripts/enqueue-pr.ts <number>` put it in the merge queue.

## Not covered by checks

- Whether the commit message and the pull request describe the change plainly.
- Whether the browser specs you ran are the ones the change touches.
