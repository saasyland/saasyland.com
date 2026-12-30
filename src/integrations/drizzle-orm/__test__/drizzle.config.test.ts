import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import drizzleConfig from "~/src/integrations/drizzle-orm/drizzle.config"
import { DRIZZLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

const LOCAL_FILE = ".cloudflare/state/v3/d1/miniflare-D1DatabaseObject/local.sqlite"

afterEach(() => {
  vi.resetModules()
})

describe("drizzle kit config", () => {
  it("targets D1 SQLite over the HTTP driver with the project schema", () => {
    expect(drizzleConfig.dialect).toBe("sqlite")
    expect(drizzleConfig.schema).toContain("drizzle.schemas.ts")
    expect(drizzleConfig).toMatchObject({ driver: "d1-http" })
  })

  it("opens the local D1 file it is given, with the same schema and migrations and no D1 HTTP credentials", async () => {
    vi.stubEnv(DRIZZLE.LOCAL_DATABASE_FILE_VARIABLE, LOCAL_FILE)

    const { default: localConfig } = await import("~/src/integrations/drizzle-orm/drizzle.config")

    expect(localConfig).toStrictEqual({
      dbCredentials: { url: LOCAL_FILE },
      dialect: "sqlite",
      migrations: { prefix: "timestamp" },
      out: "./src/integrations/drizzle-orm/migrations",
      schema: "./src/integrations/drizzle-orm/drizzle.schemas.ts",
      strict: true,
      verbose: true,
    })
  })

  it("uses the D1 HTTP driver when the local D1 file is empty", async () => {
    vi.stubEnv(DRIZZLE.LOCAL_DATABASE_FILE_VARIABLE, "")

    const { default: config } = await import("~/src/integrations/drizzle-orm/drizzle.config")

    expect(config).toMatchObject({ driver: "d1-http" })
  })
})
