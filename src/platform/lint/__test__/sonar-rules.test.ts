import { describe, expect, it } from "vite-plus/test"

import { SONAR_RULES, SONAR_TYPE_AWARE_RULES } from "~/src/platform/lint/sonar"
import { checkedSonarPlugin, recommendedRules, sonarRuleDrift } from "~/src/platform/lint/sonar-rules"

const PLAIN = "code-eval"
const TYPE_AWARE = "slow-regex"
const OFF = "class-name-off"

const rule = (requiresTypeChecking: boolean) => ({ create: () => ({}), meta: { docs: { requiresTypeChecking } } })

const PLUGIN = {
  configs: { recommended: { rules: { [`sonarjs/${OFF}`]: "off", [`sonarjs/${PLAIN}`]: "error", [`sonarjs/${TYPE_AWARE}`]: "error" } } },
  rules: { [OFF]: rule(false), [PLAIN]: rule(false), [TYPE_AWARE]: rule(true) },
}

type SonarRule = ReturnType<typeof rule>

const LISTED_TYPE_AWARE = Object.keys(SONAR_TYPE_AWARE_RULES)

const IN_SYNC_PLUGIN = {
  configs: {
    recommended: {
      rules: Object.fromEntries([...SONAR_RULES, ...LISTED_TYPE_AWARE].map((name): [string, string] => [`sonarjs/${name}`, "error"])),
    },
  },
  rules: Object.fromEntries([
    ...SONAR_RULES.map((name): [string, SonarRule] => [name, rule(false)]),
    ...LISTED_TYPE_AWARE.map((name): [string, SonarRule] => [name, rule(true)]),
  ]),
}

const NEW_TYPED_RULE = "new-typed-rule"

const DRIFTED_PLUGIN = {
  configs: { recommended: { rules: { ...IN_SYNC_PLUGIN.configs.recommended.rules, [`sonarjs/${NEW_TYPED_RULE}`]: "error" } } },
  rules: { ...IN_SYNC_PLUGIN.rules, [NEW_TYPED_RULE]: rule(true) },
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
  it("finds no drift when the lists in src/platform/lint/sonar.ts match the plugin", () => {
    expect(sonarRuleDrift({ recommended: { plain: SONAR_RULES, typeAware: Object.keys(SONAR_TYPE_AWARE_RULES) } })).toStrictEqual([])
  })

  it("names every rule the plugin recommends that a list lacks, and every listed rule it no longer recommends", () => {
    expect(
      sonarRuleDrift({
        listed: { plain: [PLAIN, "gone"], typeAware: [TYPE_AWARE] },
        recommended: { plain: [PLAIN, "new-rule"], typeAware: ["new-typed-rule"] },
      }),
    ).toStrictEqual([
      "sonarjs/new-rule is recommended and runs without types: add it to SONAR_RULES in src/platform/lint/sonar.ts",
      "sonarjs/gone is in SONAR_RULES but is no longer a recommended rule that runs without types: remove it",
      "sonarjs/new-typed-rule is recommended and needs types: add it to SONAR_TYPE_AWARE_RULES in src/platform/lint/sonar.ts with what covers it",
      `sonarjs/${TYPE_AWARE} is in SONAR_TYPE_AWARE_RULES but is no longer a recommended rule that needs types: remove it`,
    ])
  })
})

describe("checkedSonarPlugin", () => {
  it("hands oxlint a plugin whose recommended rules are the ones the lists name", () => {
    expect(checkedSonarPlugin(IN_SYNC_PLUGIN)).toBe(IN_SYNC_PLUGIN)
  })

  it("refuses a plugin whose recommended rules drifted from the lists, and names the file to update", () => {
    expect(() => checkedSonarPlugin(DRIFTED_PLUGIN)).toThrow(
      `The recommended rules of eslint-plugin-sonarjs differ from src/platform/lint/sonar.ts:\n  sonarjs/${NEW_TYPED_RULE} is recommended and needs types: add it to SONAR_TYPE_AWARE_RULES in src/platform/lint/sonar.ts with what covers it`,
    )
  })
})
