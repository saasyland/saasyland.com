import { spawn } from "bun"
import process from "node:process"

import { DRIZZLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { localDatabaseFile } from "~/src/lib/local/local-database"
import { packageExecutable } from "~/src/lib/programs/executables"

const DRIZZLE_CONFIG = "src/integrations/drizzle-orm/drizzle.config.ts"

const file = localDatabaseFile()
process.stdout.write(`Opening Drizzle Studio on the local database ${file}\n`)

const studio = spawn([packageExecutable({ name: PROGRAMS.PACKAGE.VP }), "exec", "drizzle-kit", "studio", "--config", DRIZZLE_CONFIG], {
  env: { ...process.env, [DRIZZLE.LOCAL_DATABASE_FILE_VARIABLE]: file },
  stderr: "inherit",
  stdin: "inherit",
  stdout: "inherit",
})

process.exitCode = await studio.exited
