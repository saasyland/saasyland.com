import * as zod from "zod"

import { PROCESS_OUTPUT, SUCCESS_EXIT_CODE, SYSTEM_EXECUTABLE, runProcess, systemExecutable } from "~/src/platform/executables"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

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

export const githubApi = async (args: readonly string[]): Promise<unknown> => {
  const { status, stdout } = await runProcess({
    args: ["api", ...args],
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GH }),
    stdout: PROCESS_OUTPUT.CAPTURE,
  })

  if (status !== SUCCESS_EXIT_CODE) {
    throw new Error(`gh api failed: ${args.join(" ")}`)
  }

  return JSON.parse(stdout)
}

const contextsOf = (rule: unknown): string[] => {
  const statusChecks = statusChecksRuleSchema.safeParse(rule)

  if (!statusChecks.success) {
    return []
  }

  return statusChecks.data.parameters.required_status_checks.map(({ context }) => context)
}

export const requiredChecksOf = (rules: unknown): string[] => rulesSchema.parse(rules).flatMap((rule) => contextsOf(rule))

const passed = ({ checkRuns, name }: { readonly checkRuns: readonly CheckRun[]; readonly name: string }): boolean =>
  checkRuns.some((run) => run.name === name && run.conclusion === GITHUB_CHECK_CONCLUSION.SUCCESS)

export const untestedChecks = ({ checkRuns, required }: CommitChecks): string[] => required.filter((name) => !passed({ checkRuns, name }))

export const isTested = ({ checkRuns, required }: CommitChecks): boolean =>
  required.length > 0 && untestedChecks({ checkRuns, required }).length === 0

export const testedReport = ({ checkRuns, required }: CommitChecks): string => {
  if (required.length === 0) {
    return `The rules of ${GITHUB_MAIN_BRANCH} require no status check, so no commit counts as tested.`
  }

  const untested = untestedChecks({ checkRuns, required })

  if (untested.length > 0) {
    return `The commit has not passed ${untested.join(", ")}, which ${GITHUB_MAIN_BRANCH} requires.`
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
  const rules = await githubApi([`repos/${repository}/rules/branches/${GITHUB_MAIN_BRANCH}`])
  const { check_runs: checkRuns } = checkRunsSchema.parse(
    await githubApi([`repos/${repository}/commits/${commit}/check-runs?per_page=100`]),
  )

  return { checkRuns, required: requiredChecksOf(rules) }
}
