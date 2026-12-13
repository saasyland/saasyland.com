import process from "node:process"
import * as zod from "zod"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { databaseId, localStateArguments } from "~/scripts/cloudflare-config"
import { runCommand, scriptArguments } from "~/scripts/run-command"

export const MIGRATIONS_COMMAND = {
  APPLY: "apply",
  LIST: "list",
} as const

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
  process.exitCode = runCommand("vp", migrationsArguments(command, mode)).status
}
