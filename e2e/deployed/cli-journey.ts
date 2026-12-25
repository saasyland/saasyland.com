import assert from "node:assert/strict"
import * as zod from "zod"

import { SUCCESS_EXIT_CODE } from "~/src/platform/executables"

import { CLI_COMMAND, CLI_DRY_RUN_FLAG, CLI_JSON_FLAG, CLI_PACKAGE_SPEC, CLI_YES_FLAG, SCAFFOLD_DIR } from "~/src/data/cli"

import { decodeJson } from "~/src/lib/decode-json"

export const CLI_TEST_LICENSE_KEY_SECRET = "CLI_TEST_LICENSE_KEY"

export const CLI_JOURNEY_RESULT = {
  DEACTIVATED: "deactivated",
  PLANNED: "planned",
  SUCCESS: "success",
} as const

const LINE_BREAK = "\n"

export const CLI_JOURNEY_COMMANDS = {
  DEACTIVATE: [CLI_PACKAGE_SPEC, CLI_COMMAND.DEACTIVATE, CLI_JSON_FLAG],
  INIT: [CLI_PACKAGE_SPEC, CLI_COMMAND.INIT, SCAFFOLD_DIR, CLI_YES_FLAG, CLI_DRY_RUN_FLAG, CLI_JSON_FLAG],
} as const

const plannedFileSchema = zod.object({ path: zod.string() })

const plannedSchema = zod.object({
  files: zod.array(plannedFileSchema).min(1),
  result: zod.literal(CLI_JOURNEY_RESULT.PLANNED),
  status: zod.literal(CLI_JOURNEY_RESULT.SUCCESS),
  version: zod.string().min(1),
})

const deactivatedSchema = zod.object({
  result: zod.literal(CLI_JOURNEY_RESULT.DEACTIVATED),
  status: zod.literal(CLI_JOURNEY_RESULT.SUCCESS),
})

export interface CliRun {
  readonly status: number
  readonly stdout: string
}

export type CliRunner = (args: readonly string[]) => CliRun

const lastLine = (stdout: string): string => {
  const output = stdout.trim()

  return output.slice(output.lastIndexOf(LINE_BREAK) + 1)
}

const parsedOutcome = <Outcome>({
  command,
  run,
  schema,
}: {
  readonly command: readonly string[]
  readonly run: CliRun
  readonly schema: zod.ZodType<Outcome>
}): Outcome => {
  const [printed] = decodeJson(lastLine(run.stdout))
  const outcome = schema.safeParse(printed)

  assert.ok(
    run.status === SUCCESS_EXIT_CODE && outcome.success,
    `\`${command.join(" ")}\` exited with ${String(run.status)} and printed:${LINE_BREAK}${run.stdout}`,
  )

  return outcome.data
}

export const verifyCliJourney = (run: CliRunner): string => {
  const init = run(CLI_JOURNEY_COMMANDS.INIT)
  const deactivate = run(CLI_JOURNEY_COMMANDS.DEACTIVATE)
  const planned = parsedOutcome({ command: CLI_JOURNEY_COMMANDS.INIT, run: init, schema: plannedSchema })
  parsedOutcome({ command: CLI_JOURNEY_COMMANDS.DEACTIVATE, run: deactivate, schema: deactivatedSchema })

  return `${CLI_PACKAGE_SPEC} ${CLI_COMMAND.INIT} downloaded release ${planned.version} with the test licence and planned ${String(planned.files.length)} files, then freed its machine.`
}
