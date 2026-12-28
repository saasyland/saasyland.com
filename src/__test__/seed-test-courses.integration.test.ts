import { describe, expect, it } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { COURSE } from "~/src/modules/course/course.constants"

import { createMigratedRoot, runScript } from "~/src/lib/testing/lib/local-root"

const SCRIPT = "scripts/seed-test-courses.ts"

describe("db:seed:test:courses", () => {
  it("imports the curriculum into an empty test database", async () => {
    const root = await createMigratedRoot(ENVIRONMENT.NAME.TEST)

    const { status, stdout } = runScript({ root, script: SCRIPT })

    expect(stdout).toContain(`Curriculum from ${COURSE.CURRICULUM_FILE}`)
    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
  })
})
