import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { spawnSync } from "node:child_process"
import { mkdtempDisposableSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

import { CLI_TEST_LICENSE_KEY_SECRET, verifyCliJourney } from "~/e2e/deployed/cli-journey"
import { APP_SLUG } from "~/src/presentation/branding"

const NPX_ASSUME_YES = "--yes"

export const verifyPublishedCli = (): void => {
  const [environment] = scriptArguments()

  if (environment !== ENVIRONMENT.NAME.PRODUCTION) {
    throw new Error(`Expected ${ENVIRONMENT.NAME.PRODUCTION}: the paid CLI journey runs against the production site only`)
  }

  const licenseKey = process.env[CLI_VARIABLE.LICENSE_KEY]

  if (licenseKey) {
    using home = mkdtempDisposableSync(join(tmpdir(), `${APP_SLUG}-cli-journey-`))

    const summary = verifyCliJourney((args) => {
      const { status, stdout } = spawnSync(
        systemExecutable({ name: PROGRAMS.SYSTEM.ENV }),
        [CLI.PACKAGE_MANAGER.NPM.exec, NPX_ASSUME_YES, ...args],
        {
          cwd: home.path,
          encoding: "utf8",
          env: { ...process.env, [CLI_VARIABLE.LICENSE_KEY]: licenseKey, HOME: home.path, XDG_CONFIG_HOME: home.path },
          stdio: ["ignore", "pipe", "inherit"],
        },
      )

      return { status: status ?? PROGRAMS.EXIT_CODE.FAILURE, stdout }
    })
    process.stdout.write(`${summary}\n`)

    return
  }

  throw new Error(
    `Set ${CLI_VARIABLE.LICENSE_KEY} to the key of the test licence, stored as ${CLI_TEST_LICENSE_KEY_SECRET} in the GitHub Production environment`,
  )
}

runProgram({ main: verifyPublishedCli, meta: import.meta })
