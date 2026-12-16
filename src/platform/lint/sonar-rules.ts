import * as zod from "zod"

import { SONAR_PLUGIN, SONAR_RULES, SONAR_TYPE_AWARE_RULES } from "./sonar.ts"

const RECOMMENDED = "error"
const DATA_FILE = "src/platform/lint/sonar.ts"

const configSchema = zod.object({ rules: zod.record(zod.string(), zod.string()) })
const metaSchema = zod.object({ docs: zod.object({ requiresTypeChecking: zod.boolean() }) })
const pluginSchema = zod.object({
  configs: zod.object({ recommended: configSchema }),
  rules: zod.record(zod.string(), zod.object({ meta: metaSchema })),
})

export interface SonarRuleSets {
  readonly plain: readonly string[]
  readonly typeAware: readonly string[]
}

const LISTED: SonarRuleSets = { plain: SONAR_RULES, typeAware: Object.keys(SONAR_TYPE_AWARE_RULES) }

export const recommendedRules = (plugin: unknown): SonarRuleSets => {
  const { configs, rules } = pluginSchema.parse(plugin)
  const recommended = Object.entries(rules).filter(([rule]) => configs.recommended.rules[`${SONAR_PLUGIN}/${rule}`] === RECOMMENDED)

  return {
    plain: recommended.filter(([, { meta }]) => !meta.docs.requiresTypeChecking).map(([rule]) => rule),
    typeAware: recommended.filter(([, { meta }]) => meta.docs.requiresTypeChecking).map(([rule]) => rule),
  }
}

const missingFrom = (rules: readonly string[], list: readonly string[]): string[] => rules.filter((rule) => !list.includes(rule))

export const sonarRuleDrift = (recommended: SonarRuleSets, listed: SonarRuleSets = LISTED): string[] => [
  ...missingFrom(recommended.plain, listed.plain).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is recommended and runs without types: add it to SONAR_RULES in ${DATA_FILE}`,
  ),
  ...missingFrom(listed.plain, recommended.plain).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is in SONAR_RULES but is no longer a recommended rule that runs without types: remove it`,
  ),
  ...missingFrom(recommended.typeAware, listed.typeAware).map(
    (rule) =>
      `${SONAR_PLUGIN}/${rule} is recommended and needs types: add it to SONAR_TYPE_AWARE_RULES in ${DATA_FILE} with what covers it`,
  ),
  ...missingFrom(listed.typeAware, recommended.typeAware).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is in SONAR_TYPE_AWARE_RULES but is no longer a recommended rule that needs types: remove it`,
  ),
]

export const checkedSonarPlugin = (plugin: unknown): unknown => {
  const drift = sonarRuleDrift(recommendedRules(plugin))

  if (drift.length > 0) {
    throw new Error(`The recommended rules of eslint-plugin-sonarjs differ from ${DATA_FILE}:\n  ${drift.join("\n  ")}`)
  }

  return plugin
}
