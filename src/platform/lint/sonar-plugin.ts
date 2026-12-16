import { createRequire } from "node:module"

import { checkedSonarPlugin } from "./sonar-rules.ts"

const plugin: unknown = createRequire(import.meta.url)("eslint-plugin-sonarjs")

export default checkedSonarPlugin(plugin)
