import { type Config, defineConfig } from "drizzle-kit"
import * as zod from "zod"

import { D1_HTTP_VARIABLES, LOCAL_DATABASE_FILE_VARIABLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

export const DRIZZLE_PROJECT = {
  dialect: "sqlite",
  migrations: {
    prefix: "timestamp",
  },
  out: "./src/integrations/drizzle-orm/migrations",
  schema: "./src/integrations/drizzle-orm/drizzle.schemas.ts",
  strict: true,
  verbose: true,
} as const

const credential = zod.string().default("")

const localDatabaseFile = zod.string().min(1).safeParse(globalThis.process.env[LOCAL_DATABASE_FILE_VARIABLE])

const localConfig = (url: string): Config => defineConfig({ ...DRIZZLE_PROJECT, dbCredentials: { url } })

const d1HttpConfig = (): Config => {
  const d1HttpCredentials = zod
    .object({
      [D1_HTTP_VARIABLES.ACCOUNT_ID]: credential,
      [D1_HTTP_VARIABLES.DATABASE_ID]: credential,
      [D1_HTTP_VARIABLES.TOKEN]: credential,
    })
    .parse(globalThis.process.env)

  return defineConfig({
    ...DRIZZLE_PROJECT,
    dbCredentials: {
      accountId: d1HttpCredentials[D1_HTTP_VARIABLES.ACCOUNT_ID],
      databaseId: d1HttpCredentials[D1_HTTP_VARIABLES.DATABASE_ID],
      token: d1HttpCredentials[D1_HTTP_VARIABLES.TOKEN],
    },
    driver: "d1-http",
  })
}

export default localDatabaseFile.success ? localConfig(localDatabaseFile.data) : d1HttpConfig()
