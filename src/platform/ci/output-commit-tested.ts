import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/platform/executables"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

export const RULE_TYPE = { REQUIRED_STATUS_CHECKS: "required_status_checks" } as const

const requiredCheckSchema = zod.object({ context: zod.string() })
const checkRunSchema = zod.object({ conclusion: zod.string().nullable(), name: zod.string() })

const argumentsSchema = zod.tuple([zod.string().regex(/^[\da-f]{40,64}$/u)])
const environmentSchema = zod.object({ GITHUB_REPOSITORY: zod.string().min(1) })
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

const gh = (path: string): unknown =>
  JSON.parse(execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GH }), ["api", path], { encoding: "utf8" }))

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

export const outputCommitTested = (): void => {
  const [commit] = argumentsSchema.parse(scriptArguments())
  const { GITHUB_REPOSITORY } = environmentSchema.parse(process.env)
  const required = requiredChecksOf(gh(`repos/${GITHUB_REPOSITORY}/rules/branches/${GITHUB_MAIN_BRANCH}`))
  const { check_runs: checkRuns } = checkRunsSchema.parse(gh(`repos/${GITHUB_REPOSITORY}/commits/${commit}/check-runs?per_page=100`))

  process.stderr.write(`${testedReport({ checkRuns, required })}\n`)
  process.stdout.write(`tested=${String(isTested({ checkRuns, required }))}\n`)
}

await runProgram({ main: outputCommitTested, meta: import.meta })
