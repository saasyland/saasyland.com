import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { DatabaseSync } from "node:sqlite"
import * as zod from "zod"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"
import { readMigrations } from "~/src/integrations/drizzle-orm/drizzle.migrations"

import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

export const LAST_UNCHECKED_MIGRATION = "20261219153000_fancy_felicia_hardy.sql"

export const MIGRATION_RULE =
  "A migration works with the code before it and the code after it, because the deploy applies it while the old Worker still runs. Add first, and drop or rename in a later release: content/docs/guides/database-migrations.en-US.mdx#older-code"

const tableSchema = zod.object({ columns: zod.looseObject({}) })
const snapshotSchema = zod.object({ tables: zod.record(zod.string(), tableSchema) })

const databaseColumns = (database: DatabaseSync): Set<unknown> => {
  const rows = database.prepare("SELECT t.name || '.' || c.name AS name FROM sqlite_schema t, pragma_table_info(t.name) c").all()

  return new Set(rows.map((row) => row["name"]))
}

const schemaColumns = ({ directory, migration }: { readonly directory: string; readonly migration: string }): string[] => {
  const snapshot = readFileSync(join(directory, "meta", migration.replace(/_.+/u, "_snapshot.json")), "utf8")
  const { tables } = snapshotSchema.parse(JSON.parse(snapshot))

  return Object.entries(tables).flatMap(([table, { columns }]) => Object.keys(columns).map((column) => `${table}.${column}`))
}

export const findMigrationProblems = (directory: string): string[] => {
  using database = new DatabaseSync(":memory:")
  let usedColumns: readonly string[] = []

  const losses = readMigrations(directory).flatMap(({ name, sql }) => {
    database.exec(sql)
    const kept = databaseColumns(database)
    const lost = usedColumns.filter((column) => !kept.has(column))
    usedColumns = schemaColumns({ directory, migration: name })

    return lost.map((column) => ({ column, name }))
  })

  return losses
    .filter(({ name }) => name > LAST_UNCHECKED_MIGRATION)
    .map(({ column, name }) => `${name} takes away ${column}, which the code before it still uses`)
}

const PASSED = "✅ No migration takes away what the code before it still uses."

export const checkMigrations = (root = process.cwd()): void => {
  const problems = findMigrationProblems(join(root, DRIZZLE_PROJECT.out))

  reportProblems({ passed: PASSED, problems: problems.map((problem) => `${problem}. ${MIGRATION_RULE}`) })
}

runProgram({ main: checkMigrations, meta: import.meta })
