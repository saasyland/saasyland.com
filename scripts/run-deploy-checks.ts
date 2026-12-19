import { readFileSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { SUCCESS_EXIT_CODE, runCommand, scriptArguments } from "~/src/platform/executables"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const VERIFY_SCRIPT_INFIX = ":verify:"

const packageSchema = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

export const deployChecks = ({
  environment,
  scripts,
}: {
  readonly environment: string
  readonly scripts: Readonly<Record<string, string>>
}): string[] => Object.keys(scripts).filter((script) => script.endsWith(`${VERIFY_SCRIPT_INFIX}${environment}`))

const firstFailure = (checks: readonly string[]): number => {
  for (const check of checks) {
    const { status } = runCommand({ args: ["run", check], command: process.execPath })

    if (status !== SUCCESS_EXIT_CODE) {
      return status
    }
  }

  return SUCCESS_EXIT_CODE
}

if (import.meta.main) {
  const [environment] = scriptArguments()

  if (environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
    throw new Error(`Expected ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
  }

  const { scripts } = packageSchema.parse(JSON.parse(readFileSync("package.json", "utf8")))

  const status = firstFailure(deployChecks({ environment, scripts }))

  if (status === SUCCESS_EXIT_CODE) {
    process.stdout.write(`Ran every <name>${VERIFY_SCRIPT_INFIX}${environment} script in package.json.\n`)
  } else {
    process.exitCode = status
  }
}
