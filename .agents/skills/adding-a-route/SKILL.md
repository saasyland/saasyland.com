---
name: adding-a-route
description: Adds or changes a SaaSy Land page or layout route with its path in ROUTES, its namespace, one Promise.all loader, streamed sections, skeleton, head and menu entry. Use when adding or changing a file in src/routes.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/conventions/routes.en-US.mdx` for page and layout routes, streamed sections, option order, search params, skeletons and paths.
- `content/docs/conventions/data-fetching.en-US.mdx` for query options, query keys and what a loader awaits.
- `src/routes/admin.courses.index.tsx` as the page to copy, `src/routes/admin.index.tsx` for a page that streams, and `src/routes/admin.courses.tsx` for a layout.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Add the path to `ROUTES` in `src/routes.ts` as a full literal string under keys that follow the URL, with `INDEX` for a page that is also a parent and `BASE` for a parent that is no page. Links and redirects read `ROUTES`, never a path literal, and `src/routes.ts` imports nothing.
- [ ] Decide whether the page renders on each request. Pages under `/admin`, `/app`, `/auth` and the other parents in `REQUEST_RENDERED_ROUTES` already do; list a new request-rendered parent there, and let every other page be prerendered.
- [ ] Define the component first as a local `<Name>Page`, and put widgets, forms, dialogs and columns in `src/presentation/components/custom/<area>/`.
- [ ] Declare `const NAMESPACE = "pages.<feature>.<page>"` directly above `export const Route`, and create `messages/<locale>/pages.<feature>.<page>.json` in all nine locales, starting with `metadata.title` and `metadata.description`.
- [ ] In the loader, await in one `Promise.all` only `loadPageMetadata`, `preloadNamespaces` and the data the loader or a `useQuery` reads, such as a `DataGrid`'s first page, with `staleTime: "static"`.
- [ ] Start every other query before the `Promise.all` with `void` and `.catch(noop)`, and read it with `useSuspenseQuery` inside a `Suspense` whose fallback is that section's skeleton.
- [ ] Set `head: pageHead(ROUTES.X)`; a page titled after a record awaits it with `.catch(rethrowAsNotFound)` and uses `recordHead(...)`.
- [ ] Order the options as the router infers them: `validateSearch`, `loaderDeps`, `context`, `beforeLoad`, `loader`, then `head`, and the rest alphabetically. Declare arrays and objects as constants above `createFileRoute`.
- [ ] Build `validateSearch` as a `zod.object` of `searchText`, `searchFlag`, `searchParam` and `searchChoice` from `src/lib/search-params.ts`.
- [ ] Give the route a `pendingComponent` from its area's `*-pending.tsx` that mirrors the page with `Skeleton`, its list lengths taken from the page's constants. A skeleton imports only skeletons, primitives and constants, never a form or the file that holds one.
- [ ] Put a guard in the `beforeLoad` of the layout that owns the pages, such as `requirePermission(PERMISSION)` with the same `PERMISSION` in `staticData`, and keep every server function the page calls authorized on its own.
- [ ] In a layout, declare `NAMESPACES` with every namespace its pages and their components need, and render an `<Outlet />` in `<Name>Layout`.
- [ ] Add a menu entry to `src/data/navigation.ts` with its `to`, the full message key in `label`, kept in `messages/<locale>/navigation.<feature>.json`, and, in the console or the workspace, its icon.
- [ ] Render dates, numbers and the time through the translations, not `new Date()` or the runtime's locale, so the server and the browser print the same text.
- [ ] Add the page to `e2e/data/<feature>.pages.ts` and its flows to `e2e/data/<feature>.flows.ts`, each with the Playwright test that performs it.
- [ ] For a prerendered page, keep the search title between 30 and 60 columns and the description between 70 and 155; the build refuses others.

## Done when

- `bun run check:types`, `bun run check:i18n` and `bun run check:flows` exit 0.
- `bun run test:coverage` exits 0 at 100%.
- `bun run build:test` exits 0, which checks every prerendered page's search title and description.
- The browser specs that visit the page pass on a free port from 3020 to 3029, and `bun run dev` shows the page without a hydration warning in the browser console.

## Gotchas

- `PreferencesCardPending`, exported from the form's own file, carried TanStack Form into every page's entry script; skeletons live in their own `*-pending.tsx` (#200).
- Render code that read the clock or the runtime's locale printed other text in the browser than on the server and broke hydration (#201).
- Routes that declared `head` before `loader` typed the loader data by hand; `head` now follows `loader` in the router's order (#398).
- An admin page for a record that does not exist carried only the site's name as its title until `recordHead` titled it as not found (#388).
- Loaders that awaited every query held `/admin` and `/admin/products` until Polar answered; they now await only the first flush and stream the rest (#417).

## Enforced by

- `src/__test__/routes.test.ts`
- `src/__test__/source-layout.test.ts`
- `src/data/__test__/navigation.test.ts`
- `src/presentation/components/custom/__test__/pending-imports.test.ts`
- `hydration/no-clock-or-locale-in-render`
- `scripts/code-style-lint-plugin.ts`
- `scripts/generate-seo-files.ts`
- `scripts/verify-build.ts`
- `bun run check:i18n`
- `bun run check:flows`
- `bun run build:test`

## Not covered by checks

- Whether the loader awaits only what the first flush needs, and whether a streamed query is one that no `useQuery` reads.
- Whether the skeleton has the page's layout, cards and row counts.
- Whether the page fits a 360 px window in all nine locales.

## Docs

- `/docs/agents/skills/adding-a-route`
