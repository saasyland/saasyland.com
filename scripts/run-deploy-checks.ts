import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { runCommand, runProgram, scriptArguments } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

const VERIFY_SCRIPT_INFIX = ":verify:"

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

    if (status !== PROGRAMS.EXIT_CODE.SUCCESS) {
      return status
    }
  }

  return PROGRAMS.EXIT_CODE.SUCCESS
}

const main = (): void => {
  const [environment] = scriptArguments()

  if (environment === ENVIRONMENT.NAME.PREVIEW || environment === ENVIRONMENT.NAME.PRODUCTION) {
    const { scripts } = readJson({ path: "package.json", schema: checksZodSchemas.packageManifest })

    const status = firstFailure(deployChecks({ environment, scripts }))

    if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
      process.stdout.write(`Ran every <name>${VERIFY_SCRIPT_INFIX}${environment} script in package.json.\n`)
    } else {
      process.exitCode = status
    }

    return
  }

  throw new Error(`Expected ${ENVIRONMENT.NAME.PREVIEW} or ${ENVIRONMENT.NAME.PRODUCTION}`)
}

runProgram({ main, meta: import.meta })
