# Routes

Add or change a page or layout route with its path in ROUTES, its namespace, its loader, streamed sections, a skeleton, its head and its menu entry, when a file in src/routes changes.

## Read first

- `content/docs/conventions/routes.en-US.mdx` for page and layout routes, streamed sections, option order, search params, skeletons and paths.
- `content/docs/conventions/data-fetching.en-US.mdx` for query options, query keys and what a loader awaits.
- `src/routes/admin.courses.index.tsx` as the page to copy, `src/routes/admin.index.tsx` for a page that streams, and `src/routes/admin.courses.tsx` for a layout.
- The vendor skill `react-start` for TanStack Start's routes, loaders and streaming.

## Steps

- Add the path to `ROUTES` in `src/routes.ts` as a full literal string under keys that follow the URL, with `INDEX` for a page that is also a parent and `BASE` for a parent that is no page. Links and redirects read `ROUTES`, never a path literal, and `src/routes.ts` imports nothing.
- Decide whether the page renders on each request. Pages under `/admin`, `/app`, `/auth` and the other parents in `REQUEST_RENDERED_ROUTES` already do; list a new request-rendered parent there, and let every other page be prerendered.
- Define the component first as a local `<Name>Page`, and put widgets, forms, dialogs and columns in `src/presentation/components/custom/<area>/`.
- Create `messages/<locale>/pages.<feature>.<page>.json` in all nine locales, starting with `metadata.title` and `metadata.description`, add its name to `NAMESPACES` in `src/integrations/use-intl/i18n.namespaces.ts` and name it in the route's `staticData: { namespace: NAMESPACES.PAGES.<FEATURE>.<PAGE> }`.
- In the loader, await only the data the loader or a `useQuery` reads, such as a `DataGrid`'s first page, with `staleTime: "static"`, and return page data. The root route loads the page's texts, so no loader does, and a page without data has no loader.
- Start every other query before the `Promise.all` with `void attemptAsync(() => …)` from `src/lib/errors/result.ts`, and read it with `useSuspenseQuery` inside a `Suspense` whose fallback is that section's skeleton.
- Set `head: pageHead`, without arguments. A page titled after a record awaits its query, whose server function throws `notFound()` when there is no record, and returns `metadata: { title }` from its loader.
- Order the options as the router infers them: `validateSearch`, `search`, `loaderDeps`, `context`, `beforeLoad`, `loader`, then `head`, and the rest alphabetically. Declare arrays and objects as constants above `createFileRoute`.
- Build `validateSearch` as a `zod.object` of the entries of `searchParamsZodSchemas` (`src/modules/_core/zod/search-params.ts`). Read a parameter with `Route.useSearch()` in the route file, `getRouteApi(<route>).useSearch()` in a component of one route and `useSearch({ strict: false })` in a component of several, never from `location.search`, and never pass it on as a prop.
- Give the route a `pendingComponent` from its area's `*-pending.tsx` that mirrors the page with `Skeleton`, its list lengths taken from the page's constants. A skeleton imports only skeletons, primitives and constants, never a form or the file that holds one.
- Name the permission an admin page needs in `staticData`, such as `permission: { order: ["read"] }`: `requireAdmin` on the `/admin` layout and the menus both read it there. Put any other guard in the `beforeLoad` of the layout that owns the pages, and keep every server function the page calls authorized on its own.
- Name a query `<noun>Query` and read it in a loader with `staleTime: "static"`, unless the page must never show older data or the loader needs the data itself.
- In a layout, name every namespace its pages and their components share in `staticData.sharedNamespaces`, and render an `<Outlet />` in `<Name>Layout`.
- Add a menu entry to `admin-navigation.ts`, `app-navigation.ts` or `site-navigation.ts` in `src/modules/_core/constants` with its `to`, the full message key in `label`, kept in `messages/<locale>/navigation.<feature>.json`, and, in the console or the workspace, its icon.
- Render dates, numbers and the time with `useFormat`, not `new Date()` or the runtime's locale, so the server and the browser print the same text.
- Add the page to `e2e/data/<feature>.pages.ts` and its flows to `e2e/data/<feature>.flows.ts`, each with the Playwright test that performs it.
- For a prerendered page, keep the search title between 30 and 60 columns and the description between 70 and 155; the build refuses others.

## Done when

- `bun run check:types`, `bun run check:i18n` and `bun run check:flows` exit 0.
- `bun run test:coverage` exits 0 at 100%.
- `bun run build:test` exits 0, which checks every prerendered page's search title and description.
- The browser specs that visit the page pass on a free port from 3020 to 3029, and `bun run dev` shows the page without a hydration warning in the browser console.

## Mistakes these steps prevent

- `PreferencesCardPending`, exported from the form's own file, carried TanStack Form into every page's entry script; skeletons live in their own `*-pending.tsx` (#200).
- Render code that read the clock or the runtime's locale printed other text in the browser than on the server and broke hydration (#201).
- Routes that declared `head` before `loader` typed the loader data by hand; `head` now follows `loader` in the router's order (#398).
- An admin page for a record that does not exist carried only the site's name as its title until its head titled it as not found (#388).
- Loaders that awaited every query held `/admin` and `/admin/products` until Polar answered; they now await only the first flush and stream the rest (#417).

## Not covered by checks

- Whether the loader awaits only what the first flush needs, and whether a streamed query is one that no `useQuery` reads.
- Whether a relative time of a streamed query counts from the `readAt` its server function returns, because the browser sets the `dataUpdatedAt` of a streamed query on its own clock.
- Whether the skeleton has the page's layout, cards and row counts.
- Whether the page fits a 360 px window in all nine locales.
