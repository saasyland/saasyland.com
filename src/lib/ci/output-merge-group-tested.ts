import process from "node:process"
import * as zod from "zod"

import { commitHashSchema, isTested, readCommitChecks, testedReport } from "~/src/lib/ci/commit-checks"
import { githubApi } from "~/src/lib/ci/github-api"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

const QUEUE_BRANCH = /^refs\/heads\/gh-readonly-queue\/main\/pr-(?<pullRequest>[1-9]\d*)-[\da-f]{40,64}$/u

const argumentsSchema = zod.tuple([commitHashSchema, zod.string()])
const environmentSchema = zod.object({ GITHUB_REPOSITORY: zod.string().min(1) })
const queueBranchSchema = zod.object({ pullRequest: zod.string() })
const referenceSchema = zod.object({ object: zod.object({ sha: commitHashSchema }) })
const groupCommitSchema = zod.object({
  parents: zod.tuple([zod.object({ sha: commitHashSchema })]),
  tree: zod.object({ sha: commitHashSchema }),
})
const commitSchema = groupCommitSchema.pick({ tree: true })

export const pullRequestOf = (branch: string): string => queueBranchSchema.parse(QUEUE_BRANCH.exec(branch)?.groups).pullRequest

export const outputMergeGroupTested = async (): Promise<void> => {
  const [group, branch] = argumentsSchema.parse(scriptArguments())
  const { GITHUB_REPOSITORY } = environmentSchema.parse(process.env)
  const pullRequest = pullRequestOf(branch)
  const { object } = referenceSchema.parse(await githubApi([`repos/${GITHUB_REPOSITORY}/git/ref/pull/${pullRequest}/head`]))
  const { parents, tree } = groupCommitSchema.parse(await githubApi([`repos/${GITHUB_REPOSITORY}/git/commits/${group}`]))
  const [base] = parents
  const head = commitSchema.parse(await githubApi([`repos/${GITHUB_REPOSITORY}/git/commits/${object.sha}`]))
  const missing = await githubApi([`repos/${GITHUB_REPOSITORY}/compare/${base.sha}...${object.sha}`, "--jq", ".behind_by"])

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
