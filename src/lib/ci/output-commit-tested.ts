import process from "node:process"

import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { isTested, readCommitChecks, testedReport } from "~/src/lib/ci/commit-checks"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

export const outputCommitTested = async (): Promise<void> => {
  const [commit] = ciZodSchemas.outputCommitTestedArguments.parse(scriptArguments())
  const { GITHUB_REPOSITORY } = ciZodSchemas.repositoryEnvironment.parse(process.env)
  const checks = await readCommitChecks({ commit, repository: GITHUB_REPOSITORY })

  process.stderr.write(`${testedReport(checks)}\n`)
  process.stdout.write(`tested=${isTested(checks)}\n`)
}

await runProgramAsync({ main: outputCommitTested, meta: import.meta })
