import process from "node:process"

import { TOOL_PACKAGES, bunfigOption } from "~/scripts/dependencies"
import { FAILURE_EXIT_CODE, runCommand } from "~/scripts/run-command"

const SUCCESS_EXIT_CODE = 0

export const toolInstallArguments = (directory: string): string[] => [
  "install",
  "--cwd",
  directory,
  bunfigOption(directory),
  "--frozen-lockfile",
]

export type RunBun = (args: readonly string[]) => number

export const installTools = (run: RunBun): string[] =>
  TOOL_PACKAGES.filter((directory) => run(toolInstallArguments(directory)) !== SUCCESS_EXIT_CODE)

if (import.meta.main) {
  const failed = installTools((args) => runCommand(process.execPath, args).status)

  if (failed.length > 0) {
    console.error(`✗ bun install failed in ${failed.join(", ")}`)
    process.exit(FAILURE_EXIT_CODE)
  }
}
