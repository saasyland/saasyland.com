import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { spawnSync } from "node:child_process"
import { mkdtempDisposableSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { PACKAGE_MANAGER } from "~/src/data/cli"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

import { CLI_TEST_LICENSE_KEY_SECRET, verifyCliJourney } from "~/e2e/deployed/cli-journey"
import { APP_SLUG } from "~/src/presentation/branding"

const NPX_ASSUME_YES = "--yes"

export const verifyPublishedCli = (): void => {
  const [environment] = scriptArguments()

  if (environment !== ENVIRONMENT.PRODUCTION) {
    throw new Error(`Expected ${ENVIRONMENT.PRODUCTION}: the paid CLI journey runs against the production site only`)
  }

  const licenseKey = process.env[CLI_VARIABLE.LICENSE_KEY] ?? ""

  if (licenseKey === "") {
    throw new Error(
      `Set ${CLI_VARIABLE.LICENSE_KEY} to the key of the test licence, stored as ${CLI_TEST_LICENSE_KEY_SECRET} in the GitHub Production environment`,
    )
  }

  using home = mkdtempDisposableSync(join(tmpdir(), `${APP_SLUG}-cli-journey-`))

  const summary = verifyCliJourney((args) => {
    const { status, stdout } = spawnSync(
      systemExecutable({ name: SYSTEM_EXECUTABLE.ENV }),
      [PACKAGE_MANAGER.NPM.exec, NPX_ASSUME_YES, ...args],
      {
        cwd: home.path,
        encoding: "utf8",
        env: { ...process.env, [CLI_VARIABLE.LICENSE_KEY]: licenseKey, HOME: home.path, XDG_CONFIG_HOME: home.path },
        stdio: ["ignore", "pipe", "inherit"],
      },
    )

    return { status: status ?? FAILURE_EXIT_CODE, stdout }
  })
  process.stdout.write(`${summary}\n`)
}

runProgram({ main: verifyPublishedCli, meta: import.meta })
