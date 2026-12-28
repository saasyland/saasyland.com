import { createHash, createHmac } from "node:crypto"
import { existsSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

const D1_OBJECT_CLASS = "miniflare-D1DatabaseObject"
const LOCAL_D1_DIRECTORY = join(LOCAL_SERVER.STATE.DEVELOPMENT, LOCAL_SERVER.STATE_VERSION, "d1", D1_OBJECT_CLASS)
const OBJECT_ID_HALF_BYTES = 16

const durableObjectIdFromName = ({ name, uniqueKey }: { readonly name: string; readonly uniqueKey: string }): string => {
  const key = createHash("sha256").update(uniqueKey).digest()
  const nameHmac = createHmac("sha256", key).update(name).digest().subarray(0, OBJECT_ID_HALF_BYTES)
  const checksum = createHmac("sha256", key).update(nameHmac).digest().subarray(0, OBJECT_ID_HALF_BYTES)

  return Buffer.concat([nameHmac, checksum]).toString("hex")
}

export const databaseFile = (id: string): string =>
  join(LOCAL_D1_DIRECTORY, `${durableObjectIdFromName({ name: id, uniqueKey: D1_OBJECT_CLASS })}.sqlite`)

export const localDatabaseFile = (root = process.cwd()): string => {
  const file = databaseFile(databaseId(ENVIRONMENT.NAME.DEVELOPMENT))
  if (existsSync(join(root, file))) {
    return file
  }

  throw new Error(`The local database ${file} does not exist yet. Run bun run db:reset:local first.`)
}
