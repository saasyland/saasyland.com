# Schema changes

Change a Drizzle table and prepare its generated D1 migration for a person to approve, applied only to the local databases, when a *.schema.ts file or anything in the migrations folder changes.

## Read first

- `content/docs/guides/database-migrations.en-US.mdx` for the workflow, the commands and the schema conventions.
- `content/docs/tooling/database.en-US.mdx` for column lengths, the local seed and the test database.
- `src/integrations/drizzle-orm/__test__/migrations.test.ts` for how a migration that changes an existing table is tested.

## Steps

- Generate a migration only when the task needs one. `src/integrations/drizzle-orm/migrations/` is applied to production databases and cannot be undone, so it is under human review: a person reads the SQL before the merge.
- Change only `<table>.schema.ts`; for a new table, export it from `src/integrations/drizzle-orm/drizzle.schemas.ts` as well.
- Add a column to an existing table as nullable or with a default, so the rows already in preview and production stay valid.
- Add first, and drop or rename in a later release, because the old Worker still runs while the migration applies; `bun run check:migrations` fails a migration that takes away a column that the code before it uses.
- Keep a column's declared length when a limit changes, and raise the limit in the module's constants and Zod schema instead.
- Use `db.batch([...])` or a single statement where an operation must be atomic; D1 has no interactive transactions.
- Run `bun run db:generate` and read the SQL it writes. Keep the file as drizzle-kit wrote it, and change a migration that is already on `main` only by generating a new one.
- Apply it with `bun run db:migrate:local`, then recreate the browser suite's database with `bun run db:reset:test`.
- When the migration changes an existing table, add a `describe` block to `src/integrations/drizzle-orm/__test__/migrations.test.ts` that checks what it adds and that every earlier table, index and row stays as it was.
- Fill in what older rows or their files lack with a script that runs once per environment, as `scripts/backfill-course-cover-copies.ts` does behind `bun run covers:backfill:<environment>`, which a person runs; agents never run a backfill against preview or production. Keep this out of the migration.
- Give the seed scripts (`scripts/seed-local.ts`, `scripts/seed-test.ts`) and `e2e/data/` a value for every new required column, written with the module's named constants.
- Never apply a migration to preview or production yourself: run no `db:migrate:preview`, `db:migrate:production`, or `cf d1 migrations apply` without `--local`. CI applies the migrations of every commit merged to `main` to preview and production before their Workers deploy, so nothing stands between the merge and the production database.
- Say in the commit message and the pull request that the change touches a path under human review.

## Done when

- `bun run db:migrate:local` and `bun run db:reset:test` exit 0 on a fresh checkout of the branch.
- `bun run check:migrations` exits 0.
- `bun run test` exits 0, with the D1-backed tests running against the migrated schema.
- `bun run check:types` exits 0.
- A person has read the migration, and the pull request carries the `human-review-approved` label, which only a person adds.

## Mistakes these steps prevent

- A newly pulled migration made local pages fail with `no such table` until `bun run dev` and `bun run db:seed:local` learned to apply pending migrations first (#553).
- SQLite does not enforce a declared text length and drizzle-kit changes one by copying the whole table, so the email limit was raised in the Zod schemas while the columns kept their lengths (#287).

## Not covered by checks

- Whether `bun run db:generate` would write another migration: no check compares the schema with the committed migrations.
- Whether the migration is safe on a database that already holds data, beyond what `migrations.test.ts` checks.
- Whether preview and production need a backfill for the rows they already hold.
