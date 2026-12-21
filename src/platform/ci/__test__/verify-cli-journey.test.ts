import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { existsSync, readFileSync, realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { verifyPublishedCli } from "~/src/platform/ci/verify-cli-journey"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { createFakeExecutable } from "~/src/platform/testing/lib/fake-executable"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { CLI_COMMAND, CLI_PACKAGE_SPEC, PACKAGE_MANAGER } from "~/src/data/cli"

import { CLI_JOURNEY_COMMANDS, CLI_JOURNEY_RESULT, CLI_TEST_LICENSE_KEY_SECRET } from "~/e2e/deployed/cli-journey"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const LICENSE_KEY = "SL-TEST-0000"
const RELEASE = "0.1.0-beta.6"
const NPX = [PACKAGE_MANAGER.NPM.exec, "--yes"]
const SEEN_FILE = "seen.jsonl"
const LAST = -1
const HOME_PREFIX = "saasyland-cli-journey-"

const PLANNED = JSON.stringify({
  files: [{ path: "package.json" }],
  result: CLI_JOURNEY_RESULT.PLANNED,
  status: CLI_JOURNEY_RESULT.SUCCESS,
  version: RELEASE,
})

const DEACTIVATED = JSON.stringify({ result: CLI_JOURNEY_RESULT.DEACTIVATED, status: CLI_JOURNEY_RESULT.SUCCESS })
const DEACTIVATED_OUTPUT = `${DEACTIVATED}\n`
const PLANNED_OUTPUT = `Activated this machine.\n${PLANNED}\n`

const seenSchema = zod.object({ cwd: zod.string(), home: zod.string(), key: zod.string(), xdg: zod.string() })
const bothRunsSchema = zod.tuple([seenSchema, seenSchema])

const useNpx = (init: string) => {
  const seen = join(createContentDirectory({ [SEEN_FILE]: "" }), SEEN_FILE)
  const env = createFakeExecutable({
    name: SYSTEM_EXECUTABLE.ENV,
    source: `require("node:fs").appendFileSync(${JSON.stringify(seen)}, JSON.stringify({ cwd: process.cwd(), home: process.env.HOME, key: process.env.${CLI_VARIABLE.LICENSE_KEY}, xdg: process.env.XDG_CONFIG_HOME }) + "\\n")
if (args.includes(${JSON.stringify(CLI_COMMAND.INIT)})) {
  ${init}
}
process.stdout.write(${JSON.stringify(DEACTIVATED_OUTPUT)})`,
  })
  vi.mocked(systemExecutable).mockReturnValue(env.path)

  return {
    ...env,

    seen: () =>
      bothRunsSchema.parse(
        readFileSync(seen, "utf8")
          .split("\n")
          .slice(0, LAST)
          .map((line): unknown => JSON.parse(line)),
      ),
  }
}

describe("verifyPublishedCli", () => {
  afterEach(() => {
    vi.mocked(systemExecutable).mockClear()
    vi.unstubAllEnvs()
  })

  it("runs the published CLI through npx in a fresh home with the test licence, says what it planned and removes the home", () => {
    withScriptArguments([ENVIRONMENT.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, LICENSE_KEY)
    const output = captureProgramOutput()
    const npx = useNpx(`process.stdout.write(${JSON.stringify(PLANNED_OUTPUT)})\nprocess.exit(0)`)

    verifyPublishedCli()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.ENV })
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
      `${CLI_PACKAGE_SPEC} ${CLI_COMMAND.INIT} downloaded release ${RELEASE} with the test licence and planned 1 files, then freed its machine.\n`,
    )
  })

  it("fails as a failed command when the CLI is killed by a signal, and still removes the home", () => {
    withScriptArguments([ENVIRONMENT.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, LICENSE_KEY)
    const npx = useNpx(`process.kill(process.pid, "SIGKILL")`)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(`\`${CLI_JOURNEY_COMMANDS.INIT.join(" ")}\` exited with ${String(FAILURE_EXIT_CODE)} and printed:\n`)

    const [init] = npx.seen()

    expect(existsSync(init.home)).toBe(false)
  })

  it.each([{ args: [ENVIRONMENT.PREVIEW] }, { args: [] }])("refuses any target but production: $args", ({ args }) => {
    withScriptArguments(args)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(`Expected ${ENVIRONMENT.PRODUCTION}: the paid CLI journey runs against the production site only`)
    expect(vi.mocked(systemExecutable)).not.toHaveBeenCalled()
  })

  it.each([{ key: undefined }, { key: "" }])("asks for the test licence when its variable is $key", ({ key }) => {
    withScriptArguments([ENVIRONMENT.PRODUCTION])
    vi.stubEnv(CLI_VARIABLE.LICENSE_KEY, key)

    expect(() => {
      verifyPublishedCli()
    }).toThrow(
      `Set ${CLI_VARIABLE.LICENSE_KEY} to the key of the test licence, stored as ${CLI_TEST_LICENSE_KEY_SECRET} in the GitHub Production environment`,
    )
    expect(vi.mocked(systemExecutable)).not.toHaveBeenCalled()
  })
})
