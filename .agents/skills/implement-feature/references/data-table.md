# Data tables

Build or change an admin or workspace table as the one DataGrid with an <entity>-columns.tsx hook, rows from a server query or memory, a matching skeleton and translated labels, when a list has columns.

## Read first

- `content/docs/conventions/forms-and-tables.en-US.mdx`, section "Tables", for the props and the columns hook.
- `content/docs/guides/add-a-data-table.en-US.mdx` for the columns, the server request, the skeleton and the messages.
- `src/presentation/components/custom/admin/payments/order-columns.tsx` as the complete columns hook to copy, and `src/routes/admin.courses.index.tsx` for a grid on a page.
- The vendor skill `table-state` for TanStack Table's state.

## Steps

- Render the one `DataGrid` from `src/presentation/components/custom/data-grid/data-grid.tsx` directly on the page. Its props cover search, filters, sorting, layout, selection, CSV export and empty states, so write no table, header, toolbar or pagination of your own.
- Write a `use<Entity>Columns` hook in `src/presentation/components/custom/<area>/<entity>-columns.tsx` with `createColumnHelper<Table["features"], Row>()`, the row type from the module interface, and the columns returned from `useMemo`.
- Give each column a translated string `header`, `meta.filter` for its filter kind, `meta.hidden` or `meta.pinned` for the default layout and `meta.export` for its CSV text. Set `enableSorting: false` on a column the server cannot sort by.
- Write each cell as a component in its own file beside the columns, `<entity>-<column>-cell.tsx`, that takes the value it shows and reads its own translations and, for actions, its own mutations; render it from an arrow function in the column, keep a few lines of markup without hooks inline there, reuse the shared cells of `src/presentation/components/custom/data-grid/`, and end each row with an `<entity>-actions.tsx` that renders `RowMenu`, in a display column whose ID is `TABLE.ACTIONS_COLUMN_ID`.
- Keep the starting widths in one constant in `src/presentation/styles/column-sizes/<feature>.ts`, such as `ORDER_COLUMN_SIZES` in `src/presentation/styles/column-sizes/payments.ts`, and import it in the columns file and the skeleton, so the skeleton draws the same widths without loading the columns.
- Pass `query` for rows that live in a database table and `data` only for rows already in memory. The query's Zod schema takes the grid's request as it is and reuses the pagination, ordering, search and range fields of `src/modules/_core/zod/`. End the `orderBy` of its server function with a unique column, such as `desc(order.id)`, so that no row is on two pages or on none.
- Await the rows the address asks for in the route's loader, as `src/routes/admin.courses.index.tsx` does: it takes `tables` from the context, where `/admin` puts it, and `addressRequest({ id, tables })` builds the grid's first request. The loader names no `loaderDeps`, so it runs only when the page opens, and the grid loads every later view itself. The grid reads the rows with `useQuery`, so the loader awaits them instead of streaming them.
- Keep the grid's search, filters, sorting and page out of your own state: the grid keeps them in the `tables` parameter of the address under its `id`. A route outside `/admin` declares `tables: searchParamsZodSchemas.tables()` in its `validateSearch`.
- Render `DataGridPending` in the route's `pendingComponent`, with one cell skeleton and width per visible column.
- Put the column labels, filter options and the `empty` message in the page's namespace in all nine locales, and show only rows from a real source.
- Invalidate the module's query keys after every mutation that changes the rows.
- Add an admin grid's page to `GRID_PAGES` in `e2e/specs/text-layout.spec.ts`, and list the grid's flows in `e2e/data/<feature>.flows.ts`.

## Done when

- `bun run check:types`, `bun run check:i18n` and `bun run check:flows` exit 0.
- `bun run test:coverage` exits 0 at 100%.
- The page's browser specs and `e2e/specs/text-layout.spec.ts` pass on a free port from 3020 to 3029, with every header inside its column on a phone in every locale.

## Mistakes these steps prevent

- Per-page tables kept multiplying until every admin table moved onto the one `DataGrid` and the older `DataTable` was deleted (#350).
- The dashboard's newest users passed one page of rows as `data`, so its search and filters saw only that page until the grid took a server `query` (#388).
- Column headers broke inside a word until a browser test checked every admin table in every language; a new grid joins that test (#368).
- Admin screens showed sample figures that no data backed until #259: build a screen once its data has a source.

## Not covered by checks

- Whether the page renders the one `DataGrid`; no lint rule flags a hand-written table.
- Whether a grid over a whole database table takes `query` instead of `data`.
- Whether the skeleton's columns and widths match the grid.
