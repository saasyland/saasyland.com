import process from "node:process"

import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { isTested, readCommitChecks, testedReport } from "~/src/lib/ci/commit-checks"
import { githubApi } from "~/src/lib/ci/github-api"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

const QUEUE_BRANCH = /^refs\/heads\/gh-readonly-queue\/main\/pr-(?<pullRequest>[1-9]\d*)-[\da-f]{40,64}$/u

export const pullRequestOf = (branch: string): string => ciZodSchemas.queueBranch.parse(QUEUE_BRANCH.exec(branch)?.groups).pullRequest

export const outputMergeGroupTested = async (): Promise<void> => {
  const [group, branch] = ciZodSchemas.outputMergeGroupTestedArguments.parse(scriptArguments())
  const { GITHUB_REPOSITORY } = ciZodSchemas.repositoryEnvironment.parse(process.env)
  const pullRequest = pullRequestOf(branch)
  const [{ object }, { parents, tree }] = await Promise.all([
    githubApi({ args: [`repos/${GITHUB_REPOSITORY}/git/ref/pull/${pullRequest}/head`], schema: ciZodSchemas.reference }),
    githubApi({ args: [`repos/${GITHUB_REPOSITORY}/git/commits/${group}`], schema: ciZodSchemas.groupCommit }),
  ])
  const [base] = parents
  const [head, missing] = await Promise.all([
    githubApi({ args: [`repos/${GITHUB_REPOSITORY}/git/commits/${object.sha}`], schema: ciZodSchemas.outputMergeGroupTestedCommit }),
    githubApi({
      args: [`repos/${GITHUB_REPOSITORY}/compare/${base.sha}...${object.sha}`, "--jq", ".behind_by"],
      schema: ciZodSchemas.behindBy,
    }),
  ])

  if (missing !== 0 || tree.sha !== head.tree.sha) {
    process.stderr.write(`The queue changed the code that pull request #${pullRequest} tested, so every check runs again.\n`)
    process.stdout.write("tested=false\n")

    return
  }

  process.stderr.write(`The queue holds exactly the code of pull request #${pullRequest}, at ${object.sha}.\n`)

  const checks = await readCommitChecks({ commit: object.sha, repository: GITHUB_REPOSITORY })

  process.stderr.write(`${testedReport(checks)}\n`)
  process.stdout.write(`tested=${isTested(checks)}\n`)
}

await runProgramAsync({ main: outputMergeGroupTested, meta: import.meta })
