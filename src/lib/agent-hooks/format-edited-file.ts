import { readFileSync } from "node:fs"
import { relative, resolve, sep } from "node:path"
import process from "node:process"

import { AGENT_HOOKS } from "~/src/modules/_core/constants/agent-hooks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { agentHooksZodSchemas } from "~/src/modules/_core/zod/agent-hooks"

import { packageExecutable, runCommand, runProgram, scriptArguments } from "~/src/lib/programs/executables"

const CODE_FILE = /\.[cm]?[jt]sx?$/u
const PARENT_DIRECTORY = ".."
const SUCCESS_EXIT_CODE = 0
const UNMATCHED = "--no-error-on-unmatched-pattern"

const isOutside = (path: string): boolean => path === PARENT_DIRECTORY || path.startsWith(`${PARENT_DIRECTORY}${sep}`)

export const editedProjectFiles = ({ input, root }: { readonly input: unknown; readonly root: string }): string[] => {
  const { cwd, tool_input } = agentHooksZodSchemas.editHookInput.parse(input)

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
  const [inputFile] = agentHooksZodSchemas.formatEditedFileArguments.parse(scriptArguments())
  const root = agentHooksZodSchemas.hookEnvironment.parse(process.env).CLAUDE_PROJECT_DIR
  const command = packageExecutable({ name: PROGRAMS.PACKAGE.VP, root })
  const failures = editedProjectFiles({ input: JSON.parse(readFileSync(inputFile, "utf8")), root })
    .flatMap((file) => formatCommands(file))
    .map((args) => runCommand({ args, capture: true, command, cwd: root }))
    .filter(({ status }) => status !== SUCCESS_EXIT_CODE)
  const [failure] = failures

  if (failure) {
    console.error(failures.map(({ stdout }) => stdout).join("\n"))
    process.exitCode = AGENT_HOOKS.FEEDBACK_EXIT_CODE
  }
}

runProgram({ main: formatEditedFile, meta: import.meta })
