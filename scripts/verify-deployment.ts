import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { verifyDeployment } from "~/src/lib/deploy/deployment"
import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
}

process.stdout.write(`${await verifyDeployment({ environment })}\n`)
