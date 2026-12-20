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

const missingFrom = ({ list, rules }: { readonly list: readonly string[]; readonly rules: readonly string[] }): string[] => [
  ...new Set(rules).difference(new Set(list)),
]

export const sonarRuleDrift = ({
  listed = LISTED,
  recommended,
}: {
  readonly listed?: SonarRuleSets
  readonly recommended: SonarRuleSets
}): string[] => [
  ...missingFrom({ list: listed.plain, rules: recommended.plain }).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is recommended and runs without types: add it to SONAR_RULES in ${DATA_FILE}`,
  ),
  ...missingFrom({ list: recommended.plain, rules: listed.plain }).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is in SONAR_RULES but is no longer a recommended rule that runs without types: remove it`,
  ),
  ...missingFrom({ list: listed.typeAware, rules: recommended.typeAware }).map(
    (rule) =>
      `${SONAR_PLUGIN}/${rule} is recommended and needs types: add it to SONAR_TYPE_AWARE_RULES in ${DATA_FILE} with what covers it`,
  ),
  ...missingFrom({ list: recommended.typeAware, rules: listed.typeAware }).map(
    (rule) => `${SONAR_PLUGIN}/${rule} is in SONAR_TYPE_AWARE_RULES but is no longer a recommended rule that needs types: remove it`,
  ),
]

export const checkedSonarPlugin = (plugin: unknown): unknown => {
  const drift = sonarRuleDrift({ recommended: recommendedRules(plugin) })

  if (drift.length > 0) {
    throw new Error(`The recommended rules of eslint-plugin-sonarjs differ from ${DATA_FILE}:\n  ${drift.join("\n  ")}`)
  }

  return plugin
}
