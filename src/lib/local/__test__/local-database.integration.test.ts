import { describe, expect, it } from "vite-plus/test"

import { databaseId } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { databaseFile, localDatabaseFile } from "~/src/lib/local/local-database"
import { localPlatform } from "~/src/lib/local/local-platform"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

describe(localDatabaseFile, () => {
  it("asks for a reset before the local database exists", () => {
    const file = databaseFile(databaseId(ENVIRONMENT.NAME.DEVELOPMENT))

    expect(() => localDatabaseFile(createContentDirectory({}))).toThrow(
      `The local database ${file} does not exist yet. Run bun run db:reset:local first.`,
    )
  })

  it("names the SQLite file in which Miniflare keeps the development database", async () => {
    const root = createContentDirectory({})
    await using platform = await localPlatform({ mode: ENVIRONMENT.NAME.DEVELOPMENT, root })

    await platform.env.DB.prepare("select 1").run()

    expect(localDatabaseFile(root)).toBe(databaseFile(databaseId(ENVIRONMENT.NAME.DEVELOPMENT)))
  })
})
