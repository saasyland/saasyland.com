import { readFileSync } from "node:fs"
import process from "node:process"
import { setTimeout as sleep } from "node:timers/promises"
import * as zod from "zod"

import {
  FAILURE_EXIT_CODE,
  PACKAGE_EXECUTABLE,
  SUCCESS_EXIT_CODE,
  SYSTEM_EXECUTABLE,
  packageExecutable,
  runCommand,
  scriptArguments,
  systemExecutable,
} from "~/src/platform/executables"
import { PLAYWRIGHT_DISTRIBUTION, PLAYWRIGHT_IMAGE, playwrightImage } from "~/src/platform/toolchain/playwright-image"

import { attemptAsync } from "~/src/lib/result"

import { VISUAL_BROWSER_VARIABLE, VISUAL_PROJECT } from "~/e2e/data/visual"
import { PLAYWRIGHT_CONFIG_DIRECTORY, SERVER_URL } from "~/e2e/playwright.config"

const VISUAL_BROWSER = {
  PORT: 3000,
  USER: "pwuser",
} as const

const INTERRUPTED_EXIT_CODE = 130
const POLL_INTERVAL_MS = 1000
const START_TIMEOUT_MS = 300_000
const READY_LINE = "Listening on ws://"
const PLAYWRIGHT_PACKAGE = "node_modules/@playwright/test/package.json"

const packageSchema = zod.object({ version: zod.string().regex(/^\d+\.\d+\.\d+$/u) })
const addressSchema = zod.string().regex(/^127\.0\.0\.1:\d+$/u)

const docker = (args: readonly string[]): string => {
  const { status, stdout } = runCommand({ args, capture: true, command: systemExecutable({ name: SYSTEM_EXECUTABLE.DOCKER }) })
  if (status === SUCCESS_EXIT_CODE) {
    return stdout.trim()
  }

  throw new Error(`docker ${args.join(" ")} exited with ${String(status)}`)
}

const startBrowser = (version: string): string => {
  const image = playwrightImage({ distribution: PLAYWRIGHT_DISTRIBUTION.VISUAL, version })
  if (
    runCommand({
      args: ["pull", "--quiet", "--platform", PLAYWRIGHT_IMAGE.PLATFORM, image],
      command: systemExecutable({ name: SYSTEM_EXECUTABLE.DOCKER }),
    }).status === SUCCESS_EXIT_CODE
  ) {
    return docker([
      "run",
      "--detach",
      "--rm",
      "--init",
      "--platform",
      PLAYWRIGHT_IMAGE.PLATFORM,
      "--publish",
      `127.0.0.1::${String(VISUAL_BROWSER.PORT)}`,
      "--user",
      VISUAL_BROWSER.USER,
      "--workdir",
      `/home/${VISUAL_BROWSER.USER}`,
      image,
      "npx",
      "--yes",
      `playwright@${version}`,
      "run-server",
      "--port",
      String(VISUAL_BROWSER.PORT),
      "--host",
      "0.0.0.0",
    ])
  }

  throw new Error(`docker could not pull ${image}; start Docker and try again`)
}

const waitUntilListening = async ({ container, deadline }: { readonly container: string; readonly deadline: number }): Promise<void> => {
  if (docker(["logs", container]).includes(READY_LINE)) {
    return
  }

  if (Date.now() > deadline) {
    throw new Error(`The browser server in ${container} did not start within ${String(START_TIMEOUT_MS)} ms`)
  }

  await sleep(POLL_INTERVAL_MS)
  await waitUntilListening({ container, deadline })
}

const refuseRunningServer = async (): Promise<void> => {
  const answer = await attemptAsync(() => fetch(SERVER_URL))
  if (answer.ok) {
    throw new Error(
      `A server already answers at ${SERVER_URL}. The visual tests compare the seeded test data, so stop that server and run them again: Playwright then resets the database, builds and starts its own.`,
    )
  }
}

const runVisualTests = async (): Promise<number> => {
  await refuseRunningServer()
  const { version } = packageSchema.parse(JSON.parse(readFileSync(PLAYWRIGHT_PACKAGE, "utf8")))
  const container = startBrowser(version)

  using cleanUp = new DisposableStack()
  cleanUp.defer(() => {
    docker(["stop", container])
  })

  await waitUntilListening({ container, deadline: Date.now() + START_TIMEOUT_MS })
  const [published] = docker(["port", container, `${String(VISUAL_BROWSER.PORT)}/tcp`]).split("\n")
  const address = addressSchema.parse(published)
  const env = { ...process.env, [VISUAL_BROWSER_VARIABLE]: `ws://${address}/` }

  return runCommand({
    args: ["test", "--config", PLAYWRIGHT_CONFIG_DIRECTORY, `--project=${VISUAL_PROJECT}`, ...scriptArguments()],
    command: packageExecutable({ name: PACKAGE_EXECUTABLE.PLAYWRIGHT }),
    env,
  }).status
}

if (import.meta.main) {
  process.on("SIGINT", () => {
    process.exitCode = INTERRUPTED_EXIT_CODE
  })
  const tested = await attemptAsync(runVisualTests)

  if (tested.ok) {
    process.exitCode = tested.value
  } else {
    console.error(tested.error)
    process.exitCode = FAILURE_EXIT_CODE
  }
}
