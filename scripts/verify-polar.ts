import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"

import { verifyPolar } from "~/src/integrations/polar/polar.verify"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.DEVELOPMENT && environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.DEVELOPMENT}, ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
}

const values = parseEnv(await readFile(`.env.${environment}`, "utf8"))

process.stdout.write(`${await verifyPolar({ environment, values })}\n`)
