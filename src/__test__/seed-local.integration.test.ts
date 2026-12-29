import { describe, expect, it } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { USER } from "~/src/modules/user/user.constants"

import { createMigratedRoot, runScript } from "~/src/lib/testing/lib/local-root"

const SCRIPT = "scripts/seed-local.ts"

describe("db:seed:local", () => {
  it("fills an empty database, and runs again on the filled one", async () => {
    const root = await createMigratedRoot(ENVIRONMENT.NAME.DEVELOPMENT)

    const first = runScript({ root, script: SCRIPT })
    const second = runScript({ root, script: SCRIPT })

    expect(first.stdout).toContain(USER.LOCAL_ADMIN.EMAIL)
    expect([first.status, second.status]).toStrictEqual([PROGRAMS.EXIT_CODE.SUCCESS, PROGRAMS.EXIT_CODE.SUCCESS])
  })
})
