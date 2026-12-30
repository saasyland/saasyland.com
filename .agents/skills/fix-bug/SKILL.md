---
name: fix-bug
description: Fixes a SaaSy Land bug at its root cause, starting from a failing test at the lowest level that shows it and keeping that test as the regression test. Use when something is broken, throws, regresses or a fix for a known cause is needed.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/guides/local-debugging.en-US.mdx` for logs, the local servers and the test database.
- `content/docs/conventions/dependencies.en-US.mdx`, section "When the bug is upstream".

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] When the cause is not known yet, find it first with the `investigate-issue` skill; do not change code on a guess.
- [ ] Write a failing test at the lowest level that shows the bug: a unit or component test when the bug lives in one function or component, a Playwright spec when it is a flow, run in `chromium` and in `webkit`.
- [ ] Run the test and watch it fail for the reason the bug describes, not for another one.
- [ ] Fix the root cause, not the symptom: no retry, timeout, `try` around the failure or special case that only hides it. When the cause is in a library and the code already follows its documented usage, carry the fix with `bun patch`, report it upstream with a minimal reproduction, track the report in an issue from `.github/ISSUE_TEMPLATE/upstream-bug.yml`, and never pin the package back.
- [ ] Keep the test as the regression test, named after the behaviour it protects, and make sure it fails without the fix.
- [ ] Remove every debugging log and temporary file you added.
- [ ] Look for the same mistake elsewhere and fix it there too, or say in the report where it may still be.
- [ ] Correct every text that described the faulty behaviour, or that the fix makes outdated or untrue, in every locale: the docs, the skills, the README, the blog posts, the roadmap and the site copy.
- [ ] Write the root cause and the evidence in the pull request, then ship with the `ship-change` skill.

## Done when

- The new test fails on `main` and passes with the fix.
- `bun run check`, `bun run test:coverage` at 100% and `bun run build:test` exit 0 in the pull request's CI run.
- The browser specs the fix touches pass on a free port from 3020 to 3029.

## Not covered by checks

- Whether the change fixes the cause or only the symptom.
- Whether the regression test fails without the fix.
- Whether the same mistake remains in other files.
