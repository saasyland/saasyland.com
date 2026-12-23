import { type Config, defineConfig } from "drizzle-kit"
import * as zod from "zod"

export const LOCAL_DATABASE_FILE_VARIABLE = "LOCAL_DATABASE_FILE"

export const D1_HTTP_VARIABLES = {
  ACCOUNT_ID: "CLOUDFLARE_ACCOUNT_ID",
  DATABASE_ID: "CLOUDFLARE_DATABASE_ID",
  TOKEN: "CLOUDFLARE_ACCESS_TOKEN",
} as const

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

const localConfig = (url: string): Config => defineConfig({ ...DRIZZLE_PROJECT, dbCredentials: { url } })

const d1HttpConfig = (environment: NodeJS.ProcessEnv): Config => {
  const d1HttpCredentials = zod
    .object({
      [D1_HTTP_VARIABLES.ACCOUNT_ID]: credential,
      [D1_HTTP_VARIABLES.DATABASE_ID]: credential,
      [D1_HTTP_VARIABLES.TOKEN]: credential,
    })
    .parse(environment)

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

export const drizzleConfig = (environment: NodeJS.ProcessEnv): Config => {
  const localDatabaseFile = zod.string().min(1).safeParse(environment[LOCAL_DATABASE_FILE_VARIABLE])

  return localDatabaseFile.success ? localConfig(localDatabaseFile.data) : d1HttpConfig(environment)
}

export default drizzleConfig(globalThis.process.env)
