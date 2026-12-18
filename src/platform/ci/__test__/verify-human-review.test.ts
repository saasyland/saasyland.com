import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { checkHumanReview, isHumanReviewPath, verifyHumanReview } from "~/src/platform/ci/verify-human-review"
import { FAILURE_EXIT_CODE } from "~/src/platform/executables"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

import { GITHUB_HUMAN_REVIEW_LABEL } from "~/src/integrations/github/github.constants"

import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

const MIGRATION = "src/integrations/drizzle-orm/migrations/0042_orders.sql"
const CHECK_SCRIPT = "src/platform/checks/check-content.ts"
const ENVIRONMENT_FILE = ".env.production"
const CLI_ROUTE = "src/routes/api/cli.v1.activate.ts"
const ORDINARY = "src/lib/cn.ts"
const OTHER_LABEL = "documentation"
const DIRECTORY_SUFFIX = /\/$/u
const WILDCARD = "*"
const CHANGED_FILES = "changed-files.txt"

const example = (path: string): string => path.replace(WILDCARD, "example").replace(DIRECTORY_SUFFIX, "/example.ts")

describe("isHumanReviewPath", () => {
  it("matches a file under a listed folder and a file that a listed pattern names", () => {
    expect(
      [MIGRATION, CHECK_SCRIPT, ENVIRONMENT_FILE, CLI_ROUTE, "vite.config.ts", "src/platform/ci/verify-human-review.ts"].filter(
        (file) => !isHumanReviewPath(file),
      ),
    ).toStrictEqual([])
  })

  it("leaves every other file alone, including one whose name only starts like a listed folder or pattern", () => {
    expect(
      [ORDINARY, "src/integrations/polar-docs.md", "src/platform/checks.ts", "e2e/vite.config.ts"].filter((file) =>
        isHumanReviewPath(file),
      ),
    ).toStrictEqual([])
  })

  it("matches an example of every listed path, so the list holds no pattern that can never match", () => {
    expect(HUMAN_REVIEW_PATHS.map((path) => example(path)).filter((file) => !isHumanReviewPath(file))).toStrictEqual([])
  })
})

describe("checkHumanReview", () => {
  const files = [CHECK_SCRIPT, ORDINARY, MIGRATION, CHECK_SCRIPT]
  const listed = `  - ${MIGRATION}\n  - ${CHECK_SCRIPT}`

  it("passes a pull request that changes no path under human review", () => {
    expect(checkHumanReview({ files: [ORDINARY], labels: [] })).toStrictEqual({
      message: "This pull request changes no path under human review.",
      passed: true,
    })
  })

  it("fails a change to a path under human review until a person adds the label, and names each path once", () => {
    expect(checkHumanReview({ files, labels: [OTHER_LABEL] })).toStrictEqual({
      message: `This pull request changes paths under human review:\n${listed}\nOnce a person has read the change, they add the ${GITHUB_HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See https://saasyland.com/docs/conventions/git-workflow#human-review`,
      passed: false,
    })
  })

  it("passes the same change once the label is on the pull request", () => {
    expect(checkHumanReview({ files, labels: [GITHUB_HUMAN_REVIEW_LABEL] })).toStrictEqual({
      message: `A person approved these paths under human review with the ${GITHUB_HUMAN_REVIEW_LABEL} label:\n${listed}`,
      passed: true,
    })
  })
})

const runCheck = ({ files, labels }: { readonly files: readonly string[]; readonly labels: readonly string[] }): void => {
  const root = createContentDirectory({ [CHANGED_FILES]: `${files.join("\n")}\n` })

  withScriptArguments([join(root, CHANGED_FILES)])
  vi.stubEnv("LABELS", JSON.stringify(labels))
  verifyHumanReview()
}

describe("verifyHumanReview", () => {
  it("prints the paths under human review and fails until the pull request has the label", () => {
    const output = captureProgramOutput()

    runCheck({ files: [ORDINARY, MIGRATION], labels: [OTHER_LABEL] })

    expect(output.stdout()).toBe(`${checkHumanReview({ files: [MIGRATION], labels: [] }).message}\n`)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("passes once a person has added the label", () => {
    const output = captureProgramOutput()

    runCheck({ files: [MIGRATION], labels: [GITHUB_HUMAN_REVIEW_LABEL] })

    expect(output.stdout()).toContain(`with the ${GITHUB_HUMAN_REVIEW_LABEL} label`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("refuses to run without the file of changed paths or the labels", () => {
    withScriptArguments([])

    expect(() => {
      verifyHumanReview()
    }).toThrow(zod.ZodError)
  })
})
