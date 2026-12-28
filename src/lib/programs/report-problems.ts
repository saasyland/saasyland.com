import process from "node:process"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

export const reportProblems = ({
  passed,
  problems,
  title,
}: {
  readonly passed: string
  readonly problems: readonly string[]
  readonly title?: string
}): void => {
  if (problems.length === 0) {
    process.stdout.write(`${passed}\n`)

    return
  }

  const report = title ? [title, ...problems].join("\n  ") : problems.join("\n")
  process.stderr.write(`${report}\n`)
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}
