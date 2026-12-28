import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { matchesGlob } from "node:path"
import process from "node:process"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { CI } from "~/src/modules/_core/constants/ci"
import { HTTP } from "~/src/modules/_core/constants/http"
import { HUMAN_REVIEW } from "~/src/modules/_core/constants/human-review"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const DIRECTORY_SUFFIX = "/"
const DOCS_PAGE = "https://saasyland.com/docs/conventions/git-workflow#human-review"

export const isHumanReviewPath = (file: string): boolean =>
  HUMAN_REVIEW.PATHS.some((path) => {
    if (path.endsWith(DIRECTORY_SUFFIX)) {
      return file.startsWith(path)
    }

    return matchesGlob(file, path)
  })

const listed = (files: readonly string[]): string => files.map((file) => `  - ${file}`).join("\n")

const ADD_LABEL = `Once a person has read the change, they add the ${GITHUB.HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See ${DOCS_PAGE}`

export const checkHumanReview = ({
  action,
  files,
  labels,
}: {
  readonly action: string
  readonly files: readonly string[]
  readonly labels: readonly string[]
}) => {
  const reviewed = [...new Set(files.filter((file) => isHumanReviewPath(file)))].toSorted(codeUnitOrder)

  if (reviewed.length === 0) {
    return { message: "This pull request changes no path under human review.", passed: true, staleLabel: false }
  }

  if (!labels.includes(GITHUB.HUMAN_REVIEW_LABEL)) {
    return {
      message: `This pull request changes paths under human review:\n${listed(reviewed)}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: false,
    }
  }

  if (action === CI.PULL_REQUEST_ACTION.SYNCHRONIZE) {
    return {
      message: `New commits reached this pull request after a person approved its paths under human review, so the ${GITHUB.HUMAN_REVIEW_LABEL} label is removed:\n${listed(reviewed)}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: true,
    }
  }

  return {
    message: `A person approved these paths under human review with the ${GITHUB.HUMAN_REVIEW_LABEL} label:\n${listed(reviewed)}`,
    passed: true,
    staleLabel: false,
  }
}

const removeLabel = ({ pullRequest, repository }: { readonly pullRequest: string; readonly repository: string }): void => {
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GH }), [
    "api",
    "--method",
    HTTP.METHOD.DELETE,
    `repos/${repository}/issues/${pullRequest}/labels/${encodeURIComponent(GITHUB.HUMAN_REVIEW_LABEL)}`,
    "--silent",
  ])
}

export const verifyHumanReview = (): void => {
  const [filesPath] = ciZodSchemas.verifyHumanReviewArguments.parse(scriptArguments())
  const files = readFileSync(filesPath, "utf8").split("\n").filter(Boolean)
  const { ACTION, GITHUB_REPOSITORY, LABELS, PULL_REQUEST } = ciZodSchemas.verifyHumanReviewEnvironment.parse(process.env)
  const { message, passed, staleLabel } = checkHumanReview({
    action: ACTION,
    files,
    labels: ciZodSchemas.verifyHumanReviewLabels.parse(JSON.parse(LABELS)),
  })

  if (staleLabel) {
    removeLabel({ pullRequest: PULL_REQUEST, repository: GITHUB_REPOSITORY })
  }

  console.log(message)

  if (passed) {
    return
  }

  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

runProgram({ main: verifyHumanReview, meta: import.meta })
