import process from "node:process"

import { FAILURE_EXIT_CODE } from "~/src/lib/programs/executables"

interface Report {
  readonly passed: string
  readonly problems: readonly string[]
  readonly title?: string
}

export const reportProblems = ({ passed, problems, title = "" }: Report): void => {
  if (problems.length === 0) {
    process.stdout.write(`${passed}\n`)

    return
  }

  const report = title === "" ? problems.join("\n") : [title, ...problems].join("\n  ")
  process.stderr.write(`${report}\n`)
  process.exitCode = FAILURE_EXIT_CODE
}
