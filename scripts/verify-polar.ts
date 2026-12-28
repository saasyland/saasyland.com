import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"

import { verifyPolar } from "~/src/integrations/polar/polar.verify"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (
  environment !== ENVIRONMENT.NAME.DEVELOPMENT &&
  environment !== ENVIRONMENT.NAME.PREVIEW &&
  environment !== ENVIRONMENT.NAME.PRODUCTION
) {
  throw new Error(`Expected ${ENVIRONMENT.NAME.DEVELOPMENT}, ${ENVIRONMENT.NAME.PREVIEW} or ${ENVIRONMENT.NAME.PRODUCTION}`)
}

const values = parseEnv(await readFile(`.env.${environment}`, "utf8"))

process.stdout.write(`${await verifyPolar({ environment, values })}\n`)
