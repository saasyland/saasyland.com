import type * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { githubApi } from "~/src/lib/ci/github-api"

interface CommitChecks {
  readonly checkRuns: readonly zod.infer<typeof ciZodSchemas.checkRun>[]
  readonly required: readonly string[]
}

const contextsOf = (rule: zod.infer<typeof ciZodSchemas.rules>[number]): string[] => {
  const statusChecks = ciZodSchemas.statusChecksRule.safeParse(rule)

  if (statusChecks.success) {
    return statusChecks.data.parameters.required_status_checks.map(({ context }) => context)
  }

  return []
}

export const requiredChecksOf = (rules: zod.infer<typeof ciZodSchemas.rules>): string[] => rules.flatMap((rule) => contextsOf(rule))

export const untestedChecks = ({ checkRuns, required }: CommitChecks): string[] => {
  const passed = new Set(checkRuns.filter((run) => run.conclusion === GITHUB.CHECK.CONCLUSION.SUCCESS).map(({ name }) => name))

  return required.filter((name) => !passed.has(name))
}

export const isTested = ({ checkRuns, required }: CommitChecks): boolean =>
  required.length > 0 && untestedChecks({ checkRuns, required }).length === 0

export const testedReport = ({ checkRuns, required }: CommitChecks): string => {
  if (required.length === 0) {
    return `The rules of ${GITHUB.MAIN_BRANCH} require no status check, so no commit counts as tested.`
  }

  const untested = untestedChecks({ checkRuns, required })
  const [check] = untested

  if (check) {
    return `The commit has not passed ${untested.join(", ")}, which ${GITHUB.MAIN_BRANCH} requires.`
  }

  return `The commit passed every check that ${GITHUB.MAIN_BRANCH} requires: ${required.join(", ")}.`
}

export const readCommitChecks = async ({
  commit,
  repository,
}: {
  readonly commit: string
  readonly repository: string
}): Promise<CommitChecks> => {
  const [rules, { check_runs: checkRuns }] = await Promise.all([
    githubApi({ args: [`repos/${repository}/rules/branches/${GITHUB.MAIN_BRANCH}`], schema: ciZodSchemas.rules }),
    githubApi({ args: [`repos/${repository}/commits/${commit}/check-runs?per_page=100`], schema: ciZodSchemas.checkRuns }),
  ])

  return { checkRuns, required: requiredChecksOf(rules) }
}
