import { API_ERROR } from "@saasyland/stack/api"
import { describe, expect, it, vi } from "vite-plus/test"

import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE } from "~/src/platform/executables"

import { CLI_COMMAND, CLI_PACKAGE_SPEC } from "~/src/data/cli"

import { CLI_JOURNEY_COMMANDS, CLI_JOURNEY_RESULT, type CliRun, type CliRunner, verifyCliJourney } from "~/e2e/deployed/cli-journey"

const RELEASE = "0.1.0-beta.6"

const printed = (outcome: Readonly<Record<string, unknown>>): CliRun => ({
  status: SUCCESS_EXIT_CODE,
  stdout: `${JSON.stringify(outcome)}\n`,
})

const PLANNED = printed({
  files: [{ path: "package.json" }, { path: "src/routes/index.tsx" }],
  result: CLI_JOURNEY_RESULT.PLANNED,
  status: CLI_JOURNEY_RESULT.SUCCESS,
  version: RELEASE,
})

const DEACTIVATED = printed({ result: CLI_JOURNEY_RESULT.DEACTIVATED, status: CLI_JOURNEY_RESULT.SUCCESS })

const runnerOf = ({ deactivate = DEACTIVATED, init }: { readonly deactivate?: CliRun; readonly init: CliRun }) =>
  vi.fn<CliRunner>((args) => (args.includes(CLI_COMMAND.INIT) ? init : deactivate))

describe("verifyCliJourney", () => {
  it("plans a project with the published CLI's init in a dry run, then frees the machine, and says what it downloaded", () => {
    const run = runnerOf({ init: PLANNED })

    expect(verifyCliJourney(run)).toBe(
      `${CLI_PACKAGE_SPEC} ${CLI_COMMAND.INIT} downloaded release ${RELEASE} with the test licence and planned 2 files, then freed its machine.`,
    )
    expect(run.mock.calls).toStrictEqual([[CLI_JOURNEY_COMMANDS.INIT], [CLI_JOURNEY_COMMANDS.DEACTIVATE]])
  })

  it("reads the outcome from the last line, after whatever the CLI printed before it", () => {
    const run = runnerOf({ init: { ...PLANNED, stdout: `Activated this machine.\n${PLANNED.stdout}` } })

    expect(verifyCliJourney(run)).toContain(`release ${RELEASE}`)
  })

  it.each([
    {
      init: { status: FAILURE_EXIT_CODE, stdout: JSON.stringify({ reason: API_ERROR.LICENSE_REFUNDED }) },
      when: "init exits with an error",
    },
    { init: { status: SUCCESS_EXIT_CODE, stdout: "Created my-app" }, when: "init prints no JSON" },
    {
      init: printed({ files: [], result: CLI_JOURNEY_RESULT.PLANNED, status: CLI_JOURNEY_RESULT.SUCCESS, version: RELEASE }),
      when: "init plans no file",
    },
  ])("fails with the command and its output when $when, and still frees the machine", ({ init }) => {
    const run = runnerOf({ init })

    expect(() => verifyCliJourney(run)).toThrow(
      `\`${CLI_JOURNEY_COMMANDS.INIT.join(" ")}\` exited with ${String(init.status)} and printed:\n${init.stdout}`,
    )
    expect(run).toHaveBeenLastCalledWith(CLI_JOURNEY_COMMANDS.DEACTIVATE)
  })

  it("fails when the machine cannot be freed after a good run", () => {
    const refused = { status: FAILURE_EXIT_CODE, stdout: JSON.stringify({ reason: API_ERROR.ACTIVATION_NOT_FOUND }) }

    expect(() => verifyCliJourney(runnerOf({ deactivate: refused, init: PLANNED }))).toThrow(
      `\`${CLI_JOURNEY_COMMANDS.DEACTIVATE.join(" ")}\` exited with ${String(FAILURE_EXIT_CODE)} and printed:\n${refused.stdout}`,
    )
  })
})
