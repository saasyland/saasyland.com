import { Database } from "bun:sqlite"
import { existsSync, readdirSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { databaseId, localStateArguments } from "~/src/platform/cloudflare-config"
import { PACKAGE_EXECUTABLE, packageExecutable } from "~/src/platform/executables"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { databaseFile } from "~/scripts/local-database"
import { runCommand, scriptArguments } from "~/scripts/run-command"

export const MIGRATIONS_COMMAND = {
  APPLY: "apply",
  LIST: "list",
} as const

const MIGRATION_EXTENSION = ".sql"
const APPLIED_MIGRATIONS = "SELECT name FROM d1_migrations"

export const hasPendingLocalMigrations = (file: string, migrations: readonly string[]): boolean => {
  if (!existsSync(file)) {
    return true
  }

  const database = new Database(file, { readonly: true })

  try {
    const applied = new Set(
      database
        .query<{ name: string }, []>(APPLIED_MIGRATIONS)
        .all()
        .map(({ name }) => name),
    )

    return migrations.some((migration) => !applied.has(migration))
  } catch {
    return true
  } finally {
    database.close()
  }
}

const argumentsSchema = zod.tuple([zod.enum(MIGRATIONS_COMMAND), zod.enum(ENVIRONMENT)])

export const migrationsArguments = (command: string, mode: string): string[] => [
  "exec",
  "cf",
  "d1",
  "migrations",
  command,
  databaseId(mode),
  "--dir",
  DRIZZLE_PROJECT.out,
  ...localStateArguments(mode),
]

if (import.meta.main) {
  const [command, mode] = argumentsSchema.parse(scriptArguments())
  const migrations = readdirSync(DRIZZLE_PROJECT.out).filter((name) => name.endsWith(MIGRATION_EXTENSION))

  if (
    command === MIGRATIONS_COMMAND.APPLY &&
    mode === ENVIRONMENT.DEVELOPMENT &&
    !hasPendingLocalMigrations(databaseFile(databaseId(mode)), migrations)
  ) {
    console.log("No migrations to apply to the local database.")
  } else {
    process.exitCode = runCommand(packageExecutable(PACKAGE_EXECUTABLE.VP), migrationsArguments(command, mode)).status
  }
}
