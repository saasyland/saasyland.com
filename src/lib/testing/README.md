# Testing

All **suites** live next to the code under `src/**/__test__/`. This folder is Vite+ **test runtime wiring** that cannot belong to one feature (setup, global module aliases, cross-cutting request URL helpers).

## Where to look

| Kind        | Location                                | Vitest project | Marker                 |
| ----------- | --------------------------------------- | -------------- | ---------------------- |
| Unit        | `src/**/__test__/*.test.ts`             | `node`         | `.test.ts`             |
| Component   | `src/**/__test__/*.component.test.tsx`  | `component`    | `.component.test.tsx`  |
| Integration | `src/**/__test__/*.integration.test.ts` | `integration`  | `.integration.test.ts` |
| E2E         | `e2e/specs/**/*.spec.ts`                | Playwright     | `.spec.ts`             |

**Rule:** open the module → open `__test__/`. Owner-specific helpers and fixtures live there too (e.g. auth harness beside auth, i18n fixtures beside use-intl).

### Entity schema tests (Drizzle + Zod)

Colocate tests with the module they cover. Name files after the **source file**, not a generic `schemas.test.ts`:

| Source file          | Drizzle / table tests     | Zod tests              |
| -------------------- | ------------------------- | ---------------------- |
| `{entity}.schema.ts` | `{entity}.schema.test.ts` | —                      |
| `{entity}.zod.ts`    | —                         | `{entity}.zod.test.ts` |

Examples: `verification.zod.test.ts`, `user.schema.test.ts`. Cross-table and D1 integration checks live in `src/integrations/drizzle-orm/__test__/`.

Form / API validation schemas keep their own names (e.g. `auth.zod.test.ts` beside `auth.zod.ts`).

### What belongs in `src/lib/testing/`

