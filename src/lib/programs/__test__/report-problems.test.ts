import { describe, expect, it } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { reportProblems } from "~/src/lib/programs/report-problems"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

const PASSED = "✅ Every page has a title."

describe(reportProblems, () => {
  it("prints what passed when there is no problem, and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    reportProblems({ passed: PASSED, problems: [] })

    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints each problem on its own line and fails", () => {
    const output = captureProgramOutput()

    reportProblems({ passed: PASSED, problems: ["a.mdx has no title", "b.mdx has no title"] })

    expect(output.stdout()).toBe("")
    expect(output.stderr()).toBe("a.mdx has no title\nb.mdx has no title\n")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("indents the problems under their title", () => {
    const output = captureProgramOutput()

    reportProblems({ passed: PASSED, problems: ["a.mdx", "b.mdx"], title: "✗ Pages without a title:" })

    expect(output.stderr()).toBe("✗ Pages without a title:\n  a.mdx\n  b.mdx\n")
  })
})
