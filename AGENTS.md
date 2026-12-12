# AGENTS.md

SaaSy Land is the saasyland.com website, workspace and admin console: one TanStack Start app on a Cloudflare Worker with D1 (Drizzle), Better Auth, Polar, Resend, use-intl and Fumadocs, run by Bun and Vite+ (`vp`). The coding standard is the [Conventions](content/docs/conventions/index.en-US.mdx): read the page for the code you are about to write. The task's explicit instructions take precedence over this file.

## Commands

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run test:coverage
bun run build:test
bun run test:e2e:pr
bunx playwright test e2e/specs/<spec>.spec.ts --project=chromium
bun scripts/enqueue-pr.ts <number>
bun run check:features
```

Run tests with `bun run test`, never `bun test`, and recreate the browser suite's database with `bun run db:reset:test`. Other worktrees run browser suites on this machine too, so run yours on a free port from 3020 to 3029, the range the test build trusts: `lsof -nP -iTCP:3027 -sTCP:LISTEN` prints nothing for a free port, then `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3027 bun run test:e2e:pr`. Never stop or reuse a server you did not start; the run stops before the first test when the server on its port belongs to another worktree. Format and lint only changed files: `bunx vp fmt <files>`, `bunx vp lint --fix <files>`.

## Definition of done

`bun run check`, `bun run test:coverage` and `bun run build:test`, in that order, exit 0 on the branch you are about to push, then so do the browser specs your change touches (`bunx playwright test e2e/specs/<spec>.spec.ts --project=chromium`, with `PLAYWRIGHT_BASE_URL` on a free port of 3020 to 3029), and the pull request carries its changelog entry (rule 10). CI runs the full browser suite on the pull request and again in the merge queue, and the pull request is done only when it is green there and `bun scripts/enqueue-pr.ts <number>` has put it in the queue; never merge by hand. `bun run test:e2e:pr` runs the full suite locally. A documentation-only change may skip the browser specs, not the build. Nothing else counts as done, including a summary that says it is.

Never special-case a test, weaken an assertion, skip a check or edit a test only to make it pass; if a test or check looks wrong, stop and say why. End every task with a report of the tests you changed and why, the checks you skipped or saw fail, and anything special-cased or left undone.

## Read first, by task

- Table, schema, migration: [add a module](content/docs/guides/add-a-module.en-US.mdx), [migrations](content/docs/guides/database-migrations.en-US.mdx).
- Server function, API route: [server functions](content/docs/conventions/server-functions.en-US.mdx), [API routes](content/docs/guides/add-an-api-route.en-US.mdx).
- Page, layout: [routes](content/docs/conventions/routes.en-US.mdx), [data fetching](content/docs/conventions/data-fetching.en-US.mdx).
- Form, table: [forms and tables](content/docs/conventions/forms-and-tables.en-US.mdx).
- Email: [email templates](content/docs/guides/email-templates.en-US.mdx).
- Copy, translations, docs: [translations](content/docs/conventions/translations.en-US.mdx), [German](content/docs/conventions/german-style.en-US.mdx) and [Polish](content/docs/conventions/polish-style.en-US.mdx) style.
- Layout, speed: [components](content/docs/conventions/components.en-US.mdx), [performance](content/docs/conventions/performance.en-US.mdx).
- Tests, flows: [testing](content/docs/conventions/testing.en-US.mdx).
- Optional feature: [add a feature](content/docs/guides/add-a-feature.en-US.mdx).
- Dependencies: [dependencies](content/docs/conventions/dependencies.en-US.mdx).
- Bug: [local debugging](content/docs/guides/local-debugging.en-US.mdx).
- Agent settings: [hooks and permissions](content/docs/agents/hooks-and-permissions.en-US.mdx).

## Where code goes

- `src/modules/<table>/`: one folder per real table; copy `src/modules/course`. `src/modules/_core/` holds only what schemas and use cases are built from (`src/__test__/module-tables.test.ts`).
- `src/routes/`: pages with `NAMESPACE`, one `Promise.all` loader for the first flush, streamed sections in `Suspense` and a skeleton `pendingComponent`; copy `src/routes/admin.courses.index.tsx`.
- `src/presentation/components/custom/`: one component per file in flat folders, reading its own translations and data, from shadcn or React Aria controls (`radius/no-off-scale`).
- `src/integrations/<vendor>/` vendor setup and lists, `src/lib/` utilities, `src/data/` literal constants, `src/routes.ts` every path with no import; each list lives once, no barrels (`src/__test__/source-layout.test.ts`).
- `scripts/features.ts` names each optional feature's files; when `bun run check:features` cannot prune a reference, move the code, never add a pruner exception.
- UI fits 360 px in all nine locales, fixes layout with the shadcn component for its shape, works before JavaScript loads, animates only opacity and transforms.

## Rules without exceptions

Each rule names what enforces it; "review" means only a person catches it.

1. No comment unless it is really needed, and then only one line that links to where the reason lives (an `https://` docs page, README, roadmap or upstream issue, or a `/docs/` path) after a few words, or the `# v4` version tag after an action pinned to a commit SHA; explanations, banners, TODOs and commented-out code go into the docs, the commit message or the pull request. Generated files (`src/routeTree.gen.ts`, `src/types/worker-configuration.d.ts`) are exempt. (`bun run check:comments`, `code-style/no-comments`)
2. No disable comments, `as` casts or `any` to get past a rule; fix the cause (`code-style/no-comments`, `typescript/no-explicit-any`).
3. No multi-line ternaries; conditional classes use `cn("base", { "classes": condition })` (`code-style/no-multiline-ternary`).
4. No `?? undefined`; validate with Zod. Outside tests, `null` only where an API defines it (`unicorn/no-null`).
5. Domain values and lengths are named constants (`COURSE_STATUS.DRAFT`), in tests and the seed too (`no-magic-numbers`; strings in review).
6. Server functions validate input with the module's Zod schema, type it as `Module["operation"]` and run `authorized(...)`, `withRequest` or `withRateLimit(...)` from `auth.middleware.ts`; route guards are not authorization (review).
7. Forms follow the shadcn TanStack Form pattern; tables use the one `DataGrid` with an `<entity>-columns.tsx` file (review).
8. Every string in every locale; site numbers come from `REPOSITORY_FACTS` or `src/data`, docs print them with `<RepositoryFact>` (`bun run check:i18n`, `bun run check:content`, `bun run check:glossary`).
9. Coverage stays at 100%; delete unreachable branches. Every flow is in `e2e/data/<feature>.flows.ts` with its test or the reason it has none (`bun run check:flows`).
10. Update the README, the docs in every locale and the site copy you affect (`bun run readme:media` after a landing change), and add `content/changelog/<number>.<locale>.mdx` in every locale once the pull request has its number (`bun run check:content`).
11. Conventional commits without AI attribution, `--no-verify` or typed emoji; commit and pull request text gives technical reasons, never a conversation or who approved it, and names any human-review path. Rebase, never merge; push with `--force-with-lease` ([git workflow](content/docs/conventions/git-workflow.en-US.mdx); commit hooks).
12. Stay on the latest dependency releases through `bun run deps:update`, which also moves the skills and Actions; carry upstream bugs as `bun patch`, never pin back (`bun run check:skills`).

