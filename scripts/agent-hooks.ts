import { relative, resolve, sep } from "node:path"
import * as zod from "zod"

import { LOCAL_SERVER, TEST_SERVER_PORTS } from "~/src/data/local-server"

const LINTED_FILE = /\.[cm]?[jt]sx?$/u
const PARENT = ".."

export const FEEDBACK_EXIT_CODE = 2

export const ALL_PORTS_TAKEN = `Every browser test port from ${String(TEST_SERVER_PORTS.FIRST)} to ${String(TEST_SERVER_PORTS.LAST)} is in use: run browser tests once one is free, and never stop a server you did not start.`

export const editHookInputSchema = zod.object({ cwd: zod.string(), tool_input: zod.object({ file_path: zod.string() }) })

export type EditHookInput = zod.infer<typeof editHookInputSchema>

const isOutside = (path: string): boolean => path === PARENT || path.startsWith(`${PARENT}${sep}`)

export const editedProjectFiles = ({ cwd, tool_input }: EditHookInput, root: string): string[] =>
  [relative(root, resolve(cwd, tool_input.file_path))].filter((path) => !isOutside(path))

export const formatCommands = (file: string): string[][] => [["fmt", file], ...(LINTED_FILE.test(file) ? [["lint", "--fix", file]] : [])]

export const testServerPorts = (): number[] =>
  Array.from({ length: TEST_SERVER_PORTS.LAST - TEST_SERVER_PORTS.FIRST + 1 }, (_, offset) => TEST_SERVER_PORTS.FIRST + offset)

const portMessage = (port: number): string =>
  `Free browser test port: ${String(port)}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(port)}.`

export const freePortMessage = (isListening: (port: number) => boolean): string => {
  const [message = ALL_PORTS_TAKEN] = testServerPorts()
    .filter((port) => !isListening(port))
    .map((port) => portMessage(port))

  return message
}
