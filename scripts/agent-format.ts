import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import process from "node:process"

import { PACKAGE_EXECUTABLE, packageExecutable } from "~/src/lib/executables"

import { FEEDBACK_EXIT_CODE, editHookInputSchema, editedProjectFiles, formatCommands } from "~/scripts/agent-hooks"
import { runCommand } from "~/scripts/run-command"

const SUCCESS_EXIT_CODE = 0
const STANDARD_INPUT = 0
const ROOT = resolve(import.meta.dirname, "..")

const input = editHookInputSchema.parse(JSON.parse(readFileSync(STANDARD_INPUT, "utf8")))
const failures = editedProjectFiles(input, ROOT)
  .flatMap((file) => formatCommands(file))
  .map((args) => runCommand(packageExecutable(PACKAGE_EXECUTABLE.VP), args, { capture: true, cwd: ROOT }))
  .filter(({ status }) => status !== SUCCESS_EXIT_CODE)

if (failures.length > 0) {
  console.error(failures.map(({ stdout }) => stdout).join("\n"))
  process.exit(FEEDBACK_EXIT_CODE)
}
