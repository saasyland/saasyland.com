import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/platform/executables"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { PACKAGE_MANAGER } from "~/src/data/cli"

import { CLI_TEST_LICENSE_KEY_SECRET, verifyCliJourney } from "~/e2e/deployed/cli-journey"

const NPX_ASSUME_YES = "--yes"

export const verifyPublishedCli = (): void => {
  const [environment] = scriptArguments()

  if (environment !== ENVIRONMENT.PRODUCTION) {
    throw new Error(`Expected ${ENVIRONMENT.PRODUCTION}: the paid CLI journey runs against the production site only`)
  }

  const licenseKey = process.env[CLI_VARIABLE.LICENSE_KEY]

  if (licenseKey === undefined || licenseKey.length === 0) {
    throw new Error(
      `Set ${CLI_VARIABLE.LICENSE_KEY} to the key of the test licence, stored as ${CLI_TEST_LICENSE_KEY_SECRET} in the GitHub Production environment`,
    )
  }

  const home = mkdtempSync(join(tmpdir(), "saasyland-cli-journey-"))

  try {
    const summary = verifyCliJourney((args) => {
      const { status, stdout } = spawnSync(
        systemExecutable({ name: SYSTEM_EXECUTABLE.ENV }),
        [PACKAGE_MANAGER.NPM.exec, NPX_ASSUME_YES, ...args],
        {
          cwd: home,
          encoding: "utf8",
          env: { ...process.env, [CLI_VARIABLE.LICENSE_KEY]: licenseKey, HOME: home, XDG_CONFIG_HOME: home },
          stdio: ["ignore", "pipe", "inherit"],
        },
      )

      return { status: status ?? FAILURE_EXIT_CODE, stdout }
    })
    process.stdout.write(`${summary}\n`)
  } finally {
    rmSync(home, { force: true, recursive: true })
  }
}

await runProgram({ main: verifyPublishedCli, meta: import.meta })
