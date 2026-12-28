import assert from "node:assert/strict"
import type * as zod from "zod"

import { CLI } from "~/src/modules/_core/constants/cli"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEXT } from "~/src/modules/_core/constants/text"

import { decodeJson } from "~/src/lib/encoding/decode-json"

import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

export const CLI_TEST_LICENSE_KEY_SECRET = "CLI_TEST_LICENSE_KEY"

export const CLI_JOURNEY_COMMANDS = {
  DEACTIVATE: [CLI.RELEASE.SPEC, CLI.COMMAND.DEACTIVATE, CLI.FLAG.JSON],
  INIT: [CLI.RELEASE.SPEC, CLI.COMMAND.INIT, CLI.SCAFFOLD.DIR, CLI.FLAG.YES, CLI.FLAG.DRY_RUN, CLI.FLAG.JSON],
} as const

const lastLine = (stdout: string): string => {
  const output = stdout.trim()

  return output.slice(output.lastIndexOf(TEXT.LINE_BREAK) + 1)
}

const parsedOutcome = <Outcome>({
  command,
  run,
  schema,
}: {
  readonly command: readonly string[]
  readonly run: E2e["cliRun"]
  readonly schema: zod.ZodType<Outcome>
}): Outcome => {
  const [printed] = decodeJson(lastLine(run.stdout))
  const outcome = schema.safeParse(printed)

  assert.ok(
    run.status === PROGRAMS.EXIT_CODE.SUCCESS && outcome.success,
    `\`${command.join(" ")}\` exited with ${run.status} and printed:${TEXT.LINE_BREAK}${run.stdout}`,
  )

  return outcome.data
}

export const verifyCliJourney = (run: E2e["cliRunner"]): string => {
  const init = run(CLI_JOURNEY_COMMANDS.INIT)
  const deactivate = run(CLI_JOURNEY_COMMANDS.DEACTIVATE)
  const planned = parsedOutcome({ command: CLI_JOURNEY_COMMANDS.INIT, run: init, schema: e2eZodSchemas.planned })
  parsedOutcome({ command: CLI_JOURNEY_COMMANDS.DEACTIVATE, run: deactivate, schema: e2eZodSchemas.deactivated })

  return `${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} downloaded release ${planned.version} with the test licence and planned ${planned.files.length} files, then freed its machine.`
}
