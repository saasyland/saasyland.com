import { describe, expect, it } from "vite-plus/test"

import defaultConfig, {
  D1_HTTP_VARIABLES,
  DRIZZLE_PROJECT,
  LOCAL_DATABASE_FILE_VARIABLE,
  drizzleConfig,
} from "~/src/integrations/drizzle-orm/drizzle.config"

const LOCAL_FILE = ".cloudflare/state/v3/d1/miniflare-D1DatabaseObject/local.sqlite"
const D1_CREDENTIALS = {
  [D1_HTTP_VARIABLES.ACCOUNT_ID]: "account",
  [D1_HTTP_VARIABLES.DATABASE_ID]: "database",
  [D1_HTTP_VARIABLES.TOKEN]: "token",
}

describe("drizzle kit config", () => {
  it("targets D1 SQLite over the HTTP driver with the project schema", () => {
    expect(defaultConfig.dialect).toBe("sqlite")
    expect(defaultConfig.schema).toContain("drizzle.schemas.ts")
    expect(defaultConfig).toMatchObject({ driver: "d1-http" })
  })

  it("opens the local D1 file it is given, with the same schema and migrations and no D1 HTTP credentials", () => {
    expect(drizzleConfig({ ...D1_CREDENTIALS, [LOCAL_DATABASE_FILE_VARIABLE]: LOCAL_FILE })).toStrictEqual({
      ...DRIZZLE_PROJECT,
      dbCredentials: { url: LOCAL_FILE },
    })
  })

  it("uses the D1 HTTP driver with the environment's credentials when the local D1 file is empty", () => {
    expect(drizzleConfig({ ...D1_CREDENTIALS, [LOCAL_DATABASE_FILE_VARIABLE]: "" })).toStrictEqual({
      ...DRIZZLE_PROJECT,
      dbCredentials: {
        accountId: D1_CREDENTIALS[D1_HTTP_VARIABLES.ACCOUNT_ID],
        databaseId: D1_CREDENTIALS[D1_HTTP_VARIABLES.DATABASE_ID],
        token: D1_CREDENTIALS[D1_HTTP_VARIABLES.TOKEN],
      },
      driver: "d1-http",
    })
  })
})
