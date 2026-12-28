import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { DatabaseSync } from "node:sqlite"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"
import { readMigrations } from "~/src/integrations/drizzle-orm/drizzle.migrations"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const databaseColumns = (database: DatabaseSync): Set<unknown> => {
  const rows = database.prepare("SELECT t.name || '.' || c.name AS name FROM sqlite_schema t, pragma_table_info(t.name) c").all()

  return new Set(rows.map((row) => row["name"]))
}

const schemaColumns = ({ directory, migration }: { readonly directory: string; readonly migration: string }): string[] => {
  const snapshot = readFileSync(join(directory, "meta", migration.replace(/_.+/u, "_snapshot.json")), "utf8")
  const { tables } = checksZodSchemas.snapshot.parse(JSON.parse(snapshot))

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
    .filter(({ name }) => name > CHECKS.MIGRATIONS.LAST_UNCHECKED)
    .map(({ column, name }) => `${name} takes away ${column}, which the code before it still uses`)
}

const PASSED = "✅ No migration takes away what the code before it still uses."

export const checkMigrations = (root = process.cwd()): void => {
  const problems = findMigrationProblems(join(root, DRIZZLE_PROJECT.out))

  reportProblems({ passed: PASSED, problems: problems.map((problem) => `${problem}. ${CHECKS.MIGRATIONS.RULE}`) })
}

runProgram({ main: checkMigrations, meta: import.meta })
