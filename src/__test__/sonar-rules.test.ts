import { describe, expect, it } from "vite-plus/test"

import { SONAR_RULES, SONAR_TYPE_AWARE_RULES } from "~/src/data/sonar"

import { recommendedRules, sonarRuleDrift } from "~/scripts/sonar-rules"

const PLAIN = "code-eval"
const TYPE_AWARE = "slow-regex"
const OFF = "class-name-off"

const rule = (requiresTypeChecking: boolean) => ({ create: () => ({}), meta: { docs: { requiresTypeChecking } } })

const PLUGIN = {
  configs: { recommended: { rules: { [`sonarjs/${OFF}`]: "off", [`sonarjs/${PLAIN}`]: "error", [`sonarjs/${TYPE_AWARE}`]: "error" } } },
  rules: { [OFF]: rule(false), [PLAIN]: rule(false), [TYPE_AWARE]: rule(true) },
}

describe("recommendedRules", () => {
  it("splits the plugin's recommended rules into those that need type information and those that do not, and skips the rest", () => {
    expect(recommendedRules(PLUGIN)).toStrictEqual({ plain: [PLAIN], typeAware: [TYPE_AWARE] })
  })

  it("refuses a module that is not an ESLint plugin with a recommended config", () => {
    expect(() => recommendedRules({ rules: {} })).toThrow("configs")
  })
})

describe("sonarRuleDrift", () => {
  it("finds no drift when the lists in src/data/sonar.ts match the plugin", () => {
    expect(sonarRuleDrift({ plain: SONAR_RULES, typeAware: Object.keys(SONAR_TYPE_AWARE_RULES) })).toStrictEqual([])
  })

  it("names every rule the plugin recommends that a list lacks, and every listed rule it no longer recommends", () => {
    expect(
      sonarRuleDrift({ plain: [PLAIN, "new-rule"], typeAware: ["new-typed-rule"] }, { plain: [PLAIN, "gone"], typeAware: [TYPE_AWARE] }),
    ).toStrictEqual([
      "sonarjs/new-rule is recommended and runs without types: add it to SONAR_RULES in src/data/sonar.ts",
      "sonarjs/gone is in SONAR_RULES but is no longer a recommended rule that runs without types: remove it",
      "sonarjs/new-typed-rule is recommended and needs types: add it to SONAR_TYPE_AWARE_RULES in src/data/sonar.ts with what covers it",
      `sonarjs/${TYPE_AWARE} is in SONAR_TYPE_AWARE_RULES but is no longer a recommended rule that needs types: remove it`,
    ])
  })
})
