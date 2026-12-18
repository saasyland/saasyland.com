import { spawnSync } from "node:child_process"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, isExecutable, runProgram, systemExecutable } from "~/src/platform/executables"

import { codeUnitOrder } from "~/src/lib/sort-order"

export const HOOKS_DIRECTORY = ".vite-hooks"
export const DISPATCHER_DIRECTORY = `${HOOKS_DIRECTORY}/_`

const GIT_SUCCESS = 0
const REPAIR_COMMAND = `git config --local core.hooksPath ${DISPATCHER_DIRECTORY} && bunx vp hooks enable`

const git = ({ args, directory }: { args: readonly string[]; directory: string }): { output: string; succeeded: boolean } => {
  const { status, stdout } = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), args, { cwd: directory, encoding: "utf8" })

  return { output: stdout.trim(), succeeded: status === GIT_SUCCESS }
}

export const gitHookProblems = ({ hooksPath, root }: { hooksPath: string; root: string }): string[] => {
  const hooks = readdirSync(join(root, HOOKS_DIRECTORY), { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ name }) => name)
    .toSorted(codeUnitOrder)
  const pathProblems = hooksPath === DISPATCHER_DIRECTORY ? [] : [`core.hooksPath is "${hooksPath}" instead of "${DISPATCHER_DIRECTORY}"`]
  const missingHooks = hooks.filter((hook) => !isExecutable(join(root, DISPATCHER_DIRECTORY, hook)))

  return [
    ...pathProblems,
    ...missingHooks.map((hook) => `${DISPATCHER_DIRECTORY}/${hook} is missing or not executable, so Git skips the ${hook} hook`),
  ]
}

export const verifyGitHooks = (directory = process.cwd()): void => {
  const toplevel = git({ args: ["rev-parse", "--show-toplevel"], directory })

  if (toplevel.succeeded) {
    const problems = gitHookProblems({
      hooksPath: git({ args: ["config", "--get", "core.hooksPath"], directory }).output,
      root: toplevel.output,
    })

    if (problems.length > 0) {
      process.stderr.write(
        `\n❌  Git does not run the commit hooks of ${toplevel.output}:\n   ${problems.join("\n   ")}\n   Run: ${REPAIR_COMMAND}\n\n`,
      )
      process.exitCode = FAILURE_EXIT_CODE
    }
  }
}

await runProgram({ main: verifyGitHooks, meta: import.meta })
