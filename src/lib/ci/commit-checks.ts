import * as zod from "zod"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

import { githubApi } from "~/src/lib/ci/github-api"

export const RULE_TYPE = { REQUIRED_STATUS_CHECKS: "required_status_checks" } as const

const requiredCheckSchema = zod.object({ context: zod.string() })
const checkRunSchema = zod.object({ conclusion: zod.string().nullable(), name: zod.string() })

export const commitHashSchema = zod.string().regex(/^[\da-f]{40,64}$/u)
const rulesSchema = zod.array(zod.looseObject({ type: zod.string() }))
const statusChecksRuleSchema = zod.object({
  parameters: zod.object({ required_status_checks: zod.array(requiredCheckSchema) }),
  type: zod.literal(RULE_TYPE.REQUIRED_STATUS_CHECKS),
})
const checkRunsSchema = zod.object({ check_runs: zod.array(checkRunSchema) })

export type CheckRun = zod.infer<typeof checkRunSchema>

interface CommitChecks {
  readonly checkRuns: readonly CheckRun[]
  readonly required: readonly string[]
}

const contextsOf = (rule: unknown): string[] => {
  const statusChecks = statusChecksRuleSchema.safeParse(rule)

  if (statusChecks.success) {
    return statusChecks.data.parameters.required_status_checks.map(({ context }) => context)
  }

  return []
}

export const requiredChecksOf = (rules: unknown): string[] => rulesSchema.parse(rules).flatMap((rule) => contextsOf(rule))

export const untestedChecks = ({ checkRuns, required }: CommitChecks): string[] => {
  const passed = new Set(checkRuns.filter((run) => run.conclusion === GITHUB_CHECK_CONCLUSION.SUCCESS).map(({ name }) => name))

  return required.filter((name) => !passed.has(name))
}

export const isTested = ({ checkRuns, required }: CommitChecks): boolean =>
  required.length > 0 && untestedChecks({ checkRuns, required }).length === 0

export const testedReport = ({ checkRuns, required }: CommitChecks): string => {
  if (required.length === 0) {
    return `The rules of ${GITHUB_MAIN_BRANCH} require no status check, so no commit counts as tested.`
  }

  const untested = untestedChecks({ checkRuns, required }).join(", ")

  if (untested !== "") {
    return `The commit has not passed ${untested}, which ${GITHUB_MAIN_BRANCH} requires.`
  }

  return `The commit passed every check that ${GITHUB_MAIN_BRANCH} requires: ${required.join(", ")}.`
}

export const readCommitChecks = async ({
  commit,
  repository,
}: {
  readonly commit: string
  readonly repository: string
}): Promise<CommitChecks> => {
  const [rules, runs] = await Promise.all([
    githubApi([`repos/${repository}/rules/branches/${GITHUB_MAIN_BRANCH}`]),
    githubApi([`repos/${repository}/commits/${commit}/check-runs?per_page=100`]),
  ])

  return { checkRuns: checkRunsSchema.parse(runs).check_runs, required: requiredChecksOf(rules) }
}
