import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { existsSync, realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { verifyPublishedCli } from "~/src/lib/ci/verify-cli-journey"
import { systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"
import { readJsonLines } from "~/src/lib/testing/lib/json-lines"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

import { CLI_JOURNEY_COMMANDS, CLI_TEST_LICENSE_KEY_SECRET } from "~/e2e/deployed/cli-journey"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const LICENSE_KEY = "SL-TEST-0000"
const RELEASE = "0.1.0-beta.6"
const NPX = [CLI.PACKAGE_MANAGER.NPM.exec, "--yes"]
const SEEN_FILE = "seen.jsonl"
const HOME_PREFIX = "saasyland-cli-journey-"

const PLANNED = JSON.stringify({
  files: [{ path: "package.json" }],
  result: CLI.RESULT.PLANNED,
  status: CLI.STATUS.SUCCESS,
  version: RELEASE,
})

const DEACTIVATED = JSON.stringify({ result: CLI.RESULT.DEACTIVATED, status: CLI.STATUS.SUCCESS })
const DEACTIVATED_OUTPUT = `${DEACTIVATED}\n`
const PLANNED_OUTPUT = `Activated this machine.\n${PLANNED}\n`

const useNpx = (init: string) => {
  const seen = join(createContentDirectory({ [SEEN_FILE]: "" }), SEEN_FILE)
  const env = createFakeExecutable({
    name: PROGRAMS.SYSTEM.ENV,
    source: `require("node:fs").appendFileSync(values.seen, JSON.stringify({ cwd: process.cwd(), home: process.env.HOME, key: process.env.${CLI_VARIABLE.LICENSE_KEY}, xdg: process.env.XDG_CONFIG_HOME }) + "\\n")
if (args.includes(values.init)) {
  ${init}
}
process.stdout.write(values.deactivated)`,
    values: { deactivated: DEACTIVATED_OUTPUT, init: CLI.COMMAND.INIT, planned: PLANNED_OUTPUT, seen },
  })
  vi.mocked(systemExecutable).mockReturnValue(env.path)

  return {
    ...env,
    seen: () => readJsonLines({ path: seen, schema: testingZodSchemas.journeyRuns }),
  }
}

describe(verifyPublishedCli, () => {
  afterEach(() => {
    vi.mocked(systemExecutable).mockClear()
  })

  it("runs the published CLI through npx in a fresh home with the test licence, says what it planned and removes the home", () => {
    withScriptArguments([ENVIRONMENT.NAME.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, LICENSE_KEY)
    const output = captureProgramOutput()
    const npx = useNpx("process.stdout.write(values.planned)\nprocess.exit(0)")

    verifyPublishedCli()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: PROGRAMS.SYSTEM.ENV })
    expect(npx.calls()).toStrictEqual([
      [...NPX, ...CLI_JOURNEY_COMMANDS.INIT],
      [...NPX, ...CLI_JOURNEY_COMMANDS.DEACTIVATE],
    ])

    const [init, deactivate] = npx.seen()
    const name = basename(init.home)
    const home = join(tmpdir(), name)
    const resolvedTemp = realpathSync(tmpdir())

    expect(name.startsWith(HOME_PREFIX)).toBe(true)
    expect(init).toStrictEqual({ cwd: join(resolvedTemp, name), home, key: LICENSE_KEY, xdg: home })
    expect(deactivate).toStrictEqual(init)
    expect(existsSync(home)).toBe(false)
    expect(output.stdout()).toBe(
      `${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} downloaded release ${RELEASE} with the test licence and planned 1 files, then freed its machine.\n`,
    )
  })

  it("fails as a failed command when the CLI is killed by a signal, and still removes the home", () => {
    withScriptArguments([ENVIRONMENT.NAME.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, LICENSE_KEY)
    const npx = useNpx(`process.kill(process.pid, "SIGKILL")`)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(`\`${CLI_JOURNEY_COMMANDS.INIT.join(" ")}\` exited with ${PROGRAMS.EXIT_CODE.FAILURE} and printed:\n`)

    const [init] = npx.seen()

    expect(existsSync(init.home)).toBe(false)
  })

  it.each([{ args: [ENVIRONMENT.NAME.PREVIEW] }, { args: [] }])("refuses any target but production: $args", ({ args }) => {
    withScriptArguments(args)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(`Expected ${ENVIRONMENT.NAME.PRODUCTION}: the paid CLI journey runs against the production site only`)
    expect(vi.mocked(systemExecutable)).not.toHaveBeenCalled()
  })

  it.each([{ key: undefined }, { key: "" }])("asks for the test licence when its variable is $key", ({ key }) => {
    withScriptArguments([ENVIRONMENT.NAME.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, key)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(
      `Set ${CLI_VARIABLE.LICENSE_KEY} to the key of the test licence, stored as ${CLI_TEST_LICENSE_KEY_SECRET} in the GitHub Production environment`,
    )
    expect(vi.mocked(systemExecutable)).not.toHaveBeenCalled()
  })
})
