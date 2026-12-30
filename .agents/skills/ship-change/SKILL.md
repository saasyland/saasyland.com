---
name: ship-change
description: Ships a finished SaaSy Land change with its checks, one commit, a pull request with its changelog, a person's review, the merge queue and the clean-up. Use before calling a change done, or pushing, opening or queueing a pull request.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Commands" and "Definition of done".
- `content/docs/agents/docs-in-sync.en-US.mdx` for the texts that a change updates.
- `content/docs/conventions/issues-and-pull-requests.en-US.mdx` for the sections of an issue and of a pull request.
- `content/docs/conventions/git-workflow.en-US.mdx` for commits, issue links, branch names, the review before the merge, rebasing and the merge queue.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Format and lint only the files you changed: `bunx vp fmt <files>` and `bunx vp lint --fix <files>`, which the agent hook already runs after each edit in Claude Code.
- [ ] Run `bun run check:types` and `bun run test <files>` with the tests of the code you changed, then the browser specs of the flows you changed with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029, which also resets the test database and builds the test Worker. CI runs everything else.
- [ ] Leave every text true, whatever the change is. Write down in plain words what it does differently, and search the docs, the skills, the README, the blog posts, `messages/` and the roadmap (`content/docs/project/roadmap.en-US.mdx`) for it and for each name it adds, moves or removes. Correct in every locale what is outdated or untrue, and take out of the roadmap what ships, or correct what starts, changes or falls away. A published changelog entry stays as it is, unless it was wrong from the start.
- [ ] Check that the branch is named after the open issue of the change, `<type>/<issue>-<short-name>`, because the `commit-msg` hook refuses a commit on any other. A change without an issue gets one first, with `gh issue create` and the sections of its form in `.github/ISSUE_TEMPLATE/`, and `git branch -m` corrects a name.
- [ ] Commit once, with a conventional message that gives the change and its technical reasons. Its title ends with `(#<issue>)` and its last line is the footer `Refs #<issue>`. It has no AI attribution, no typed emoji and no account of a conversation, and it says when the change touches a path under human review.
- [ ] Keep the branch one commit, rebase it onto `main`, never merge `main` in, and push a rewritten branch with `git push --force-with-lease`.
- [ ] Open the pull request with the commit's title and with `.github/pull_request_template.md` as its description, every section complete: a line `Closes #<issue>` under Related issue, the flows it adds or changes under Changes, and each command with its result under Testing. A section that does not apply says "Not applicable" and the reason. Leave the hidden markers under Preview, where CI writes the link. A finished change is ready for review at once, and `gh pr ready <number>` marks a draft from an earlier session as ready; only unfinished work is a draft. The `Issue links` check fails when the branch, a title, the footer or the description does not name the issue, and `Pull request template` while a section is missing or empty, in the description or in the issue.
- [ ] Link the pull request, a draft too, and its preview in the issue: read its description with `gh issue view <issue> --json body --jq .body`, replace "Not started" under "Pull request and preview", save it with `gh issue edit <issue> --body-file <file>`, and add the pull request to the list of its epic. See that the board shows the issue as In review.
- [ ] Once the pull request has its number, write `content/changelog/<number>.<locale>.mdx` in all nine locales and push again; `bun run check` fails the pull request until then.
- [ ] Tell the person which branch and pull request to read and what the change does. CI runs meanwhile. Make each change they ask for in the checkout where they read the branch, amend the commit and push it. An agent that works beside others in a worktree of its own frees the branch first, as `content/docs/agents/review-and-merge.en-US.mdx` describes in "Look at an agent's branch".
- [ ] Have the diff reviewed with the `review-change` skill, unless that was done and the diff has not changed since.
- [ ] When the change touches a human-review path, wait for a person to add the `human-review-approved` label; never add it yourself.
- [ ] Once CI is green on the head commit and the person has said that it may merge, queue the pull request with `bun scripts/enqueue-pr.ts <number>`, never merge by hand, and follow it until `gh pr view <number> --json state` prints `MERGED`. Fix at its cause what the queue rejects, and queue it again. To take it out of the queue, run `gh api graphql -f query='mutation($id:ID!){dequeuePullRequest(input:{id:$id}){clientMutationId}}' -f id="$(gh pr view <number> --json id --jq .id)"`; turning it into a draft does not.
- [ ] When that command says that the journey on `main` did not pass, queue nothing and never work around it: tell the person, link the failed run, and follow `content/docs/testing/journey-suite.en-US.mdx`, section "When the journey fails". A pull request that repairs the journey is queued once the whole journey has passed on its head commit.
- [ ] Once it is merged, follow the run of `.github/workflows/deploy.yml` for its commit to the end, see that the issue is closed and Done on the board, put the checkout back on the newest `main` with `git switch main` and `git pull --ff-only`, and delete the local branch, the remote one and any worktree of it. A pull request that another one replaced loses its branches and its worktree when it is closed.
- [ ] End with a report: the tests you changed and why, the checks you skipped or saw fail, and anything you special-cased or left undone.

## Done when

- The pull request has its changelog entry in every locale, and every required check is green on its head commit.
- A person read the change and said that it may merge.
- `bun scripts/enqueue-pr.ts <number>` put it in the merge queue, and `gh pr view <number> --json state` prints `MERGED`.

## Not covered by checks

- Whether every text that speaks of the change is true, the roadmap included.
- Whether the commit message and the pull request describe the change plainly.
- Whether the browser specs you ran are the ones the change touches.
