import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { CI } from "~/src/modules/_core/constants/ci"
import { HTTP } from "~/src/modules/_core/constants/http"
import { HUMAN_REVIEW } from "~/src/modules/_core/constants/human-review"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"

import { checkHumanReview, isHumanReviewPath, verifyHumanReview } from "~/src/lib/ci/verify-human-review"
import { systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const MIGRATION = "src/integrations/drizzle-orm/migrations/0042_orders.sql"
const CHECK_SCRIPT = "src/lib/checks/check-content.ts"
const ENVIRONMENT_FILE = ".env.production"
const CLI_ROUTE = "src/routes/api/cli.v1.activate.ts"
const ORDINARY = "src/lib/forms/email-suggestion.ts"
const OTHER_LABEL = "documentation"
const DIRECTORY_SUFFIX = /\/$/u
const WILDCARD = "*"
const CHANGED_FILES = "changed-files.txt"
const REPOSITORY = "saasyland/saasyland.com"
const PULL_REQUEST = "813"
const ADD_LABEL = `Once a person has read the change, they add the ${GITHUB.HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See https://saasyland.com/docs/conventions/git-workflow#human-review`
const REMOVE_LABEL = [
  "api",
  "--method",
  HTTP.METHOD.DELETE,
  `repos/${REPOSITORY}/issues/${PULL_REQUEST}/labels/${GITHUB.HUMAN_REVIEW_LABEL}`,
  "--silent",
]

const example = (path: string): string => path.replace(WILDCARD, "example").replace(DIRECTORY_SUFFIX, "/example.ts")

describe(isHumanReviewPath, () => {
  it("matches a file under a listed folder and a file that a listed pattern names", () => {
    expect(
      [MIGRATION, CHECK_SCRIPT, ENVIRONMENT_FILE, CLI_ROUTE, "vite.config.ts", "src/lib/ci/verify-human-review.ts"].filter(
        (file) => !isHumanReviewPath(file),
      ),
    ).toStrictEqual([])
  })

  it("leaves every other file alone, including one whose name only starts like a listed folder or pattern", () => {
    expect(
      [ORDINARY, "src/integrations/polar-docs.md", "src/lib/checks.ts", "e2e/vite.config.ts"].filter((file) => isHumanReviewPath(file)),
    ).toStrictEqual([])
  })

  it("matches an example of every listed path, so the list holds no pattern that can never match", () => {
    expect(HUMAN_REVIEW.PATHS.map((path) => example(path)).filter((file) => !isHumanReviewPath(file))).toStrictEqual([])
  })
})

describe(checkHumanReview, () => {
  const files = [CHECK_SCRIPT, ORDINARY, MIGRATION, CHECK_SCRIPT]
  const listed = `  - ${MIGRATION}\n  - ${CHECK_SCRIPT}`

  it("passes a pull request that changes no path under human review, new commits included", () => {
    expect(
      checkHumanReview({ action: CI.PULL_REQUEST_ACTION.SYNCHRONIZE, files: [ORDINARY], labels: [GITHUB.HUMAN_REVIEW_LABEL] }),
    ).toStrictEqual({
      message: "This pull request changes no path under human review.",
      passed: true,
      staleLabel: false,
    })
  })

  it("fails a change to a path under human review until a person adds the label, and names each path once", () => {
    expect(checkHumanReview({ action: CI.PULL_REQUEST_ACTION.SYNCHRONIZE, files, labels: [OTHER_LABEL] })).toStrictEqual({
      message: `This pull request changes paths under human review:\n${listed}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: false,
    })
  })

  it("passes the same change once a person adds the label", () => {
    expect(checkHumanReview({ action: CI.PULL_REQUEST_ACTION.LABELED, files, labels: [GITHUB.HUMAN_REVIEW_LABEL] })).toStrictEqual({
      message: `A person approved these paths under human review with the ${GITHUB.HUMAN_REVIEW_LABEL} label:\n${listed}`,
      passed: true,
      staleLabel: false,
    })
  })

  it("treats the label as stale once new commits arrive, as GitHub dismisses a stale review, and fails until a person adds it again", () => {
    expect(checkHumanReview({ action: CI.PULL_REQUEST_ACTION.SYNCHRONIZE, files, labels: [GITHUB.HUMAN_REVIEW_LABEL] })).toStrictEqual({
      message: `New commits reached this pull request after a person approved its paths under human review, so the ${GITHUB.HUMAN_REVIEW_LABEL} label is removed:\n${listed}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: true,
    })
  })
})

const useGh = (): Testing["scriptedExecutable"] => {
  const gh = createScriptedExecutable({ answers: [{ args: REMOVE_LABEL }], name: PROGRAMS.SYSTEM.GH })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)

  return gh
}

const runCheck = ({
  action,
  files,
  labels,
}: {
  readonly action: string
  readonly files: readonly string[]
  readonly labels: readonly string[]
}): void => {
  const root = createContentDirectory({ [CHANGED_FILES]: `${files.join("\n")}\n` })

  withScriptArguments([join(root, CHANGED_FILES)])
  vi.stubEnv("ACTION", action)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  vi.stubEnv("LABELS", JSON.stringify(labels))
  vi.stubEnv("PULL_REQUEST", PULL_REQUEST)
  verifyHumanReview()
}

describe(verifyHumanReview, () => {
  it("prints the paths under human review and fails until the pull request has the label", () => {
    const output = captureProgramOutput()
    const gh = useGh()

    runCheck({ action: CI.PULL_REQUEST_ACTION.SYNCHRONIZE, files: [ORDINARY, MIGRATION], labels: [OTHER_LABEL] })

    expect(output.stdout()).toBe(`This pull request changes paths under human review:\n  - ${MIGRATION}\n${ADD_LABEL}\n`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
    expect(gh.calls()).toStrictEqual([])
  })

  it("passes once a person has added the label, and leaves the label on", () => {
    const output = captureProgramOutput()
    const gh = useGh()

    runCheck({ action: CI.PULL_REQUEST_ACTION.LABELED, files: [MIGRATION], labels: [GITHUB.HUMAN_REVIEW_LABEL] })

    expect(output.stdout()).toContain(`with the ${GITHUB.HUMAN_REVIEW_LABEL} label`)
    expect(output.exitCode()).toBeUndefined()
    expect(gh.calls()).toStrictEqual([])
  })

  it("removes the label from a pull request whose new commits reached it after the approval, and fails", () => {
    const output = captureProgramOutput()
    const gh = useGh()

    runCheck({ action: CI.PULL_REQUEST_ACTION.SYNCHRONIZE, files: [MIGRATION], labels: [GITHUB.HUMAN_REVIEW_LABEL] })

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: PROGRAMS.SYSTEM.GH })
    expect(gh.calls()).toStrictEqual([REMOVE_LABEL])
    expect(output.stdout()).toContain(`so the ${GITHUB.HUMAN_REVIEW_LABEL} label is removed:\n  - ${MIGRATION}\n`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("refuses to run without the file of changed paths, the event's action or a pull request number", () => {
    withScriptArguments([])

    expect(() => {
      verifyHumanReview()
    }).toThrow(zod.ZodError)

    expect(() => {
      runCheck({ action: "", files: [MIGRATION], labels: [] })
    }).toThrow(zod.ZodError)
  })
})
