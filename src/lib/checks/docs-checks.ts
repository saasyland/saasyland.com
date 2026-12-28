import { spawnSync } from "node:child_process"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Checks } from "~/src/modules/_core/types/checks"

import { systemExecutable } from "~/src/lib/programs/executables"

const NOT_OPEN = -1
const NOTHING_IGNORED_STATUS = 1
const GIT_OUTPUT_BYTES = 268_435_456
const FENCE = /^(?:`{3,}|~{3,})/u

const closes = ({ fence, text }: { readonly fence: string; readonly text: string }): boolean => {
  const marker = text.trim()

  return marker.startsWith(fence) && new Set(marker).size === 1
}

const CLOSED: {
  readonly fence: string
  readonly info: string
  readonly start: number
} = { fence: "", info: "", start: NOT_OPEN }

export const codeBlocksOf = (source: string): { blocks: Checks["codeBlock"][]; prose: Checks["proseLine"][] } => {
  const lines = source.split("\n")
  const blocks: Checks["codeBlock"][] = []
  const prose: Checks["proseLine"][] = []
  let open = CLOSED

  for (const [index, text] of lines.entries()) {
    const [marker] = FENCE.exec(text.trimStart()) ?? []

    if (open === CLOSED && marker) {
      open = { fence: marker, info: text.trimStart().slice(marker.length).trim(), start: index }
    } else if (open === CLOSED) {
      prose.push({ line: index + 1, text })
    } else if (closes({ fence: open.fence, text })) {
      blocks.push({ info: open.info, line: open.start + 1, lines: lines.slice(open.start + 1, index) })
      open = CLOSED
    }
  }

  return { blocks, prose }
}

export const gitOutput = ({
  args,
  input,
  root,
}: {
  readonly args: readonly string[]
  readonly input?: string
  readonly root: string
}): string => {
  const { status, stderr, stdout } = spawnSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), args, {
    cwd: root,
    encoding: "utf8",
    input,
    maxBuffer: GIT_OUTPUT_BYTES,
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS || status === NOTHING_IGNORED_STATUS) {
    return stdout
  }

  throw new Error(`git ${args.join(" ")} failed: ${stderr}`)
}

export const trackedFiles = (root: string): string[] =>
  gitOutput({ args: ["ls-files", "-z"], root })
    .split("\0")
    .filter(Boolean)