## Human review required

Do not change these without a person's explicit go-ahead in the task. A pull request that changes one passes the `Human review label` check only once a person adds the `human-review-approved` label; never add it yourself:

- `src/integrations/drizzle-orm/migrations/`: applied to production databases and irreversible.
- `src/modules/license/license.webhooks.ts`, `src/modules/license/use-cases/`, `src/integrations/polar/` and `src/integrations/affonso/`: payments, licences and affiliate referrals, and `polar.webhooks.ts`, which code each Polar webhook event reaches.
- `src/integrations/better-auth/`: sessions, tokens, permissions (`auth.access.ts`) and plugins (`auth.server.ts`).
- `src/modules/lesson/lesson.access.ts`: who may open paid lessons.
- `src/modules/license/license.api.ts` and `src/routes/api/cli.v1.*`: the CLI licence API, which activates, checks and releases licence keys.
- `wrangler.jsonc`, `.env*`, `.github/workflows/` and anything that reads a secret.
- `vite.config.ts`, `playwright.config.ts`, `scripts/check-*.ts`, `scripts/*-lint-plugin.ts` and `.vite-hooks/`: the lint rules, coverage thresholds, checks and git hooks that decide whether a change is done, so a change cannot weaken its own checks.
- `.claude/settings.json` and `src/data/human-review.ts`: the committed agent permissions and hooks, and this list, which the settings and their test read; supply-chain worms persist through agent settings, so every change to them shows in review.

Never deploy, apply remote migrations or change secrets (`wrangler deploy`, `--remote`, `wrangler secret`); those are human steps.

## Current library documentation

These versions are newer than most training data; read the installed docs before using an API: `node_modules/vite-plus/docs`, `node_modules/@tanstack/react-start/skills`, `node_modules/@tanstack/react-router/skills`, `node_modules/@tanstack/react-table/skills`. `bun run skills:sync` installs the vendor skills pinned in `skills-lock.json`.
