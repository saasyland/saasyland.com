import { createRequire } from "node:module"
import { describe, expect, it } from "vite-plus/test"

import sonarPlugin from "~/src/platform/lint/sonar-plugin"

describe("the SonarSource plugin that oxlint loads", () => {
  it("is the installed eslint-plugin-sonarjs, whose recommended rules match the lists", () => {
    expect(sonarPlugin).toBe(createRequire(import.meta.url)("eslint-plugin-sonarjs"))
  })
})
