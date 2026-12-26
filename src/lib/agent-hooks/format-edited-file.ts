import { readFileSync } from "node:fs"
import { relative, resolve, sep } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { PACKAGE_EXECUTABLE, packageExecutable, runCommand, runProgram, scriptArguments } from "~/src/lib/programs/executables"

const CODE_FILE = /\.[cm]?[jt]sx?$/u
const PARENT_DIRECTORY = ".."
const SUCCESS_EXIT_CODE = 0
const UNMATCHED = "--no-error-on-unmatched-pattern"

export const FEEDBACK_EXIT_CODE = 2

const editHookInputSchema = zod.object({ cwd: zod.string(), tool_input: zod.object({ file_path: zod.string() }) })
const hookEnvironmentSchema = zod.object({ CLAUDE_PROJECT_DIR: zod.string().min(1) })
const argumentsSchema = zod.tuple([zod.string().min(1)])

const isOutside = (path: string): boolean => path === PARENT_DIRECTORY || path.startsWith(`${PARENT_DIRECTORY}${sep}`)

export const editedProjectFiles = ({ input, root }: { readonly input: unknown; readonly root: string }): string[] => {
  const { cwd, tool_input } = editHookInputSchema.parse(input)

  return [relative(root, resolve(cwd, tool_input.file_path))].filter((path) => !isOutside(path))
}

export const formatCommands = (file: string): string[][] => {
  const format = ["fmt", UNMATCHED, file]

  if (CODE_FILE.test(file)) {
    return [format, ["lint", "--fix", UNMATCHED, file]]
  }

  return [format]
}

export const formatEditedFile = (): void => {
  const [inputFile] = argumentsSchema.parse(scriptArguments())
  const { CLAUDE_PROJECT_DIR: root } = hookEnvironmentSchema.parse(process.env)
  const command = packageExecutable({ name: PACKAGE_EXECUTABLE.VP, root })
  const failures = editedProjectFiles({ input: JSON.parse(readFileSync(inputFile, "utf8")), root })
    .flatMap((file) => formatCommands(file))
    .map((args) => runCommand({ args, capture: true, command, cwd: root }))
    .filter(({ status }) => status !== SUCCESS_EXIT_CODE)
  const [failure] = failures

  if (failure) {
    console.error(failures.map(({ stdout }) => stdout).join("\n"))
    process.exitCode = FEEDBACK_EXIT_CODE
  }
}

runProgram({ main: formatEditedFile, meta: import.meta })
