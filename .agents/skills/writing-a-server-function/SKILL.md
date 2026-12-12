---
name: writing-a-server-function
description: Writes a SaaSy Land use case, a server function validated through the module interface and authorized by the right middleware, with its query or mutation options and tests. Use when adding or changing a use case, a server function or an API route.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/conventions/server-functions.en-US.mdx` for the one shape, the middleware, errors and return values.
- `content/docs/guides/add-a-use-case.en-US.mdx` for the query and mutation options, invalidation and the tests.
- `content/docs/guides/add-an-api-route.en-US.mdx` for handlers under `/api` that external callers reach.
- `src/modules/course/use-cases/update-course.ts` as the mutation to copy, and `src/modules/category/use-cases/get-categories.ts` as the query.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Put a function that reads or writes a table in `src/modules/<table>/use-cases/<verb>-<noun>.ts`. One that owns no table goes to `src/lib/<topic>.ts` or to the one route that uses it.
- [ ] Start from `createServerFn({ method: "GET" })` for a read and `{ method: "POST" }` for anything that writes.
- [ ] Pick the middleware from `src/integrations/better-auth/auth.middleware.ts`: `authorized({ <resource>: [...] })` for a permission, `authorized()` for any signed-in user, `withRequest` for a public read, `withRateLimit(kind, RATE_LIMITS.SENSITIVE)` for an operation that sends email or changes credentials, and `RATE_LIMITS.TOKEN` for a public operation that redeems a token from a link. A route guard only decides what a visitor sees, so the server function authorizes itself.
- [ ] Add the input schema to the module's `.zod.ts` and its key to the module interface, then validate with `.validator((input: Module["operation"]) => moduleZodSchemas.operation.parse(input))`.
- [ ] Read the caller's own data through `context.auth.user.id`; an input that carries a user ID is an admin operation and checks a permission.
- [ ] Build every Drizzle expression inside `.handler(...)`, including the ones a query reuses, rather than at the top level of the file.
- [ ] Signal a missing row or a refusal with `AppError` and a code from `ERROR_CODES`, and let the loader that awaits it decide what the page does; `redirect()` and `notFound()` stay out of server functions. Detect a missing row from `.returning(...)`, and turn a unique violation into `CONFLICT` with `.catch(rethrowAsConflict)`.
- [ ] Return what the caller uses: the ID a mutation touched, `{ rows, total }` for a page, and an object around an optional record. Send several statements as one `db.batch([...])`.
- [ ] Export `<name>Mutation` built with `mutationOptions`, or a query built with `queryOptions` whose key starts with the module's key and holds the parsed input. Components, loaders and tests import these options instead of the bare server function.
- [ ] Add a new statement to `APP_STATEMENTS` only with a person's go-ahead: `src/integrations/better-auth/` is under human review, so prepare the change and ask.
- [ ] For an API route, add the handler under `src/routes/api/`; the CLI licence API (`src/routes/api/cli.v1.*`) is under human review as well.
- [ ] Test it in `use-cases/__test__/<verb>-<noun>.test.ts` with `executeMutation` or `executeQuery` from `src/platform/testing/lib/query.ts`: success, each error code and a caller without the permission.

## Done when

- `bun run check:types` exits 0.
- `bun run test:coverage` exits 0 at 100%, with `src/__test__/module-tables.test.ts` and `src/__test__/server-function-control-flow.test.ts` passing.
- The Module catalog and the Permissions matrix in the docs list the use case with the permission it checks, which they print from the code.

## Gotchas

- Four use cases built Drizzle queries at the top level of their files, and TanStack Start's import protection then stopped the browser loading the app under `bun run dev` (#552).
- Inputs typed as `Parameters<typeof fn>[0]["data"]` or as a repeated `zod.input<...>` drifted from the schemas until every input was typed as `Module["operation"]` (#98).
- Separate reads of both rate limits and the licence reached D1 several times per CLI request until one `db.batch([...])` read them together (#211).

## Enforced by

- `src/__test__/module-tables.test.ts`
- `src/__test__/server-function-control-flow.test.ts`
- `vite.config.ts`
- `scripts/check-human-review.ts`
- `bun run check:types`
- `bun run test:coverage`

## Not covered by checks

- Whether the middleware fits the operation: a read that should need a permission passes every check with `withRequest`.
- Whether an operation that sends email or changes credentials runs `withRateLimit`; no test ties the two.
- Whether a query key holds every input, and whether a mutation invalidates every module whose data it changes.

## Docs

- `/docs/agents/skills/writing-a-server-function`
