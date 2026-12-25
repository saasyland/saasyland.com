import { spawnSync } from "node:child_process"
import process from "node:process"

import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

const NOT_OPEN = -1
const NOTHING_IGNORED_STATUS = 1
const GIT_OUTPUT_BYTES = 268_435_456
const FENCE = /^(?:`{3,}|~{3,})/u

export interface CodeBlock {
  readonly info: string
  readonly line: number
  readonly lines: readonly string[]
}

export interface ProseLine {
  readonly line: number
  readonly text: string
}

const closes = ({ fence, text }: { readonly fence: string; readonly text: string }): boolean => {
  const marker = text.trim()

  return marker.startsWith(fence) && marker.replaceAll(fence.charAt(0), "").length === 0
}

interface OpenBlock {
  readonly fence: string
  readonly info: string
  readonly start: number
}

const CLOSED: OpenBlock = { fence: "", info: "", start: NOT_OPEN }

export const codeBlocksOf = (source: string): { blocks: CodeBlock[]; prose: ProseLine[] } => {
  const lines = source.split("\n")
  const blocks: CodeBlock[] = []
  const prose: ProseLine[] = []
  let open = CLOSED

  for (const [index, text] of lines.entries()) {
    const [marker = ""] = FENCE.exec(text.trimStart()) ?? []

    if (open === CLOSED && marker.length === 0) {
      prose.push({ line: index + 1, text })
    } else if (open === CLOSED) {
      open = { fence: marker, info: text.trimStart().slice(marker.length).trim(), start: index }
    } else if (closes({ fence: open.fence, text })) {
      blocks.push({ info: open.info, line: open.start + 1, lines: lines.slice(open.start + 1, index) })
      open = CLOSED
    }
  }

  return { blocks, prose }
}

export const gitOutput = ({
  args,
  input = "",
  root,
}: {
  readonly args: readonly string[]
  readonly input?: string
  readonly root: string
}): string => {
  const { status, stderr, stdout } = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), args, {
    cwd: root,
    encoding: "utf8",
    input,
    maxBuffer: GIT_OUTPUT_BYTES,
  })

  if (status === SUCCESS_EXIT_CODE || status === NOTHING_IGNORED_STATUS) {
    return stdout
  }

  throw new Error(`git ${args.join(" ")} failed: ${stderr}`)
}

export const trackedFiles = (root: string): string[] =>
  gitOutput({ args: ["ls-files", "-z"], root })
    .split("\0")
    .filter((file) => file.length > 0)

export const reportedStatus = ({ passed, problems }: { readonly passed: string; readonly problems: readonly string[] }): number => {
  if (problems.length > 0) {
    console.error(problems.join("\n"))

    return FAILURE_EXIT_CODE
  }

  process.stdout.write(`${passed}\n`)

  return SUCCESS_EXIT_CODE
}
