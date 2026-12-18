import { readFileSync } from "node:fs"
import { matchesGlob } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, runProgram, scriptArguments } from "~/src/platform/executables"

import { GITHUB_HUMAN_REVIEW_LABEL } from "~/src/integrations/github/github.constants"

import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

import { codeUnitOrder } from "~/src/lib/sort-order"

const DIRECTORY_SUFFIX = "/"
const DOCS_PAGE = "https://saasyland.com/docs/conventions/git-workflow#human-review"

const argumentsSchema = zod.tuple([zod.string()])
const labelsSchema = zod.array(zod.string())
const environmentSchema = zod.object({ LABELS: zod.string() })

export interface HumanReviewResult {
  readonly message: string
  readonly passed: boolean
}

export const isHumanReviewPath = (file: string): boolean =>
  HUMAN_REVIEW_PATHS.some((path) => {
    if (path.endsWith(DIRECTORY_SUFFIX)) {
      return file.startsWith(path)
    }

    return matchesGlob(file, path)
  })

const listed = (files: readonly string[]): string => files.map((file) => `  - ${file}`).join("\n")

export const checkHumanReview = ({
  files,
  labels,
}: {
  readonly files: readonly string[]
  readonly labels: readonly string[]
}): HumanReviewResult => {
  const reviewed = [...new Set(files.filter((file) => isHumanReviewPath(file)))].toSorted(codeUnitOrder)

  if (reviewed.length === 0) {
    return { message: "This pull request changes no path under human review.", passed: true }
  }

  if (labels.includes(GITHUB_HUMAN_REVIEW_LABEL)) {
    return {
      message: `A person approved these paths under human review with the ${GITHUB_HUMAN_REVIEW_LABEL} label:\n${listed(reviewed)}`,
      passed: true,
    }
  }

  return {
    message: `This pull request changes paths under human review:\n${listed(reviewed)}\nOnce a person has read the change, they add the ${GITHUB_HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See ${DOCS_PAGE}`,
    passed: false,
  }
}

export const verifyHumanReview = (): void => {
  const [filesPath] = argumentsSchema.parse(scriptArguments())
  const files = readFileSync(filesPath, "utf8")
    .split("\n")
    .filter((file) => file.length > 0)
  const labels = labelsSchema.parse(JSON.parse(environmentSchema.parse(process.env).LABELS))
  const { message, passed } = checkHumanReview({ files, labels })

  console.log(message)

  if (!passed) {
    process.exitCode = FAILURE_EXIT_CODE
  }
}

await runProgram({ main: verifyHumanReview, meta: import.meta })
