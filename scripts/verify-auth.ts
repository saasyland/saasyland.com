import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { verifyAuth } from "~/src/lib/deploy/oauth-checks"
import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.NAME.PREVIEW && environment !== ENVIRONMENT.NAME.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.NAME.PREVIEW} or ${ENVIRONMENT.NAME.PRODUCTION}`)
}

const file = `.env.${environment}`
const values = parseEnv(await readFile(file, "utf8"))

process.stdout.write(`${verifyAuth({ file, values })}\n`)
