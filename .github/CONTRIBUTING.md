# Contributing to SaaSy Land

Thank you for helping improve SaaSy Land. This page is the short version. The [contributing guide](https://saasyland.com/docs/project/contributing) and the [Conventions](https://saasyland.com/docs/conventions) are the full reference, and the rules there apply to every change.

## What to contribute

- Bug fixes, with a test that fails without the fix.
- Corrections and translations for the docs.
- Accessibility, performance and test improvements.
- New features, after a [feature request](https://github.com/saasyland/saasyland.com/issues/new?template=feature-request.yml) has agreed the scope.

This repository is the saasyland.com website: the marketing pages, docs, blog, customer workspace and admin console. The paid CLI and its templates are proprietary and live in a separate private repository, so they cannot be changed here; [SUPPORT.md](SUPPORT.md) says where to report problems with them. Report security vulnerabilities privately, as [SECURITY.md](SECURITY.md) describes.

## Making a change

1. Take an open issue or [open one](https://github.com/saasyland/saasyland.com/issues/new/choose) first: every change [names its issue](https://saasyland.com/docs/conventions/git-workflow#issue-links). Each form has the sections the issue needs, and [Issues and pull requests](https://saasyland.com/docs/conventions/issues-and-pull-requests) explains them.
2. Fork the repository, branch from `main` and name the branch after its issue, `<type>/<number>-<short-name>`, such as `fix/1113-sonarqube-link` ([Branches and worktrees](https://saasyland.com/docs/conventions/git-workflow#branches-and-worktrees)).
3. Set up the project with [Getting started](https://saasyland.com/docs/getting-started).
4. Run the checks in this order before you open a pull request:

   ```sh
   bun run check
   bun run test:coverage
   bun run build:test
   bun run test:e2e:install
   bunx playwright test -c e2e e2e/specs/<spec>.spec.ts --project=chromium
   ```

   `check` runs formatting, lint, types, the translation checks and the flow inventory check; code coverage must stay at 100%; `build:test` runs the Cloudflare build that the unit tests do not; the last command runs the browser specs that cover your change in Chromium. CI runs the whole browser suite on the pull request, in Chromium and WebKit; `bun run test:e2e:pr` runs it locally.

   The browser suite serves the test build on port 3000. When another server holds that port, or you run several worktrees at once, give each run its own free port from 3020 to 3029, the ports the test build trusts: check it with `lsof -nP -iTCP:3027 -sTCP:LISTEN`, which prints nothing for a free port, then run `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3027 bunx playwright test -c e2e e2e/specs/<spec>.spec.ts --project=chromium`. Never stop a server you did not start. The run stops before the first test if the server on its port belongs to another worktree; [Playwright](https://saasyland.com/docs/testing/browser-tests#running-beside-other-worktrees) explains why.

5. Write commit messages in the [conventional commit](https://saasyland.com/docs/conventions/git-workflow) format with the number of the issue at the end of the title, such as `fix(auth): keep the locale in verification links (#123)`, and end them with a footer line for the same issue, such as `Refs #123`. The commit hooks add the emoji and check the rest.

## Pull requests

- One fix, feature or refactor per pull request. The title uses the commit format without the emoji, the issue's number included, and becomes the squash commit on `main`. The description closes the issue with a line `Closes #<issue>`, and the `Issue links` check fails without it.
- If an AI agent writes your change, read it yourself before you ask for the merge: [Review before the merge](https://saasyland.com/docs/conventions/git-workflow#review-before-the-merge) shows how. [Work on an issue](https://saasyland.com/docs/agents/work-on-an-issue) describes the steps by which a maintainer's agent takes an issue to a merged change.
- Keep the history linear: when your branch conflicts with `main`, rebase it onto `main`, never merge `main` into it, and push the rebased branch with `git push --force-with-lease`. A branch without conflicts needs no rebase: a maintainer puts the green pull request in GitHub's merge queue with `bun scripts/enqueue-pr.ts <number>`, and the queue tests it on top of `main` before it merges, unless its checks already passed on exactly that code. While the [nightly journey](https://saasyland.com/docs/testing/journey-suite#when-the-journey-fails) on `main` fails, the command queues only its repair, so a green pull request may wait.
- Leave every text true: correct what your change makes outdated or untrue in the docs, the README, the blog posts, the roadmap and the site copy, in every locale ([Keep docs and posts in sync](https://saasyland.com/docs/agents/docs-in-sync)).
- Complete every section of the template. A section that does not apply says "Not applicable" and the reason, and a pull request from a fork says so under Preview, because it gets none. The `Pull request template` check fails while a section is missing or empty, in the description or in its issue, and names it; a corrected description needs no new commit.
- Update everything the change makes inaccurate: the README and the docs in all nine locales.
- Once the pull request has its number, add its [changelog entry](https://saasyland.com/docs/conventions/git-workflow#changelog-entries): `content/changelog/<number>.<locale>.mdx` in all nine locales, without a date. The changelog dates it by the day the pull request reaches `main`, and CI fails a pull request without one.
- Commits and descriptions carry no AI attribution. [Git and pull requests](https://saasyland.com/docs/conventions/git-workflow) has the details.

## Docs and translations

The docs are MDX files in `content/docs`, one per page and locale (`<page>.<locale>.mdx`), and interface strings are JSON files in `messages/<locale>/`. The site ships in nine locales with English (`en-US`) as the source: change the English text first, then the same text in the other eight, with identical code blocks. `bun run check` fails when a locale is missing a page or message, changes a code block or leaves an English paragraph untranslated. See [Translations and content](https://saasyland.com/docs/conventions/translations).

## Licence and conduct

Contributions are accepted under the MIT licence in [LICENSE](../LICENSE), as scoped in the [Licensing section of the README](../README.md#licensing). Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
