import { API_ERROR } from "@saasyland/stack/api"
import { describe, expect, it, vi } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { CLI_JOURNEY_COMMANDS, verifyCliJourney } from "~/e2e/deployed/cli-journey"
import type { E2e } from "~/e2e/e2e.types"

const RELEASE = "0.1.0-beta.6"

const printed = (outcome: Readonly<Record<string, unknown>>): E2e["cliRun"] => ({
  status: PROGRAMS.EXIT_CODE.SUCCESS,
  stdout: `${JSON.stringify(outcome)}\n`,
})

const PLANNED = printed({
  files: [{ path: "package.json" }, { path: "src/routes/index.tsx" }],
  result: CLI.RESULT.PLANNED,
  status: CLI.STATUS.SUCCESS,
  version: RELEASE,
})

const DEACTIVATED = printed({ result: CLI.RESULT.DEACTIVATED, status: CLI.STATUS.SUCCESS })

const runnerOf = ({ deactivate = DEACTIVATED, init }: { readonly deactivate?: E2e["cliRun"]; readonly init: E2e["cliRun"] }) =>
  vi.fn<E2e["cliRunner"]>((args) => (args.includes(CLI.COMMAND.INIT) ? init : deactivate))

describe(verifyCliJourney, () => {
  it("plans a project with the published CLI's init in a dry run, then frees the machine, and says what it downloaded", () => {
    const run = runnerOf({ init: PLANNED })

    expect(verifyCliJourney(run)).toBe(
      `${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} downloaded release ${RELEASE} with the test licence and planned 2 files, then freed its machine.`,
    )
    expect(run.mock.calls).toStrictEqual([[CLI_JOURNEY_COMMANDS.INIT], [CLI_JOURNEY_COMMANDS.DEACTIVATE]])
  })

  it("reads the outcome from the last line, after whatever the CLI printed before it", () => {
    const run = runnerOf({ init: { ...PLANNED, stdout: `Activated this machine.\n${PLANNED.stdout}` } })

    expect(verifyCliJourney(run)).toContain(`release ${RELEASE}`)
  })

  it.each([
    {
      init: { status: PROGRAMS.EXIT_CODE.FAILURE, stdout: JSON.stringify({ reason: API_ERROR.LICENSE_REFUNDED }) },
      when: "init exits with an error",
    },
    { init: { status: PROGRAMS.EXIT_CODE.SUCCESS, stdout: "Created my-app" }, when: "init prints no JSON" },
    {
      init: printed({ files: [], result: CLI.RESULT.PLANNED, status: CLI.STATUS.SUCCESS, version: RELEASE }),
      when: "init plans no file",
    },
  ])("fails with the command and its output when $when, and still frees the machine", ({ init }) => {
    const run = runnerOf({ init })

    expect(() => verifyCliJourney(run)).toThrow(
      `\`${CLI_JOURNEY_COMMANDS.INIT.join(" ")}\` exited with ${init.status} and printed:\n${init.stdout}`,
    )
    expect(run).toHaveBeenLastCalledWith(CLI_JOURNEY_COMMANDS.DEACTIVATE)
  })

  it("fails when the machine cannot be freed after a good run", () => {
    const refused = { status: PROGRAMS.EXIT_CODE.FAILURE, stdout: JSON.stringify({ reason: API_ERROR.ACTIVATION_NOT_FOUND }) }

    expect(() => verifyCliJourney(runnerOf({ deactivate: refused, init: PLANNED }))).toThrow(
      `\`${CLI_JOURNEY_COMMANDS.DEACTIVATE.join(" ")}\` exited with ${PROGRAMS.EXIT_CODE.FAILURE} and printed:\n${refused.stdout}`,
    )
  })
})
