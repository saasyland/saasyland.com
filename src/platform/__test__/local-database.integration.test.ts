import { describe, expect, it, onTestFinished } from "vite-plus/test"

import { databaseId } from "~/src/platform/cloudflare-config"
import { databaseFile, localDatabaseFile } from "~/src/platform/local-database"
import { localPlatform } from "~/src/platform/local-platform"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

describe("localDatabaseFile", () => {
  it("asks for a reset before the local database exists", () => {
    const file = databaseFile(databaseId(ENVIRONMENT.DEVELOPMENT))

    expect(() => localDatabaseFile(createContentDirectory({}))).toThrow(
      `The local database ${file} does not exist yet. Run bun run db:reset:local first.`,
    )
  })

  it("names the SQLite file in which Miniflare keeps the development database", async () => {
    const root = createContentDirectory({})
    const { dispose, env } = await localPlatform({ mode: ENVIRONMENT.DEVELOPMENT, root })
    onTestFinished(dispose)

    await env.DB.prepare("select 1").run()

    expect(localDatabaseFile(root)).toBe(databaseFile(databaseId(ENVIRONMENT.DEVELOPMENT)))
  })
})
