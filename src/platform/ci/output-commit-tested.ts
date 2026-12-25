import process from "node:process"
import * as zod from "zod"

import { commitHashSchema, isTested, readCommitChecks, testedReport } from "~/src/platform/commit-checks"
import { runProgramAsync, scriptArguments } from "~/src/platform/executables"

const argumentsSchema = zod.tuple([commitHashSchema])
const environmentSchema = zod.object({ GITHUB_REPOSITORY: zod.string().min(1) })

export const outputCommitTested = async (): Promise<void> => {
  const [commit] = argumentsSchema.parse(scriptArguments())
  const { GITHUB_REPOSITORY } = environmentSchema.parse(process.env)
  const checks = await readCommitChecks({ commit, repository: GITHUB_REPOSITORY })

  process.stderr.write(`${testedReport(checks)}\n`)
  process.stdout.write(`tested=${String(isTested(checks))}\n`)
}

await runProgramAsync({ main: outputCommitTested, meta: import.meta })
