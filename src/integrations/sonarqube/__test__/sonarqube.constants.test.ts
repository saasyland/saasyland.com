import sonarjs from "eslint-plugin-sonarjs"
import { describe, expect, it } from "vite-plus/test"

import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

describe("the SonarSource rules", () => {
  it("lists every rule that the installed eslint-plugin-sonarjs recommends, and no other", () => {
    const { rules } = testingZodSchemas.lintPlugin.parse(sonarjs).configs.recommended
    const recommended = Object.keys(rules).filter((rule) => rules[rule] === "error")
    const listed = [...SONARQUBE.RULES, ...Object.keys(SONARQUBE.STAND_INS)].map((rule) => `${SONARQUBE.PLUGIN}/${rule}`)

    expect(new Set(listed)).toStrictEqual(new Set(recommended))
    expect(listed).toHaveLength(recommended.length)
  })
})
