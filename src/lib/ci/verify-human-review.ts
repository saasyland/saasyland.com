import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { matchesGlob } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { GITHUB_HUMAN_REVIEW_LABEL } from "~/src/integrations/github/github.constants"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const DIRECTORY_SUFFIX = "/"
const DOCS_PAGE = "https://saasyland.com/docs/conventions/git-workflow#human-review"

const argumentsSchema = zod.tuple([zod.string()])
const labelsSchema = zod.array(zod.string())
const environmentSchema = zod.object({
  ACTION: zod.string().min(1),
  GITHUB_REPOSITORY: zod.string().min(1),
  LABELS: zod.string(),
  PULL_REQUEST: zod.string().regex(/^[1-9]\d*$/u),
})

export const PULL_REQUEST_ACTION = { LABELED: "labeled", SYNCHRONIZE: "synchronize" } as const

export interface HumanReviewResult {
  readonly message: string
  readonly passed: boolean
  readonly staleLabel: boolean
}

export const isHumanReviewPath = (file: string): boolean =>
  HUMAN_REVIEW_PATHS.some((path) => {
    if (path.endsWith(DIRECTORY_SUFFIX)) {
      return file.startsWith(path)
    }

    return matchesGlob(file, path)
  })

const listed = (files: readonly string[]): string => files.map((file) => `  - ${file}`).join("\n")

const ADD_LABEL = `Once a person has read the change, they add the ${GITHUB_HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See ${DOCS_PAGE}`

export const checkHumanReview = ({
  action,
  files,
  labels,
}: {
  readonly action: string
  readonly files: readonly string[]
  readonly labels: readonly string[]
}): HumanReviewResult => {
  const reviewed = [...new Set(files.filter((file) => isHumanReviewPath(file)))].toSorted(codeUnitOrder)

  if (reviewed.length === 0) {
    return { message: "This pull request changes no path under human review.", passed: true, staleLabel: false }
  }

  if (!labels.includes(GITHUB_HUMAN_REVIEW_LABEL)) {
    return {
      message: `This pull request changes paths under human review:\n${listed(reviewed)}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: false,
    }
  }

  if (action === PULL_REQUEST_ACTION.SYNCHRONIZE) {
    return {
      message: `New commits reached this pull request after a person approved its paths under human review, so the ${GITHUB_HUMAN_REVIEW_LABEL} label is removed:\n${listed(reviewed)}\n${ADD_LABEL}`,
      passed: false,
      staleLabel: true,
    }
  }

  return {
    message: `A person approved these paths under human review with the ${GITHUB_HUMAN_REVIEW_LABEL} label:\n${listed(reviewed)}`,
    passed: true,
    staleLabel: false,
  }
}

const removeLabel = ({ pullRequest, repository }: { readonly pullRequest: string; readonly repository: string }): void => {
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GH }), [
    "api",
    "--method",
    HTTP_METHOD.DELETE,
    `repos/${repository}/issues/${pullRequest}/labels/${encodeURIComponent(GITHUB_HUMAN_REVIEW_LABEL)}`,
    "--silent",
  ])
}

export const verifyHumanReview = (): void => {
  const [filesPath] = argumentsSchema.parse(scriptArguments())
  const files = readFileSync(filesPath, "utf8")
    .split("\n")
    .filter((file) => file !== "")
  const { ACTION, GITHUB_REPOSITORY, LABELS, PULL_REQUEST } = environmentSchema.parse(process.env)
  const { message, passed, staleLabel } = checkHumanReview({ action: ACTION, files, labels: labelsSchema.parse(JSON.parse(LABELS)) })

  if (staleLabel) {
    removeLabel({ pullRequest: PULL_REQUEST, repository: GITHUB_REPOSITORY })
  }

  console.log(message)

  if (passed) {
    return
  }

  process.exitCode = FAILURE_EXIT_CODE
}

runProgram({ main: verifyHumanReview, meta: import.meta })
