# AGENTS.md

SaaSy Land is the saasyland.com website, customer workspace and admin console: one TanStack Start (React 19) app on a Cloudflare Worker with D1 (Drizzle), KV, R2, Better Auth, Polar, Resend, use-intl and Fumadocs. Bun runs the scripts, Vite+ (`vp`) the dev server, build, tests, lint and format from `vite.config.ts`, and the `cf` CLI Cloudflare from `cloudflare.config.ts`. The coding standard is [Conventions](content/docs/conventions/index.en-US.mdx): read the page for the code you write and copy the example it names. The task's instructions override this file.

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
```

Run unit tests with `bun run test`, never `bun test`. Other worktrees share this machine, so run browser tests with `PLAYWRIGHT_BASE_URL` on a free port from 3020 to 3029 ([how](content/docs/testing/browser-tests.en-US.mdx#running-beside-other-worktrees)), and never stop or reuse a server you did not start. Format and lint only the files you changed, with `bunx vp fmt <files>` and `bunx vp lint --fix <files>`, never `bun run check:fix`.

## Definition of done

`bun run check`, `bun run test:coverage` and `bun run build:test` exit 0, in that order, on the branch you push; then so do the browser specs your change touches, and the pull request carries its changelog entry (rule 10). A documentation-only change may skip the specs, not the build. CI runs every browser spec on the pull request and in the merge queue; the change is done when both are green and `bun scripts/enqueue-pr.ts <number>` has queued it. Never merge by hand. Nothing else counts as done, including a summary that says it is.

Never special-case a test, weaken an assertion, skip a check or edit a test only to make it pass; if a test or check looks wrong, stop and say why. End every task with a report of the tests you changed and why, the checks you skipped or saw fail, and anything special-cased or left undone.

## Read first, by task

Vendor skills are in `.claude/skills/` after `bun run skills:sync`; read `node_modules/vite-plus/docs` before changing the toolchain.

- Table, schema or migration: [add a module](content/docs/guides/add-a-module.en-US.mdx), [migrations](content/docs/guides/database-migrations.en-US.mdx).
- Server function or API route: skill `start-core`; [server functions](content/docs/conventions/server-functions.en-US.mdx), [API routes](content/docs/guides/add-an-api-route.en-US.mdx).
- Page, layout or loader: skill `react-start`; [routes](content/docs/conventions/routes.en-US.mdx), [data fetching](content/docs/conventions/data-fetching.en-US.mdx).
- Form or data table: skill `table-state`; [forms and tables](content/docs/conventions/forms-and-tables.en-US.mdx).
- Sign-in, sessions or permissions: skill `better-auth-best-practices`; [roles and permissions](content/docs/guides/roles-and-permissions.en-US.mdx).
- Payments or licences: skill `polar-integration`.
- Email: skills `react-email` and `resend`; [email templates](content/docs/guides/email-templates.en-US.mdx).
- Worker, bindings or speed: skills `workers-best-practices` and `cf-cli`; [performance](content/docs/conventions/performance/index.en-US.mdx).
- UI: [components](content/docs/conventions/components.en-US.mdx).
- Copy, translations or docs: [translations](content/docs/conventions/translations.en-US.mdx), [German](content/docs/conventions/german-style.en-US.mdx) and [Polish](content/docs/conventions/polish-style.en-US.mdx) style.
- Tests and flows: [testing](content/docs/conventions/testing.en-US.mdx).
- Optional feature: [add a feature](content/docs/guides/add-a-feature.en-US.mdx).
- Dependencies: [dependencies](content/docs/conventions/dependencies.en-US.mdx).
- Bug: [local debugging](content/docs/guides/local-debugging.en-US.mdx).

## Where code goes

[Files and naming](content/docs/conventions/files-and-naming.en-US.mdx) has the rest.

- `src/modules/<table>/`: one folder per real database table, with its schema, Zod schemas, types and `use-cases/`; copy `src/modules/course`. `src/modules/_core/` holds only what modules build on.
- `src/routes/`: route files whose loader awaits only what the first flush needs and streams the rest; copy `src/routes/admin.courses.index.tsx`, or `src/routes/admin.index.tsx` to stream.
- `src/presentation/components/custom/`: one component per file in flat folders, reading its own translations and data, built from shadcn or React Aria controls. It fits a 360 px window in every locale, and its controls work before hydration ([components](content/docs/conventions/components.en-US.mdx), [performance](content/docs/conventions/performance/index.en-US.mdx)).
- A hand-written constant lives in `<table>.constants.ts`, `<vendor>.constants.ts` or `src/modules/_core/constants/<topic>.ts`, and a function over it in the matching `utils` file or in `src/lib/`, which exports no constant. A vendor's code is in `src/integrations/<vendor>/`, the platform the app is built, checked and run on (the Worker request flow, `*.vite.ts` plugins, `testing/`, `lint/`, `checks/`, `build/`, `ci/`, `git-hooks/` and `agent-hooks/`) in `src/platform/`, hand-run commands in `scripts/`, each imported only by its own test, product content (menus, tiers, terms) and message protocols such as `LANDING_PREVIEW_MESSAGE` in `src/data/`, how a value looks beside the component that renders it or in `src/presentation/theme/`, and every path in `src/routes.ts`.
- A list lives once, in the file that renders or runs it, or for the Worker in `src/platform/worker/`; no barrels. `src/platform/features/features.ts` names each optional feature's files: when `bun run check:features` cannot prune a reference, move the code, never add a pruner exception.
- Import from `~/`, except in files that `vite.config.ts`, `cloudflare.config.ts`, `src/platform/build/generate-routes.ts` and the lint plugins load.

## Rules without exceptions

1. No comment unless it is really needed, and then one line that links to where the reason lives (a docs page, README, roadmap or upstream issue) after a few words.
2. No disable comments, `as` casts or `any` to get past a rule, SonarSource's included: fix the cause. Start programs through `src/platform/executables.ts`.
3. No multi-line ternaries; conditional classes use `cn("base", { "classes": condition })` from `~/src/lib/cn`; functions with two or more parameters take one object.
4. No `?? undefined`: validate with Zod. Outside tests, write `null` only where an API defines it.
5. Domain values and lengths are named constants (`COURSE_STATUS.DRAFT`, `HTTP_STATUS.NOT_FOUND`), in tests, e2e data and the seed too.
6. Server functions validate their input with the module's Zod schema, type it as `Module["operation"]` and run a middleware (`server-function-middleware.test.ts`). Route guards are not authorization.
7. Forms follow the shadcn TanStack Form pattern; tables use the one `DataGrid` with an `<entity>-columns.tsx` file.
8. Every user-facing string exists in every locale; numbers come from `REPOSITORY_FACTS` or `src/data`, and the docs print them with `<RepositoryFact>`, never typed.
9. Coverage stays at 100%; delete unreachable branches. Every user and admin flow is in `e2e/data/<feature>.flows.ts` with its test or the reason it has none (`bun run check:flows`).
10. Update the README, the docs in every locale and the site copy you affect (`bun run readme:media` after a landing change); add `content/changelog/<number>.<locale>.mdx` in every locale once the pull request has a number.
11. Conventional commits without a typed emoji, `--no-verify` or AI attribution; their text gives technical reasons, never a conversation or who approved it, and names a human-review path it touches. Rebase, never merge; push with `--force-with-lease` ([git workflow](content/docs/conventions/git-workflow.en-US.mdx)).
12. Stay on the latest releases at least three days old with `bun run deps:update`; carry an upstream bug as a `bun patch` and report it, never pin back.

## Human review required

Change these only with a person's explicit go-ahead in the task; never add the `human-review-approved` label:

- `src/integrations/drizzle-orm/migrations/`: applied to production databases and irreversible.
- `src/modules/license/license.webhooks.ts`, `src/modules/license/use-cases/`, `src/integrations/polar/` and `src/integrations/affonso/`: payments, licences and affiliate referrals, and `polar.webhooks.ts`, which code each Polar webhook event reaches.
- `src/integrations/better-auth/`: sessions, tokens, permissions (`auth.access.ts`) and plugins (`auth.server.ts`).
- `src/modules/lesson/lesson.access.ts`: who may open paid lessons.
- `src/modules/license/license.api.ts` and `src/routes/api/cli.v1.*`: the CLI licence API, which activates, checks and releases keys.
- `cloudflare.config.ts`, `.env*`, `.github/workflows/` and anything that reads a secret.
- `vite.config.ts`, `e2e/playwright.config.ts`, `src/platform/checks/`, `src/platform/build/verify-*.ts`, `src/platform/ci/verify-*.ts`, `scripts/verify-*.ts`, `src/platform/git-hooks/`, `src/platform/agent-hooks/`, `src/platform/lint/`, `src/modules/_core/constants/performance.ts`, `.vite-hooks/`, `.claude/settings.json` and `src/modules/_core/constants/human-review.ts`: the checks and this list.

Never run a deploy, a version upload, a remote migration or a secret change yourself (`cf deploy`, `cf workers versions create`, `cf d1 migrations apply` without `--local`, `cf workers secrets`, `--secrets-file`). CI deploys every commit merged to `main` to preview and production and applies its migrations, so a change to a path above needs the go-ahead before it is written, not before it ships.
