import process from "node:process"

import { verifyDeployment } from "~/src/platform/deployment"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { scriptArguments } from "~/scripts/run-command"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
}

process.stdout.write(`${await verifyDeployment(environment)}\n`)
