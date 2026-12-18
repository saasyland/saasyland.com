import { readFileSync } from "node:fs"
import { relative, resolve, sep } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { PACKAGE_EXECUTABLE, packageExecutable, runCommand } from "~/src/platform/executables"

const CODE_FILE = /\.[cm]?[jt]sx?$/u
const PARENT_DIRECTORY = ".."
const STANDARD_INPUT = 0
const SUCCESS_EXIT_CODE = 0
const UNMATCHED = "--no-error-on-unmatched-pattern"

export const FEEDBACK_EXIT_CODE = 2

const editHookInputSchema = zod.object({ cwd: zod.string(), tool_input: zod.object({ file_path: zod.string() }) })

const isOutside = (path: string): boolean => path === PARENT_DIRECTORY || path.startsWith(`${PARENT_DIRECTORY}${sep}`)

export const editedProjectFiles = ({ input, root }: { readonly input: unknown; readonly root: string }): string[] => {
  const { cwd, tool_input } = editHookInputSchema.parse(input)

  return [relative(root, resolve(cwd, tool_input.file_path))].filter((path) => !isOutside(path))
}

export const formatCommands = (file: string): string[][] => {
  const format = ["fmt", UNMATCHED, file]

  if (!CODE_FILE.test(file)) {
    return [format]
  }

  return [format, ["lint", "--fix", UNMATCHED, file]]
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, "..")
  const command = packageExecutable({ name: PACKAGE_EXECUTABLE.VP, root })
  const failures = editedProjectFiles({ input: JSON.parse(readFileSync(STANDARD_INPUT, "utf8")), root })
    .flatMap((file) => formatCommands(file))
    .map((args) => runCommand({ args, capture: true, command, cwd: root }))
    .filter(({ status }) => status !== SUCCESS_EXIT_CODE)

  if (failures.length > 0) {
    console.error(failures.map(({ stdout }) => stdout).join("\n"))
    process.exitCode = FEEDBACK_EXIT_CODE
  }
}
