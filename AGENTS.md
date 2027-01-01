# AGENTS.md

SaaSy Land is the saasyland.com website, customer workspace and admin console: one TanStack Start (React 19) app on a Cloudflare Worker with D1 (Drizzle), KV, R2, Better Auth, Polar, Resend, use-intl and Fumadocs. Bun runs the scripts, Vite+ (`vp`) the dev server, build, tests, lint and format, and the `cf` CLI Cloudflare. The coding standard is [Conventions](content/docs/conventions/index.en-US.mdx): read the page for your code and copy its example. The task's instructions override this file.

## Commands

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run test:coverage
bun run build:test
bun run test:e2e:pr
bunx playwright test -c e2e e2e/specs/<spec>.spec.ts --project=chromium
bun scripts/enqueue-pr.ts <number>
bun run check:features
bun run check:sonarqube <number>
```

Run unit tests with `bun run test`, never `bun test`. Other worktrees share this machine, so run browser tests with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029 ([how](content/docs/testing/browser-tests.en-US.mdx#running-beside-other-worktrees)), and never stop or reuse a server you did not start. Format and lint only changed files, with `bunx vp fmt <files>` and `bunx vp lint --fix <files>`, never `bun run check:fix`.

## Definition of done

Before the first push, `bun run check:types`, the lint of the files you changed, the tests of the code you changed and the browser specs of the flows you changed pass. Then open a pull request with its changelog entry (rule 10): CI runs `bun run check`, `bun run test:coverage`, `bun run build:test` and every browser spec in Chromium and WebKit while a person [reads it](content/docs/conventions/git-workflow.en-US.mdx#review-before-the-merge). The change is done when CI is green on its head commit, that person says it may merge and `bun scripts/enqueue-pr.ts <number>` has queued it. Never merge by hand. Nothing else counts as done, including a summary that says it is.

Never special-case a test, weaken an assertion, skip a check or edit a test only to make it pass; if a test or check looks wrong, stop and say why. End by reporting the tests you changed and why, the checks skipped or failed, and anything special-cased or left undone.

## Read first, by task

Skills are in `.claude/skills/`, the vendors' after `bun run skills:sync`; read `node_modules/vite-plus/docs` before changing the toolchain.

- Issue ("Work on #N"): skill `work-on-issue`.
- Feature, page, server function, API route, table, form or email: skill `implement-feature`.
- Sign-in, sessions or permissions: skill `better-auth-best-practices`; [roles and permissions](content/docs/guides/roles-and-permissions.en-US.mdx).
- Payments or licences: skill `polar-integration`.
- Worker, bindings or speed: skills `workers-best-practices` and `cf-cli`; [performance](content/docs/conventions/performance/index.en-US.mdx).
- Optional feature: [add a feature](content/docs/guides/add-a-feature.en-US.mdx).
- Bug: skills `investigate-issue`, then `fix-bug`; [local debugging](content/docs/guides/local-debugging.en-US.mdx).
- Browser test or flow: skill `test-flow`; [testing](content/docs/conventions/testing.en-US.mdx).
- Copy, translations or docs: skill `write-content`; [translations](content/docs/conventions/translations.en-US.mdx).
- Dependencies: [dependencies](content/docs/conventions/dependencies.en-US.mdx).
- Review: skill `review-change`.
- Commit, pull request and queue: skill `ship-change`; [git workflow](content/docs/conventions/git-workflow.en-US.mdx).

## Where code goes

[Files and naming](content/docs/conventions/files-and-naming.en-US.mdx) has the rest.

- `src/modules/<table>/`: one folder per table; copy `src/modules/course`. Types flow [table → Zod → types → props](content/docs/conventions/modules.en-US.mdx#one-source-from-the-table-to-the-screen), never typed by hand.
- `src/routes/`: loaders await only what the first flush needs and stream the rest; copy `src/routes/admin.courses.index.tsx`, or `src/routes/admin.index.tsx` to stream.
- `src/presentation/components/custom/`: only folders of `.tsx` files, one component per file, props from React's types, effects only in hooks, reading its own translations and data, built from shadcn or React Aria controls. It fits a 360 px window in every locale, and its controls work before hydration ([components](content/docs/conventions/components.en-US.mdx)).
- Constants, Zod schemas and types: `<table>.{constants,zod,types}.ts` in the table's module, `<vendor>.{constants,zod,types}.ts` in the vendor's folder, `src/modules/_core/{constants,zod,types}/<topic>.ts` for neither, `e2e/e2e.{types,zod}.ts` for the browser tests; each file exports one object or interface named after it. `src/lib/<topic>/` holds functions, never these; vendor code is in `src/integrations/<vendor>/` (the Worker's in `cloudflare-workers/`), hand-run commands in `scripts/`, hooks in `src/hooks/<part>/`, shared class lists in `src/presentation/styles/`, and every path in `src/routes.ts`.
- A list lives once, where it is rendered or run; no barrels. `src/modules/_core/constants/optional-feature.ts` names each optional feature's files: move code that `bun run check:features` cannot prune, never add an exception.
- Import from `~/`, except in files that `vite.config.ts`, `cloudflare.config.ts` and `src/lib/build/generate-routes.ts` load.

## Rules without exceptions

1. No comment unless it is really needed, and then one line that links to where the reason lives (a docs page, README, roadmap or upstream issue) after a few words.
2. No disable comments, `as` casts or `any` to get past a rule, SonarSource's included, and `unknown` only for what was thrown: fix the cause. Start programs through `src/lib/programs/executables.ts`.
3. Procedural code, one way per thing: no multi-line ternary, inline `style`, access by position (`[0]`, `.at(-1)`), nested `if` or loop, unmeasured `await import`, or type, constant or wrapper for one use; JSON text only where it leaves the program; conditional classes use `cn("base", { "classes": condition })` from `~/src/integrations/tailwindcss/tailwindcss.utils`; named arguments; failures as a [`Result`](content/docs/conventions/errors.en-US.mdx), never `try`, `.catch()` or `switch`.
4. Ask for [what is there](content/docs/conventions/code-style.en-US.mdx#never-compare-with-undefined): no `?? undefined`, comparison with `null` or `undefined`, or `.length > 0`. Outside tests, write `null` only where an API defines it.
5. Values, lengths and error codes are constants (`COURSE.STATUS.DRAFT`, `ERROR_CODES.CONFLICT`), a library's own first, tests and seeds too.
6. Server functions validate their input with the module's Zod schema, type it as `Module["operation"]` and run a middleware (`server-function-middleware.test.ts`). Route guards are not authorization.
7. Forms follow the shadcn TanStack Form pattern; tables use the one `DataGrid` with an `<entity>-columns.tsx` file.
8. Every user-facing string exists in every locale; `useFormat` formats values; numbers come from `REPOSITORY_FACTS` or constants, in docs through `<RepositoryFact>`.
9. Coverage stays at 100%; delete unreachable branches. Every user and admin flow is in `e2e/data/<feature>.flows.ts` with its test or why it has none (`bun run check:flows`).
10. Every change leaves the docs, skills, README, blog posts, roadmap and site copy up to date, correct and consistent in every locale; nothing claims what is outdated or untrue. Run `bun run readme:media` after a landing change, and add `content/changelog/<number>.<locale>.mdx` in every locale under the pull request's number.
11. Branches `<type>/<issue>-<short-name>`, titles `(#<issue>)`, commits `Refs #<issue>`, descriptions `Closes #<issue>` in the [template](content/docs/conventions/issues-and-pull-requests.en-US.mdx) ([git workflow](content/docs/conventions/git-workflow.en-US.mdx#issue-links)). Conventional commits: no typed emoji, `--no-verify` or AI attribution; technical reasons, never conversations or approvals. Rebase, never merge; push `--force-with-lease`.
12. Take the latest releases at least three days old, security fixes sooner, with `bun run deps:update`; patch an upstream bug with `bun patch`, report it, never pin back.

## Human review required

Change these when needed, naming each with its reason in the commit and pull request; a person reads them before the merge. Never add the `human-review-approved` label:

- `src/integrations/drizzle-orm/migrations/`: applied to production databases and irreversible.
- `src/modules/license/license.webhooks.ts`, `src/modules/license/use-cases/`, `src/integrations/polar/` and `src/integrations/affonso/`: payments, licences and affiliate referrals, and `polar.webhooks.ts`, which code each Polar webhook event reaches.
- `src/integrations/better-auth/`: sessions, tokens, permissions (`auth.access.ts`) and plugins (`auth.server.ts`).
- `src/modules/lesson/lesson.access.ts`: who may open paid lessons.
- `src/modules/license/license.api.ts` and `src/routes/api/cli.v1.*`: the CLI licence API.
- `cloudflare.config.ts`, `src/integrations/cloudflare-workers/workers.constants.ts`, `.env*`, `.github/workflows/` and anything that reads a secret.
- `vite.config.ts`, `e2e/playwright.config.ts`, `src/lib/checks/`, `src/lib/build/verify-*.ts`, `src/lib/ci/verify-*.ts`, `scripts/verify-*.ts`, `src/lib/git-hooks/`, `src/lib/agent-hooks/`, `src/integrations/sonarqube/`, `src/integrations/tailwindcss/`, `src/modules/_core/*/agent-hooks.ts`, `src/modules/_core/*/build.ts`, `src/modules/_core/*/checks.ts`, `src/modules/_core/*/ci.ts`, `src/modules/_core/*/git-hooks.ts`, `src/modules/_core/constants/performance.ts`, `.vite-hooks/`, `.claude/settings.json` and `src/modules/_core/constants/human-review.ts`: the checks and this list.

Never run a deploy, a version upload, a remote migration or a secret change yourself (`cf deploy`, `cf workers versions create`, `cf d1 migrations apply` without `--local`, `cf workers secrets`, `--secrets-file`). CI deploys every commit merged to `main` to preview and production and applies its migrations.
