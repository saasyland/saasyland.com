---
name: changing-the-database-schema
description: Changes a Drizzle table in SaaSy Land and prepares its generated D1 migration for a person to approve, applied only to the local databases. Use when editing a *.schema.ts file or anything in the migrations folder.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/guides/database-migrations.en-US.mdx` for the workflow, the commands and the schema conventions.
- `content/docs/tooling/database.en-US.mdx` for column lengths, the local seed and the test database.
- `src/integrations/drizzle-orm/__test__/migrations.test.ts` for how a migration that changes an existing table is tested.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Check that the task gives a person's go-ahead for a migration. `src/integrations/drizzle-orm/migrations/` is applied to production databases and cannot be undone, so it is under human review; without the go-ahead, prepare the schema change and ask before you generate anything.
- [ ] Change only `<table>.schema.ts`; for a new table, export it from `src/integrations/drizzle-orm/drizzle.schemas.ts` as well.
- [ ] Add a column to an existing table as nullable or with a default, so the rows already in preview and production stay valid.
- [ ] Keep a column's declared length when a limit changes, and raise the limit in the module's constants and Zod schema instead.
- [ ] Use `db.batch([...])` or a single statement where an operation must be atomic; D1 has no interactive transactions.
- [ ] Run `bun run db:generate` and read the SQL it writes. Keep the file as drizzle-kit wrote it, and change a migration that is already on `main` only by generating a new one.
- [ ] Apply it with `bun run db:migrate:local`, then recreate the browser suite's database with `bun run db:reset:test`.
- [ ] When the migration changes an existing table, add a `describe` block to `src/integrations/drizzle-orm/__test__/migrations.test.ts` that checks what it adds and that every earlier table, index and row stays as it was.
- [ ] Copy data that older rows need from a provider with a script that runs once per environment, as `scripts/backfill-order-terms.ts` does behind `bun run orders:backfill:<environment>`, not inside the migration.
- [ ] Give the seed scripts (`scripts/seed-local.ts`, `scripts/seed-test.ts`) and `e2e/data/` a value for every new required column, written with the module's named constants.
- [ ] Leave remote databases to a person: run no `db:migrate:preview`, `db:migrate:production` or command with `--remote`. The deploy applies migrations before the new Worker goes live.
- [ ] Say in the commit message and the pull request that the change touches a path under human review.

## Done when

- `bun run db:migrate:local` and `bun run db:reset:test` exit 0 on a fresh checkout of the branch.
- `bun run test` exits 0, with the D1-backed tests running against the migrated schema.
- `bun run check:types` exits 0.
- A person has approved the migration, and the pull request carries the `human-review-approved` label, which only a person adds.

## Gotchas

- A newly pulled migration made local pages fail with `no such table` until `bun run dev` and `bun run db:seed:local` learned to apply pending migrations first (#553).
- SQLite does not enforce a declared text length and drizzle-kit changes one by copying the whole table, so the email limit was raised in the Zod schemas while the columns kept their lengths (#287).

## Enforced by

- `src/integrations/drizzle-orm/__test__/migrations.test.ts`
- `src/integrations/drizzle-orm/__test__/schema.test.ts`
- `src/integrations/drizzle-orm/__test__/d1.integration.test.ts`
- `src/integrations/drizzle-orm/__test__/drizzle.config.test.ts`
- `scripts/check-human-review.ts`
- `.claude/settings.json`
- `bun run check:types`

## Not covered by checks

- Whether `bun run db:generate` would write another migration: no check compares the schema with the committed migrations.
- Whether the migration is safe on a database that already holds data, beyond what `migrations.test.ts` checks.
- Whether preview and production need a backfill for the rows they already hold.

## Docs

- `/docs/agents/skills/changing-the-database-schema`
