import { readFileSync, writeFileSync } from "node:fs"
import process from "node:process"

import { COMMIT_EMOJIS, isCommitType, subjectProblems, typeOf } from "~/src/platform/commit-message"
import { FAILURE_EXIT_CODE, runProgram, scriptArguments } from "~/src/platform/executables"

const TRAILING_NEWLINE = /\n?$/u

const SKIP_SOURCES = new Set(["squash", "merge", "template"])

const isSubjectLine = (line: string): boolean => line.trim().length > 0 && !line.trim().startsWith("#")

const fail = (lines: readonly string[]): void => {
  process.stderr.write(`\n❌  ${lines.join("\n   ")}\n\n`)
  process.exitCode = FAILURE_EXIT_CODE
}

const run = (): void => {
  const [messageFile, source] = scriptArguments()

  if (messageFile === undefined || (source !== undefined && SKIP_SOURCES.has(source))) {
    return
  }

  const lines = readFileSync(messageFile, "utf8").split("\n")
  const subjectIndex = lines.findIndex((line) => isSubjectLine(line))
  const subjectLine = lines[subjectIndex]

  if (subjectLine === undefined) {
    return
  }

  const subject = subjectLine.trim()
  const problems = subjectProblems(subject)

  if (problems.length > 0) {
    fail(problems)

    return
  }

  const type = typeOf(subject)

  if (!isCommitType(type)) {
    return
  }

  writeFileSync(
    messageFile,
    lines.with(subjectIndex, `${COMMIT_EMOJIS[type]} ${subjectLine.trimEnd()}`).join("\n").replace(TRAILING_NEWLINE, "\n"),
  )
}

export const prepareCommitMessage = (): void => {
  try {
    run()
  } catch (error) {
    fail([`Failed to process commit message: ${String(error)}`])
  }
}

await runProgram({ main: prepareCommitMessage, meta: import.meta })
