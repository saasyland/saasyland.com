import sonarjs from "eslint-plugin-sonarjs"
import { expect, it } from "vite-plus/test"
import * as zod from "zod"

import { SONAR_PLUGIN, SONAR_RULES, SONAR_STAND_INS } from "~/src/integrations/sonarqube/sonarqube.constants"

const severitiesSchema = zod.record(zod.string(), zod.string())
const recommendedSchema = zod.object({ rules: severitiesSchema })
const pluginSchema = zod.object({ configs: zod.object({ recommended: recommendedSchema }) })

it("lists every rule that the installed eslint-plugin-sonarjs recommends, and no other", () => {
  const { rules } = pluginSchema.parse(sonarjs).configs.recommended
  const recommended = Object.keys(rules).filter((rule) => rules[rule] === "error")
  const listed = [...SONAR_RULES, ...Object.keys(SONAR_STAND_INS)].map((rule) => `${SONAR_PLUGIN}/${rule}`)

  expect(new Set(listed)).toStrictEqual(new Set(recommended))
  expect(listed).toHaveLength(recommended.length)
})
