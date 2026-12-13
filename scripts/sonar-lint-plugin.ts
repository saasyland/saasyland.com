import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"

import { SONAR_TOOL_DIRECTORY } from "../src/data/sonar.ts"
import { recommendedRules, sonarRuleDrift } from "./sonar-rules.ts"

const PLUGIN_PATH = join(import.meta.dirname, "..", SONAR_TOOL_DIRECTORY, "node_modules", "eslint-plugin-sonarjs")

if (!existsSync(PLUGIN_PATH)) {
  throw new Error(`${SONAR_TOOL_DIRECTORY} is not installed: run bun run tools:install`)
}

const plugin: unknown = createRequire(import.meta.url)(PLUGIN_PATH)
const drift = sonarRuleDrift(recommendedRules(plugin))

if (drift.length > 0) {
  throw new Error(`The recommended rules of eslint-plugin-sonarjs differ from src/data/sonar.ts:\n  ${drift.join("\n  ")}`)
}

export default plugin
