import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { DUPLICATION_GATE, addedLines, checkDuplicates, duplicateProblems } from "~/src/platform/checks/check-duplicates"
import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE } from "~/src/platform/executables"
import { createTrackedDirectory } from "~/src/platform/testing/lib/content-directory"
import { type GitRepository, createGitRepository } from "~/src/platform/testing/lib/git-repository"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"

const FIRST = "src/lib/first.ts"
const SECOND = "src/lib/second.ts"
const FLOWS = "e2e/data/probe.flows.ts"
const COMMITTED_AT = "2026-12-01T12:00:00Z"
const PASSED = "✅ The branch adds no more duplicated code than SonarQube Cloud accepts.\n"
const NEW_LINES = 100

const { scripts } = zod.object({ scripts: zod.record(zod.string(), zod.string()) }).parse(JSON.parse(readFileSync("package.json", "utf8")))

const fragment = ({ end, name, start }: { readonly end: number; readonly name: string; readonly start: number }) => ({
  end,
  endLoc: { column: 0, line: end, position: 0 },
  name,
  start,
  startLoc: { column: 0, line: start, position: 0 },
})

const linesUpTo = (count: number): Set<number> => new Set(Array.from({ length: count }, (_line, index) => index + 1))

const block = (prefix: string): string =>
  Array.from(
    { length: DUPLICATION_GATE.MIN_LINES * 2 },
    (_line, index) => `export const ${prefix}${index} = read(${index}, "${index}")\n`,
  ).join("")

const createBranch = (): GitRepository => {
  const repository = createGitRepository()

  repository.writeFile({ file: FIRST, source: block("value") })
  repository.commit({ committedAt: COMMITTED_AT, subject: "feat: first" })

  return repository
}

describe("addedLines", () => {
  it("reads which lines of each file a diff adds, and none where it only removes lines", () => {
    const diff = [
      `diff --git a/${FIRST} b/${FIRST}`,
      `--- a/${FIRST}`,
      `+++ b/${FIRST}`,
      "@@ -1 +1 @@ export const first",
      "+const first = 1",
      "@@ -8,0 +9,3 @@",
      `diff --git a/${SECOND} b/${SECOND}`,
      `+++ b/${SECOND}`,
      "@@ -4,2 +3,0 @@",
    ].join("\n")

    expect(addedLines(diff)).toStrictEqual(
      new Map([
        [FIRST, new Set([1, 9, 10, 11])],
        [SECOND, new Set()],
      ]),
    )
  })
})

describe("duplicateProblems", () => {
  const added = new Map([[FIRST, linesUpTo(NEW_LINES)]])

  it("names both places and the share when more of the new lines are duplicated than SonarQube Cloud accepts", () => {
    const duplicates = [
      { firstFile: fragment({ end: 14, name: FIRST, start: 11 }), secondFile: fragment({ end: 34, name: SECOND, start: 31 }) },
      { firstFile: fragment({ end: 4, name: SECOND, start: 1 }), secondFile: fragment({ end: 9, name: SECOND, start: 6 }) },
    ]

    expect(duplicateProblems({ added, duplicates })).toStrictEqual([
      `${FIRST}:11-14 repeats ${SECOND}:31-34`,
      "4.0% of the 100 lines of code this branch adds are duplicated, and SonarQube Cloud accepts 3%: keep the repeated code in one place.",
    ])
  })

  it("counts a line once when several duplicates hold it", () => {
    const twice = { firstFile: fragment({ end: 13, name: FIRST, start: 11 }), secondFile: fragment({ end: 33, name: SECOND, start: 31 }) }

    expect(duplicateProblems({ added, duplicates: [twice, twice] })).toStrictEqual([])
  })

  it("accepts any duplicate in a change too small for the quality gate to count", () => {
    const small = new Map([[FIRST, linesUpTo(DUPLICATION_GATE.MIN_NEW_LINES - 1)]])
    const duplicates = [
      { firstFile: fragment({ end: 19, name: FIRST, start: 1 }), secondFile: fragment({ end: 19, name: SECOND, start: 1 }) },
    ]

    expect(duplicateProblems({ added: small, duplicates })).toStrictEqual([])
  })

  it("finds nothing on a branch that adds no line of code", () => {
    expect(duplicateProblems({ added: new Map(), duplicates: [] })).toStrictEqual([])
  })
})

describe("checkDuplicates", () => {
  it("fails on code the branch repeats from main, and names both places", () => {
    const output = captureProgramOutput()
    const repository = createBranch()

    repository.trackMain()
    repository.writeFile({ file: SECOND, source: block("value") })
    repository.commit({ committedAt: COMMITTED_AT, subject: "feat: second" })
    checkDuplicates(repository.path)

    expect(output.stderr()).toContain("repeats")
    expect(output.stderr()).toContain(FIRST)
    expect(output.stderr()).toContain(SECOND)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("passes over the duplicates that main already holds and the files that only list things", () => {
    const output = captureProgramOutput()
    const repository = createBranch()

    repository.writeFile({ file: SECOND, source: block("value") })
    repository.commit({ committedAt: COMMITTED_AT, subject: "feat: second" })
    repository.trackMain()
    repository.writeFile({ file: FLOWS, source: block("value") })
    repository.commit({ committedAt: COMMITTED_AT, subject: "test: flows" })
    checkDuplicates(repository.path)

    expect(output.stdout()).toBe(PASSED)
    expect(output.exitCode()).toBe(SUCCESS_EXIT_CODE)
  })

  it("compares with the last commit in a repository that has no main of a remote", () => {
    const output = captureProgramOutput()

    checkDuplicates(createBranch().path)

    expect(output.stdout()).toBe(PASSED)
  })

  it("says which git command failed in a repository without a commit", () => {
    const root = createTrackedDirectory({ [FIRST]: block("value") })

    expect(() => {
      checkDuplicates(root)
    }).toThrow("git diff")
  })
})

describe("check:pre-commit", () => {
  it("stops at a type error, a duplicate or a lint error before it reads the content, and runs no test", () => {
    expect(scripts["check:duplicates"]).toBe("bun src/platform/checks/check-duplicates.ts")
    expect(scripts["check:pre-commit"]).toMatch(
      / && bun run check:types && bun run check:duplicates && vp staged && bun run --parallel check:i18n check:content check:glossary$/u,
    )
  })
})
