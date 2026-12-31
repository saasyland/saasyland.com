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

- [ ] Work on the branch of the upgrade's issue, `build/<issue>-<short-name>`, and run `bun run deps:update`, which moves Vite+ through `vp migrate`, every dependency with a range to its latest release that is at least `minimumReleaseAge` old (in `bunfig.toml`), every package with an advisory to its lowest fixed version through `bun run deps:audit fix`, however young, the agent skills through `bun run skills:update`, and each GitHub Action to the commit of its latest release. `.github/workflows/` is under human review, so name the Actions that moved in the commit message and the pull request.
- [ ] Run `bun run deps:age`, which refuses a release in `bun.lock` that is younger than `minimumReleaseAge` and not the first to fix an advisory, as CI does. Name another fix that cannot wait, such as one without an advisory yet, in `minimumReleaseAgeExcludes` in `bunfig.toml`, as `<package>@<version>`, say why in the pull request, and remove the entries of earlier upgrades that are old enough now.
- [ ] Read the changelog and migration guide of every package that moved, preferably the copy in `node_modules/<package>`, and adapt the code to the documented usage.
- [ ] When the code already follows the documented usage and the new version is wrong, keep the new version: prove the bug outside the repository, carry the fix with `bun patch`, report it upstream with a pull request, track both in an issue from `.github/ISSUE_TEMPLATE/upstream-bug.yml`, and never pin the package back.
- [ ] Write a patch again with `bun patch` when its package moved, because Bun only warns that it no longer applies. Delete every patch, override, build plugin and setting that the new releases make unnecessary: take each one out, run the test or the build that needs it, and keep it only when that fails. Write the release that fixed a patched bug into the issue that tracks it.
- [ ] Correct every text that names an earlier version or a behaviour that changed, in every locale: the docs, the skills, the README, the blog posts, the roadmap and the site copy.
- [ ] Run the done checks below, including the build and the browser suite: the checks and the unit tests can pass while the build is broken.
- [ ] Ship with the `ship-change` skill, listing every package that moved a major version.

## Done when

- `bun run check` exits 0, with `bun run check:skills` passing.
- `bun run test:coverage` exits 0 at 100%.
- `bun run build:test` exits 0.
- `bun run deps:audit` and `bun run deps:age` exit 0.
- `bun run test:e2e:pr` passes with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029.

## Not covered by checks

- Whether the code follows the new versions' documented usage rather than working around them.
- Whether a kept patch, override or setting is still needed.
