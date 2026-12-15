import { createRequire } from "node:module"

import { recommendedRules, sonarRuleDrift } from "./sonar-rules.ts"

const plugin: unknown = createRequire(import.meta.url)("eslint-plugin-sonarjs")
const drift = sonarRuleDrift(recommendedRules(plugin))

if (drift.length > 0) {
  throw new Error(`The recommended rules of eslint-plugin-sonarjs differ from src/data/sonar.ts:\n  ${drift.join("\n  ")}`)
}

export default plugin
