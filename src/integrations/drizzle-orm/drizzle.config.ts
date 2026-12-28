import { type Config, defineConfig } from "drizzle-kit"

import { drizzleZodSchemas } from "~/src/integrations/drizzle-orm/drizzle.zod"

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

const localDatabase = drizzleZodSchemas.localEnvironment.safeParse(globalThis.process.env)

const databaseConfig = (): Config => {
  if (localDatabase.success) {
    return defineConfig({ ...DRIZZLE_PROJECT, dbCredentials: localDatabase.data })
  }

  return defineConfig({
    ...DRIZZLE_PROJECT,
    dbCredentials: drizzleZodSchemas.d1HttpEnvironment.parse(globalThis.process.env),
    driver: "d1-http",
  })
}

export default databaseConfig()
