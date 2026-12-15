---
name: upgrade-dependencies
description: Upgrades SaaSy Land's dependencies, agent skills and Action pins to their latest releases, adapts the code, and carries upstream bugs as Bun patches, never a pin back. Use when asked to update, upgrade or bump dependencies.
disable-model-invocation: true
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/conventions/dependencies.en-US.mdx` for the policy, the release age and the current patches.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Work on a branch of its own and run `bun run deps:update`, which moves Vite+ through `vp migrate`, every dependency with a range to its latest release that is at least `minimumReleaseAge` old (in `bunfig.toml`), the agent skills through `bun run skills:update`, and each GitHub Action to the commit of its latest release.
- [ ] Read the changelog and migration guide of every package that moved, preferably the copy in `node_modules/<package>`, and adapt the code to the documented usage.
- [ ] When the code already follows the documented usage and the new version is wrong, keep the new version: prove the bug outside the repository, carry the fix with `bun patch`, report it upstream with a pull request, and never pin the package back.
- [ ] Delete every patch whose fix a new release contains; check with `npm view <package> version`.
- [ ] Workflows under `.github/workflows/` are under human review: an Action pin change needs a person's go-ahead in the task and the `human-review-approved` label, which only a person adds.
- [ ] Run the done checks below, including the build and the browser suite: the checks and the unit tests can pass while the build is broken.
- [ ] Ship with the `ship-change` skill, listing every package that moved a major version.

## Done when

- `bun run check` exits 0, with `bun run check:skills` passing.
- `bun run test:coverage` exits 0 at 100%.
- `bun run build:test` exits 0.
- `bun run test:e2e:pr` passes with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029.

## Not covered by checks

- Whether the code follows the new versions' documented usage rather than working around them.
- Whether a kept patch is still needed.
