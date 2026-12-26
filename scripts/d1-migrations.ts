import { Database } from "bun:sqlite"
import { existsSync, readdirSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"
import { LOCAL_STATE_ARGUMENTS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import { ENVIRONMENT, type Environment } from "~/src/modules/_core/constants/api"

import { attempt } from "~/src/lib/errors/result"
import { databaseFile } from "~/src/lib/local/local-database"
import { PACKAGE_EXECUTABLE, packageExecutable, runCommand, runProgram, scriptArguments } from "~/src/lib/programs/executables"

export const MIGRATIONS_COMMAND = {
  APPLY: "apply",
  LIST: "list",
} as const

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

const argumentsSchema = zod.tuple([zod.enum(MIGRATIONS_COMMAND), zod.enum(ENVIRONMENT)])

export const migrationsArguments = ({ command, mode }: { readonly command: string; readonly mode: Environment }): string[] => [
  "exec",
  "cf",
  "d1",
  "migrations",
  command,
  databaseId(mode),
  "--dir",
  DRIZZLE_PROJECT.out,
  ...LOCAL_STATE_ARGUMENTS[mode],
]

const main = (): void => {
  const [command, mode] = argumentsSchema.parse(scriptArguments())
  const migrations = readdirSync(DRIZZLE_PROJECT.out).filter((name) => name.endsWith(MIGRATION_EXTENSION))

  if (
    command === MIGRATIONS_COMMAND.APPLY &&
    mode === ENVIRONMENT.DEVELOPMENT &&
    !hasPendingLocalMigrations({ file: databaseFile(databaseId(mode)), migrations })
  ) {
    console.log("No migrations to apply to the local database.")
  } else {
    process.exitCode = runCommand({
      args: migrationsArguments({ command, mode }),
      command: packageExecutable({ name: PACKAGE_EXECUTABLE.VP }),
    }).status
  }
}

runProgram({ main, meta: import.meta })
