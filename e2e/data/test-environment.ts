import { readFileSync } from "node:fs"
import { parseEnv } from "node:util"

const TEST_ENVIRONMENT_FILE = new URL("../../.env.test", import.meta.url)

export const testEnvironment = (): NodeJS.Dict<string> => parseEnv(readFileSync(TEST_ENVIRONMENT_FILE, "utf8"))
