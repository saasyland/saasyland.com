import process from "node:process"

import { verifyDeployment } from "~/src/platform/deployment"
import { scriptArguments } from "~/src/platform/executables"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
}

process.stdout.write(`${await verifyDeployment({ environment })}\n`)
