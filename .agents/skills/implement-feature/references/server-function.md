# Server functions

Write a use case, a server function validated through the module interface and authorized by the right middleware, with its query or mutation options and tests, when a use case, a server function or an API route changes.

## Read first

- `content/docs/conventions/server-functions.en-US.mdx` for the one shape, the middleware, errors and return values.
- `content/docs/guides/add-a-use-case.en-US.mdx` for the query and mutation options, invalidation and the tests.
- `content/docs/guides/add-an-api-route.en-US.mdx` for handlers under `/api` that external callers reach.
- `content/docs/guides/store-an-uploaded-file.en-US.mdx` for a server function that receives a file, and `content/docs/guides/handle-a-polar-event.en-US.mdx` for code that a Polar webhook runs.
- `src/modules/course/use-cases/update-course.ts` as the mutation to copy, and `src/modules/category/use-cases/get-categories.ts` as the query.
- The vendor skill `start-core` for TanStack Start's server functions and middleware.

## Steps

- An action that Better Auth does on its own, such as changing a name or banning a user, needs no server function: the use case exports `mutationOptions` whose `mutationFn` calls `authClient` (`src/modules/user/use-cases/ban-user.ts`). Its input rule goes to `authZodSchemas.requestBodies` and its limit to `rateLimit.customRules`. Write a server function only when it adds work of its own.
- Before writing a Better Auth plugin, look for an option or a plugin of Better Auth that does it; one of ours goes in `auth.plugins.<id>.ts`, one plugin per file.
- Put a function that reads or writes a table in `src/modules/<table>/use-cases/<verb>-<noun>.ts`. One that owns no table goes to `src/lib/<topic>/<name>.ts` or to the one route that uses it.
- Start from `createServerFn({ method: HTTP.METHOD.GET })` for a read and `{ method: HTTP.METHOD.POST }` for anything that writes, a record of what was read included, and for a read whose input is a secret, such as the token of a link, because a `GET` carries its input in the address.
- Run one middleware on every server function: `authorized({ <resource>: [...] })` for a permission and `signedIn` for any signed-in user, from `src/integrations/better-auth/auth.middleware.ts`, `withRequest` from `src/lib/http/with-request.ts` for a public read, and `withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey })`, from `src/modules/rate-limit/rate-limit.middleware.ts`, for an operation that sends email or changes credentials, and `RATE_LIMIT.LIMITS.TOKEN` for a public operation that redeems a token from a link. Put `withRateLimit` first and the session second, `[withRateLimit({ … }), signedIn]`, so that a refused call counts too. A route guard only decides what a visitor sees, so the server function authorizes itself. The CSRF middleware in `src/start.ts` already refuses a server function request from another origin; it does not replace a permission.
- Add the input schema to the module's `.zod.ts` and its key to the module interface, then validate with `.validator((input: Module["operation"]) => moduleZodSchemas.operation.parse(input))`.
- Add a function that answers without a session to `PUBLIC_SERVER_FUNCTIONS` in `src/__test__/server-function-middleware.test.ts`, and only when a signed-out visitor needs it. One that runs `signedIn` and no `authorized` goes to `SIGNED_IN_SERVER_FUNCTIONS` there, and only when it reads or changes the caller's own data.
- Read the caller's own data through `context.auth.user.id`; an input that carries a user ID is an admin operation and checks a permission.
- Build every Drizzle expression inside `.handler(...)`, including the ones a query reuses, rather than at the top level of the file.
- Signal a refusal, or a missing row that the function changes, with `AppError` and a code from `ERROR_CODES`. A function that reads the record of a page throws `notFound()` when there is none, as `get-course.ts` does, and `redirect()` stays out of server functions. Read a row that has to exist with `foundRow(await … .returning(...))` from `src/modules/_core/utils/rows.ts`, and turn a unique violation into `CONFLICT` with `saveUnique(() => …)`.
- Handle a failure the function has an answer to with `attemptAsync` or `attemptExpected` from `src/lib/errors/result.ts`, log it with `logger.error`, and let every other one rise to `withRequest`; `content/docs/conventions/errors.en-US.mdx` has an example of each.
- Return what the caller uses: the ID a mutation touched, `{ rows, total }` for a page, and an object around an optional record. Send several statements as one `db.batch([...])`, two reads among them when the second does not need the answer of the first, as `create-chapter.ts` reads a course and its chapters.
- Export `<name>Mutation` built with `mutationOptions`, or a query built with `queryOptions`, named `<noun>Query` (`<things>PageQuery` for a page of a table), whose key comes from `QUERY_KEYS` and holds the parsed input. Components, loaders and tests import these options instead of the bare server function.
- Add a new statement to `APP_STATEMENTS` and its grants to `ROLES` only when no statement there covers the operation. `src/integrations/better-auth/` is under human review: name it, with the reason, in the commit message and the pull request, because a person reads it before the merge.
- For an API route, add the handler under `src/routes/api/`; the CLI licence API (`src/routes/api/cli.v1.*`) is under human review as well.
- Test it in `use-cases/__test__/<verb>-<noun>.test.ts` with `executeMutation` or `executeQuery` from `src/lib/testing/lib/query.ts`: success, each error code and a caller without the permission.

## Done when

- `bun run check:types` exits 0.
- `bun run test:coverage` exits 0 at 100%, with `src/__test__/module-tables.test.ts`, `src/__test__/server-function-control-flow.test.ts`, `src/__test__/server-function-method.test.ts` and `src/__test__/server-function-middleware.test.ts` passing.
- `e2e/specs/server-function-permissions.spec.ts` passes: the built app refuses a signed-out visitor every function that needs a session, and a customer every one that needs a permission.
- The Module catalog and the Permissions matrix in the docs list the use case with the permission it checks, which they print from the code.

## Mistakes these steps prevent

- Four use cases built Drizzle queries at the top level of their files, and TanStack Start's import protection then stopped the browser loading the app under `bun run dev` (#552).
- Inputs typed as `Parameters<typeof fn>[0]["data"]` or as a repeated `zod.input<...>` drifted from the schemas until every input was typed as `Module["operation"]` (#98).
- Separate reads of both rate limits and the licence reached D1 several times per CLI request until one `db.batch([...])` read them together (#211).
- The GitHub star count, the current session and the affiliate programme ID sent a failure's message to the browser until every server function ran `withRequest` or a middleware built on it, which `src/__test__/server-function-middleware.test.ts` now requires (#703).

## Not covered by checks

- Whether the middleware fits the operation: the tests fail a server function that runs none, limits after the session, or asks for no session or no permission and is not on the list for that, but none knows which permission an operation needs.
- Whether an operation that sends email or changes credentials runs `withRateLimit`; no test ties the two.
- Whether a query key holds every input, and whether a mutation invalidates every module whose data it changes.
