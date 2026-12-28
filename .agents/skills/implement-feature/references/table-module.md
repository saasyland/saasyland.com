# Table modules

Add a database table as a src/modules/<table> folder with its Drizzle schema, constants, Zod schemas, types interface, use cases and tests, when a change needs a new database table.

## Read first

- `content/docs/guides/add-a-module.en-US.mdx` for the files and the order to write them in.
- `content/docs/conventions/modules.en-US.mdx` for what a module may hold and what stays out of `_core`.
- `src/modules/category` as the smallest complete module to copy, and `src/modules/course` for concern files.

## Steps

- Confirm the data needs a table of its own. Code that owns no table goes to `src/lib/<topic>/<name>.ts` or the one route that uses it, not to a new module folder.
- Create `src/modules/<table>/` named after the table, with `<table>.constants.ts`, `<table>.schema.ts`, `<table>.zod.ts` and `<table>.types.ts` copied from `src/modules/category`.
- Name every status, kind and column length once in the one object of `<table>.constants.ts`, with the tuple an enum column takes and the `QUERY_KEYS` and `MUTATION_KEYS` entries, such as `COURSE.QUERY_KEYS`, whose keys start with the module name. The file holds no type, function or `satisfies` (`src/__test__/constants-files.test.ts`), and its entries stay in alphabetical order, one built from others right after the last of them (`src/__test__/source-layout.test.ts`).
- Build the table from those constants: snake_case column names, a `text` primary key filled with `v7()` in the insert use case, an enum default such as `CATEGORY.KIND.CATEGORY` instead of a string, and `...timestamps()` from `src/integrations/drizzle-orm/drizzle.columns.ts` as the last entry; the modules page names the few tables that take less.
- Export the table, and its relations if it has any, from `src/integrations/drizzle-orm/drizzle.schemas.ts`; a table missing there gets no migration.
- Generate and apply the migration as `database-schema.md` describes; the migrations folder is under human review.
- Write one input schema per operation in `<table>.zod.ts`, imported as `import * as zod from "zod"`, with its limits from the constants and its messages as keys of `messages/<locale>/<table>.validations.json` in every locale. Take tuples and limits from the constants file and import nothing from Drizzle or `<table>.schema.ts`, because forms load this file in the browser.
- Declare one interface named after the module in `<table>.types.ts`: `select`, `insert` and one key per Zod schema, so server functions type their input as `Module["operation"]`.
- Add each operation as `use-cases/<verb>-<noun>.ts` as `server-function.md` describes.
- When the operations need a permission, add its statement to `APP_STATEMENTS` and its grants to `ROLES` in `src/integrations/better-auth/auth.access.ts`. That folder is under human review: name it, with the reason, in the commit message and the pull request, because a person reads it before the merge.
- Describe every file beyond the standard set, such as `<table>.<concern>.ts`, on the Module catalog page, `content/docs/reference/modules.<locale>.mdx`, in every locale.
- When the table belongs to an optional feature, name its folder in `src/modules/_core/constants/optional-feature.ts` beside the feature's other modules.
- Add `__test__/<table>.schema.test.ts`, `<table>.zod.test.ts` and `<table>.types.test.ts`, and a test for every use case in `use-cases/__test__/`. Seed scripts, tests and e2e data import the named constants instead of repeating a stored value.

## Done when

- `bun run check:types` exits 0.
- `bun run test:coverage` exits 0 at 100% for lines, statements, functions and branches, `src/__test__/module-tables.test.ts` included.
- `bun run check:features` exits 0 when the table belongs to an optional feature.
- The migration that creates the table sits in `src/integrations/drizzle-orm/migrations/`, and a person has approved it.

## Mistakes these steps prevent

- Enum tuples in `.schema.ts` files and Zod schemas derived from the tables sent `drizzle-orm` to every page; tuples live in `.constants.ts`, and `.zod.ts` imports no Drizzle (#185).
- Status strings repeated across files and timestamp columns written per table drifted apart until each value became one named constant and every table took `...timestamps()` (#124).
- Inputs typed as `Parameters<typeof fn>[0]["data"]` or as a repeated `zod.input<...>` drifted from the schemas until every module got its one interface (#98).
- The Module catalog left out module files until it was printed from the code and a test compared its list with the files on disk (#314).
- Catalogues moved out of `_core` had to come back, because Zod fields are built from them; `_core` holds only what schemas and use cases are built from (#380).

## Not covered by checks

- Whether the data needs a table of its own rather than a column on an existing one.
- Whether every table ends its columns with `...timestamps()`; only review sees one that does not.
- Whether the permission statement grants exactly what the operations need; a person reviews `auth.access.ts`.
- Whether the seed, the tests and the e2e data use the named constants instead of strings.
