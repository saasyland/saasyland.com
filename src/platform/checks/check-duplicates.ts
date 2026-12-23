import { type JscpdDuplicate, type JscpdFragment, getJscpdReport } from "jscpd"
import process from "node:process"
import * as zod from "zod"

import { gitOutput, reportedStatus } from "~/src/platform/docs-checks"
import { runProgram } from "~/src/platform/executables"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

export const DUPLICATION_GATE = { MAX_PERCENT: 3, MIN_LINES: 10, MIN_NEW_LINES: 20, MIN_TOKENS: 100 } as const

const PERCENT = 100
const FORMATS = "javascript,jsx,tsx,typescript"
const CODE_PATTERNS = ["*.cjs", "*.js", "*.jsx", "*.mjs", "*.mts", "*.ts", "*.tsx"]
const LIST_FILES = [
  "**/*.gen.ts",
  "e2e/data/*.flows.ts",
  "src/modules/_core/constants/**",
  "src/platform/features/features.ts",
  "src/platform/lint/*.ts",
]
const REMOTE_MAIN = `origin/${GITHUB_MAIN_BRANCH}`
const HEAD = "HEAD"
const DIFF_FILE = /^\+\+\+ b\/(?<file>.+)$/u
const DIFF_HUNK = /^@@ -\S+ \+(?<start>\d+)(?:,(?<count>\d+))? @@/u

const diffFileSchema = zod.object({ file: zod.string() })
const diffHunkSchema = zod.object({ count: zod.coerce.number().default(1), start: zod.coerce.number() })

export type AddedLines = ReadonlyMap<string, ReadonlySet<number>>

type Duplicate = Pick<JscpdDuplicate, "firstFile" | "secondFile">

export const addedLines = (diff: string): AddedLines => {
  const added = new Map<string, Set<number>>()
  let lines = new Set<number>()

  for (const line of diff.split("\n")) {
    const header = diffFileSchema.safeParse(DIFF_FILE.exec(line)?.groups)
    const hunk = diffHunkSchema.safeParse(DIFF_HUNK.exec(line)?.groups)

    if (header.success) {
      lines = new Set()
      added.set(header.data.file, lines)
    }

    if (hunk.success) {
      const { count, start } = hunk.data

      for (let number = start; number < start + count; number += 1) {
        lines.add(number)
      }
    }
  }

  return added
}

const addedPart = ({ added, fragment }: { readonly added: AddedLines; readonly fragment: JscpdFragment }): string[] =>
  [...(added.get(fragment.name) ?? [])]
    .filter((line) => line >= fragment.start && line <= fragment.end)
    .map((line) => `${fragment.name}:${line}`)

const place = ({ end, name, start }: JscpdFragment): string => `${name}:${start}-${end}`

export const duplicateProblems = ({
  added,
  duplicates,
}: {
  readonly added: AddedLines
  readonly duplicates: readonly Duplicate[]
}): string[] => {
  const total = [...added.values()].reduce((sum, lines) => sum + lines.size, 0)
  const repeated = duplicates.map(({ firstFile, secondFile }) => ({
    lines: [...addedPart({ added, fragment: firstFile }), ...addedPart({ added, fragment: secondFile })],
    text: `${place(firstFile)} repeats ${place(secondFile)}`,
  }))
  const percent = (new Set(repeated.flatMap(({ lines }) => lines)).size / Math.max(total, 1)) * PERCENT

  if (total < DUPLICATION_GATE.MIN_NEW_LINES || percent <= DUPLICATION_GATE.MAX_PERCENT) {
    return []
  }

  return [
    ...repeated.filter(({ lines }) => lines.length > 0).map(({ text }) => text),
    `${percent.toFixed(1)}% of the ${total} lines of code this branch adds are duplicated, and SonarQube Cloud accepts ${DUPLICATION_GATE.MAX_PERCENT}%: keep the repeated code in one place.`,
  ]
}

const branchBase = (root: string): string => {
  const main = gitOutput({ args: ["rev-parse", "--verify", "--quiet", REMOTE_MAIN], root }).trim()

  if (main.length === 0) {
    return HEAD
  }

  return gitOutput({ args: ["merge-base", main, HEAD], root }).trim()
}

export const checkDuplicates = (root = process.cwd()): void => {
  const added = addedLines(
    gitOutput({
      args: [
        "diff",
        "--unified=0",
        "--no-color",
        "--no-ext-diff",
        branchBase(root),
        "--",
        ...CODE_PATTERNS,
        ...LIST_FILES.map((pattern) => `:(exclude,glob)${pattern}`),
      ],
      root,
    }),
  )
  const { duplicates } = getJscpdReport(
    [
      "--ignore-literals",
      `--min-lines=${DUPLICATION_GATE.MIN_LINES}`,
      `--min-tokens=${DUPLICATION_GATE.MIN_TOKENS}`,
      `--format=${FORMATS}`,
      `--ignore=${LIST_FILES.join(",")}`,
      ".",
    ],
    { cwd: root },
  )

  process.exitCode = reportedStatus({
    passed: "✅ The branch adds no more duplicated code than SonarQube Cloud accepts.",
    problems: duplicateProblems({ added, duplicates }),
  })
}

await runProgram({ main: checkDuplicates, meta: import.meta })
