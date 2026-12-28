import { Database } from "bun:sqlite"
import { existsSync, readdirSync } from "node:fs"
import process from "node:process"

import { D1 } from "~/src/integrations/cloudflare-d1/d1.constants"
import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Environment } from "~/src/modules/_core/types/environment"

import { attempt } from "~/src/lib/errors/result"
import { databaseFile } from "~/src/lib/local/local-database"
import { packageExecutable, runCommand, runProgram, scriptArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"

const MIGRATION_EXTENSION = ".sql"
const APPLIED_MIGRATIONS = "SELECT name FROM d1_migrations"

export const hasPendingLocalMigrations = ({
  file,
  migrations,
}: {
  readonly file: string
  readonly migrations: readonly string[]
}): boolean => {
  if (!existsSync(file)) {
    return true
  }

  using database = new Database(file, { readonly: true })
  const applied = attempt(() => database.query<{ name: string }, []>(APPLIED_MIGRATIONS).all())

  if (applied.ok) {
    const names = new Set(applied.value.map(({ name }) => name))

    return migrations.some((migration) => !names.has(migration))
  }

  return true
}

export const migrationsArguments = ({ command, mode }: { readonly command: string; readonly mode: Environment["name"] }): string[] => [
  "exec",
  "cf",
  "d1",
  "migrations",
  command,
  databaseId(mode),
  "--dir",
  DRIZZLE_PROJECT.out,
  ...WORKERS.LOCAL_STATE_ARGUMENTS[mode],
]

const main = (): void => {
  const [command, mode] = scriptsZodSchemas.migrationsArguments.parse(scriptArguments())
  const migrations = readdirSync(DRIZZLE_PROJECT.out).filter((name) => name.endsWith(MIGRATION_EXTENSION))

  if (
    command === D1.MIGRATIONS_COMMAND.APPLY &&
    mode === ENVIRONMENT.NAME.DEVELOPMENT &&
    !hasPendingLocalMigrations({ file: databaseFile(databaseId(mode)), migrations })
  ) {
    console.log("No migrations to apply to the local database.")
  } else {
    process.exitCode = runCommand({
      args: migrationsArguments({ command, mode }),
      command: packageExecutable({ name: PROGRAMS.PACKAGE.VP }),
    }).status
  }
}

runProgram({ main, meta: import.meta })
