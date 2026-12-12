import { existsSync } from "node:fs"
import { dirname, extname, join, relative } from "node:path"
import process from "node:process"
import { text } from "node:stream/consumers"
import * as zod from "zod"

import { type CommandResult, runCommand } from "./run-command.ts"

export const LINTED_EXTENSIONS: readonly string[] = [".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]
export const REPORT_EXIT_CODE = 2

const SUCCESS_EXIT_CODE = 0
const VITE_CONFIG = "vite.config.ts"
const PARENT_DIRECTORY = ".."

const hookInputSchema = zod.object({ tool_input: zod.object({ file_path: zod.string() }) })

export type Run = (command: string, args: readonly string[], cwd: string) => CommandResult

export interface FormatResult {
  readonly code: number
  readonly report: string
}

const DONE: FormatResult = { code: SUCCESS_EXIT_CODE, report: "" }

const repositoryRoot = (file: string, run: Run): string => {
  const { status, stdout } = run("git", ["rev-parse", "--show-toplevel"], dirname(file))

  return status === SUCCESS_EXIT_CODE ? stdout.trim() : ""
}

const isFormatted = (root: string, path: string, run: Run): boolean =>
  root !== "" &&
  existsSync(join(root, VITE_CONFIG)) &&
  !path.startsWith(PARENT_DIRECTORY) &&
  run("git", ["check-ignore", "--quiet", path], root).status !== SUCCESS_EXIT_CODE

export const formatEditedFile = (input: unknown, run: Run): FormatResult => {
  const parsed = hookInputSchema.safeParse(input)

  if (!parsed.success || !existsSync(parsed.data.tool_input.file_path)) {
    return DONE
  }

  const file = parsed.data.tool_input.file_path
  const root = repositoryRoot(file, run)
  const path = relative(root, file)

  if (!isFormatted(root, path, run)) {
    return DONE
  }

  run(process.execPath, ["x", "vp", "fmt", path], root)

  if (!LINTED_EXTENSIONS.includes(extname(path))) {
    return DONE
  }

  const lint = run(process.execPath, ["x", "vp", "lint", "--fix", path], root)

  return lint.status === SUCCESS_EXIT_CODE ? DONE : { code: REPORT_EXIT_CODE, report: `${path} still has lint errors:\n${lint.stdout}` }
}

if (import.meta.main) {
  const { code, report } = formatEditedFile(JSON.parse(await text(process.stdin)), (command, args, cwd) =>
    runCommand(command, args, { capture: true, cwd }),
  )

  if (report !== "") {
    console.error(report)
  }

  process.exitCode = code
}
