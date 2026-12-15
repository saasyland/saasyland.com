import { readFileSync } from "node:fs"
import { matchesGlob } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { HUMAN_REVIEW_LABEL, HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

import { FAILURE_EXIT_CODE, scriptArguments } from "~/scripts/run-command"

const DIRECTORY_SUFFIX = "/"
const DOCS_PAGE = "https://saasyland.com/docs/conventions/git-workflow#human-review"

const labelsSchema = zod.array(zod.string())
const argumentsSchema = zod.tuple([zod.string()])

export interface HumanReviewResult {
  readonly message: string
  readonly passed: boolean
}

export const isHumanReviewPath = (file: string): boolean =>
  HUMAN_REVIEW_PATHS.some((path) => (path.endsWith(DIRECTORY_SUFFIX) ? file.startsWith(path) : matchesGlob(file, path)))

const listed = (files: readonly string[]): string => files.map((file) => `  - ${file}`).join("\n")

export const checkHumanReview = ({ files, labels }: { files: readonly string[]; labels: readonly string[] }): HumanReviewResult => {
  const reviewed = [...new Set(files.filter((file) => isHumanReviewPath(file)))].toSorted((left, right) => left.localeCompare(right))

  if (reviewed.length === 0) {
    return { message: "This pull request changes no path under human review.", passed: true }
  }

  if (labels.includes(HUMAN_REVIEW_LABEL)) {
    return {
      message: `A person approved these paths under human review with the ${HUMAN_REVIEW_LABEL} label:\n${listed(reviewed)}`,
      passed: true,
    }
  }

  return {
    message: `This pull request changes paths under human review:\n${listed(reviewed)}\nOnce a person has read the change, they add the ${HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See ${DOCS_PAGE}`,
    passed: false,
  }
}

if (import.meta.main) {
  const [filesPath] = argumentsSchema.parse(scriptArguments())
  const files = readFileSync(filesPath, "utf8")
    .split("\n")
    .filter((file) => file.length > 0)
  const labels = labelsSchema.parse(JSON.parse(process.env["LABELS"] ?? "[]"))
  const { message, passed } = checkHumanReview({ files, labels })

  console.log(message)

  if (!passed) {
    process.exitCode = FAILURE_EXIT_CODE
  }
}