- `setup.ts` — registers the jest-dom matchers and the shared test hooks, gives every test an `IntersectionObserver` and a `ResizeObserver` that report nothing until the test reports it with `reportIntersection` or `reportSizes`, and clears the cookies after each test; mocks `getRequest` with a request to the site, which a test replaces with `vi.mocked(getRequest).mockReturnValue`, and empties `@tanstack/react-start/server-only`, so no test mocks either of them again; a suite whose component needs a size from the start, such as the data grid or a chart, sets it with `reportElementSize` from `lib/element-size.ts`; loaded by `test.setupFiles` in the root `vite.config.ts`
- `.env.test` supplies the dummy test credentials. Vite+ loads them through `test.env`; Cloudflare loads them for its named `test` environment.
- `mocks/cloudflare.ts` and `mocks/wrksz-themes.ts` — local binding and theme adapters used across suites
- `mocks/resend.ts` and `mocks/polar.ts` — strict doubles of the Resend and Polar APIs, each an `origin`, `respond` and `reset` in a list of its provider's doubles (`RESEND_PROVIDER_DOUBLES`, `POLAR_PROVIDER_DOUBLES`); `DOUBLES` in `mocks/providers.ts` imports each list, along with `AUTH_PROVIDER_DOUBLES` from `mocks/auth.providers.ts`, routes `fetch` to them and resets them
- `CATALOGUES` in `mocks/polar.ts` — the Polar catalogue each feature sells, imported from its module's `__test__/fixtures/<feature>.polar-catalogue.ts` (today `LICENSE_POLAR_CATALOGUE`), which the Polar double seeds on every reset
- `mocks/auth.providers.ts`, `mocks/github.ts` and `mocks/analytics-engine.ts` — the doubles of GitHub, Google, Have I Been Pwned, the GitHub App API and Analytics Engine
- `mocks/cache.ts` (`stubEdgeCache`, `edgeCache`), `mocks/canvas.ts` (`stubImageEncoding`), `mocks/changelog-pages.ts`, `mocks/docs-search.ts` and `mocks/fumadocs-collections.ts` — stand-ins for the Workers cache, the browser's image encoding and the modules the build generates
- `render/` — `renderWithRouter` (`render.tsx`), `renderPage` (`page.tsx`) and `TestMessages` (`test-messages.tsx`)
- `worker.ts`, `failing-tables.ts`, `request-timing.ts` and `d1-calls.ts` — the entry of the test Worker, a request header that fails every D1 call on one table, and the record of slow requests
- `lib/` — small shared helpers imported from many suites (queries, sessions and the request for the session, routes, clocks, form and file fields, media queries, observers, temporary Git repositories and programs, Polar models and signed webhooks); [Writing tests](../../../content/docs/testing/writing-tests.en-US.mdx#shared-helpers) lists the ones to reuse

Everything else is colocated with its owner.

## Commands

```bash
bun run test
bun run test:watch
bun run test:unit
bun run test:component
bun run test:integration
bun run test:coverage
bun run test:e2e:smoke
```

Use `bun run test`, not `bun test`: Vitest owns the projects, environments and setup files. `bun run test:coverage` enforces 100% statements, branches, functions, and lines. Cover real behaviour with tests and delete branches that can never run instead of stubbing globals to reach them. Pending states hold the mocked request open with `Promise.withResolvers()`, assert the pending UI, then resolve inside `act` and assert the idle UI.

## Server and client sides

TanStack Start picks the side from the environment: a server function runs where `window` is absent and is a client stub where it exists. The Vitest projects follow the same line.

| Under test                                         | Project               | How                                                                                                |
| -------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------- |
| Server functions, use cases, route loaders, `head` | `node`, `integration` | Call the use case, or load the path through `getRouter()` and assert `router.state.matches`        |
| Pages and components                               | `component`           | Give the route its loader data, or mock the `queryFn` / `mutationFn` of the options the page reads |

`lib/server-function.ts` stands in for the Start compiler. On the server side it runs the function inside a Start request context; in the `component` project a server function rejects with a message saying so, because jsdom is the browser and the browser never executes server code. `src/routes/__test__/public-pages.test.tsx` and `marketing-routes.component.test.tsx` show the two halves of one route side by side.

## Ownership

Routes in `src/routes/` compose pages and preload queries. Widgets, dialogs, forms, and table columns live one per file in `src/presentation/components/custom/` (a folder for each part of the site and its pages, such as `admin/users/`); their tests live in the nearest `__test__/` folder or in `src/routes/__test__/` when they exercise a whole route. A constant lives with the table or the vendor that owns it, and every other one in `src/modules/_core/constants/`; executable utilities live in `src/lib/`.

Use cases live in `src/modules/{table}/use-cases/`. They validate inputs and enforce their own authorization through native TanStack Start middleware. Vendor setup and adapters live in `src/integrations/{vendor}/`. Presentation components consume query/mutation options and never import database or provider clients directly.

## Provider doubles

`setup.ts` replaces `fetch` with `fetchFromProviders` before every test, so the app's own Resend and Polar SDK clients reach the doubles exactly as they reach the real APIs in production. Each double checks the request the way the provider would and answers like it:

- `mocks/resend.ts` serves `POST /emails`. It requires the `RESEND_API_KEY` bearer token, validates the body with a strict Zod schema whose fields are typed against the SDK's `EmailApiOptions`, and replays a repeated `Idempotency-Key` instead of delivering twice. `getSentEmails()` returns the delivered emails, rendered HTML included.
- `mocks/polar.ts` serves the endpoints the app calls, one row each in its `ENDPOINTS` table, with the responses and refusals of `mocks/polar-http.ts`, matched by method and by a `URLPattern` of the Polar path named in `POLAR_API`: list orders, list products, create a product with one fixed price, update a product's name, description, visibility or archive flag (`mocks/polar-products.ts`, which also holds the licence-key benefit of each product), list, create and delete discounts (`mocks/polar-discounts.ts`, which refuses a code another discount uses), list the disputes of an order, newest first (`mocks/polar-disputes.ts`, which `createPolarDispute` fills), create a checkout (`mocks/polar-checkouts.ts`, which `polarCheckouts` lists), get and update a licence key, activate it, deactivate an activation, get an order, get an order's invoice, which it answers only for an order whose `is_invoice_generated` is true (`mocks/polar-invoices.ts`), and create a customer session for a customer it holds by external ID, whose `customer_portal_url` is `TESTING.POLAR_CUSTOMER_PORTAL_PATH` (`src/modules/_core/constants/testing.ts`) on Polar's origin with the session token, as Polar's own is. Tests that call Polar's API directly build their URLs from `POLAR_API` too. It requires `POLAR_ACCESS_TOKEN`, validates bodies and queries with strict schemas typed against the SDK's `models` (the request bodies in `src/modules/_core/zod/polar-double.ts`), refuses products and discounts the organization does not have, and answers with complete `models.Checkout`, `models.Order`, `models.LicenseKeyWithActivations` and `models.LicenseKeyActivationCreated` objects. A checkout keeps the `embed_origin` it was created with, returns its success URL with `{CHECKOUT_ID}` replaced, as Polar does, and gets a `url` on Polar's checkout origin for `POLAR_SERVER`, which the browser suite answers with a page of its own (`e2e/fixtures/polar-checkout.ts`). Like Polar, it refuses to activate a key that is revoked or has used every activation, and `polarActivationConditions` returns the conditions an activation was created with. It serves any product and discount of the catalogues in `CATALOGUES`, and seeds them again on every reset: a product (`Testing["polarProduct"]` in `src/modules/_core/types/testing.ts`) is an ID, a name, a price in the currency's minor units with that currency and a recurring interval, or `null` for a one-time purchase; a discount (`Testing["polarDiscount"]`) is a percentage in basis points with its metadata and the products it applies to; and a licence-key benefit gives each order of its products a key with its activation limit. It lists products, archived or not, and discounts sorted by name, as the price snapshot asks for them, and `setPolarProductPrice` changes a product's price. The licence feature seeds its tiers in `src/modules/license/__test__/fixtures/license.polar-catalogue.ts`: the product IDs from `POLAR_PRODUCT_IDS`, the names the pricing page gives the tiers and the prices from `LICENSE_TEST_PRICES` (`licensePolarProduct` in `fixtures/polar-product.ts`, which the browser suite and the test seed read too), the licence-key activation limits from `LICENSE.ACTIVATION_LIMITS` and one regional discount for each band of `LICENSE_TEST_REGIONAL_BANDS`. A test adds a product of its own with `seedPolarCatalogue`, and `createPolarOrder({ externalCustomerId, productId })` records an order for any product in the catalogue without a checkout. `createGuestPolarOrder({ email, name, productId })` records an order whose customer has no external ID, and `setPolarCustomerExternalId({ customerId, externalId })` sets it once, as Polar does, refusing a customer that already has one or an ID another customer holds; the double then serves the order with its current customer, as Polar's `GET /v1/orders/{id}` does. Tests drive the purchase with `payPolarCheckout`, `grantPolarLicenseKey`, `refundPolarOrder`, `revokePolarLicenseKey` and `activatePolarLicenseKey`.

A request the provider would refuse or an endpoint the app does not use is answered as the provider would answer it and recorded; the shared `afterEach` fails the test if anything was recorded, even when the app swallowed the error. Any other host fails as if the machine were offline. `lib/polar.ts` builds the Polar models and signs webhooks with the Standard Webhooks scheme, for the integration suites and for `e2e/fixtures/license.ts`.

## Auth integration harness

The Better Auth suites run against the real `auth` from `src/integrations/better-auth/auth.server.ts`, with the in-memory D1 and the provider doubles as its only boundaries. `src/integrations/better-auth/__test__/fixtures/auth.harness.ts` signs up, verifies and signs in through `auth.api` with the headers a browser sends, and reads tokens from the emails the Resend double delivered. `signedInAdmin()` returns a new admin with its request headers and its cookie.

Use-case tests set the session with `signInAs({ role, userId })` and `signOut()` from `lib/session.ts`, which answer `auth.api.getSession` from `src/integrations/better-auth/__test__/fixtures/auth.session.fixture.ts`; `visitAs({ role, userId })` returns the sign-in as a function, so that a case of `it.each` carries the visitor it is about; `restoreMocks` in the root `vite.config.ts` takes the answer away after the test.

`src/modules/license/__test__/license-purchase.integration.test.ts` runs the whole purchase on the server: `startCheckout` against the Polar double, then signed `order.paid`, `benefit_grant.created`, `order.refunded` and `benefit_grant.revoked` webhooks through Better Auth's Polar endpoint, in order, out of order, twice and with bad signatures, and the activation listing and deactivation.

Better Auth hands email delivery to `waitUntil`, so suites await `flushWaitUntil()` from `mocks/cloudflare.ts` before reading `getSentEmails()`.

Browser tests use `worker.ts`, which installs the same provider doubles in the test Worker, resets them as `setup.ts` does before each test, so the Polar double holds the features' catalogues, and runs the set-ups and test endpoints the features declare in `e2e/data/<feature>.worker.ts`, each list imported by `ENTRIES` in `worker.ts`: the auth feature answers GitHub's authorization at `/__test/github/authorize`, which checks the `client_id` and `redirect_uri` and redirects to the callback with the test identity's code that `approveGitHub` sends it, the licence feature gives the Polar double the licence keys of the seeded `TEST_LICENSE` and `TEST_CLI_LICENSES`, each with its activation, Resend exposes captured email payloads at `/__test/emails?to=...`, allowing Playwright to follow the actual verification link, and the newsletter feature a subscriber's state at `/__test/newsletter?email=...`. This endpoint and provider interception belong only to the test entry; deployed builds use `src/server.ts`. `worker.ts` also runs each request through `timeRequest` from `request-timing.ts` and times every D1 and `fetch` call, so a request slower than `TESTING.SLOW_REQUEST_MS` writes a `[slow request]` line that names what it waited for.

## Vite+ and the browser test app

`vp test` runs the Node, integration, and jsdom projects from the `test` block of `vite.config.ts`. It uses only the React transform; it does not start a Worker or contact remote bindings.

Playwright runs the built application through `vp preview`. `build:test` builds with `--mode test`, for which the root `cloudflare.config.ts` returns the test Worker: its entry point and local D1, KV and R2 bindings. The Build Output records the mode, so `vp preview --mode test` serves that Worker and reads the secrets it declares from `.env.test`. No custom `E2E` flag, dotenv parser, or shell sourcing is needed.

Local D1 migrations (`cf d1 migrations apply --local`), seeding (`src/lib/local/local-platform.ts`), and the preview server all use `.cloudflare/test-state`; `db:reset:test` deletes it, then migrates and seeds it again. No mode connects a remote binding during development or tests.

```sh
bun run db:reset:test
bun run build:test
bun run start:test
```

Reference: [Vite+ testing](https://viteplus.dev/guide/test), [Cloudflare local environment variables](https://developers.cloudflare.com/workers/local-development/environment-variables/).
