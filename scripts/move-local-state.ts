import { existsSync, mkdirSync, renameSync } from "node:fs"
import { dirname } from "node:path"
import process from "node:process"

import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import { databaseFile } from "~/src/lib/local/local-database"

const WRANGLER_STATE = ".wrangler/state"
const WRANGLER_DATABASE_ID = "00000000-0000-0000-0000-000000000000"
const SQLITE_FILE_SUFFIXES = ["", "-shm", "-wal"]

if (!existsSync(WRANGLER_STATE)) {
  throw new Error(`There is no ${WRANGLER_STATE} to move.`)
}

if (existsSync(LOCAL_SERVER.STATE.DEVELOPMENT)) {
  throw new Error(`${LOCAL_SERVER.STATE.DEVELOPMENT} already exists; move or delete it first.`)
}

mkdirSync(dirname(LOCAL_SERVER.STATE.DEVELOPMENT), { recursive: true })
renameSync(WRANGLER_STATE, LOCAL_SERVER.STATE.DEVELOPMENT)

const from = databaseFile(WRANGLER_DATABASE_ID)
const to = databaseFile(databaseId(ENVIRONMENT.NAME.DEVELOPMENT))
for (const suffix of SQLITE_FILE_SUFFIXES.filter((ending) => existsSync(`${from}${ending}`))) {
  renameSync(`${from}${suffix}`, `${to}${suffix}`)
}

process.stdout.write(
  `Moved ${WRANGLER_STATE} to ${LOCAL_SERVER.STATE.DEVELOPMENT} and gave the local database the ID that cloudflare.config.ts names.\n`,
)
