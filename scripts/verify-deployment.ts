import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { verifyDeployment } from "~/src/lib/deploy/deployment"
import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.NAME.PREVIEW && environment !== ENVIRONMENT.NAME.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.NAME.PREVIEW} or ${ENVIRONMENT.NAME.PRODUCTION}`)
}

process.stdout.write(`${await verifyDeployment({ environment })}\n`)
