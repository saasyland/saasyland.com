import * as zod from "zod"

import { PROCESS_OUTPUT, SUCCESS_EXIT_CODE, SYSTEM_EXECUTABLE, runProcess, systemExecutable } from "~/src/lib/programs/executables"

export const repositoryNameSchema = zod.string().regex(/^[\w.-]+\/[\w.-]+$/u)

export const issueNumberSchema = zod.string().regex(/^[1-9]\d*$/u)

export const githubApi = async (args: readonly string[]): Promise<unknown> => {
  const { status, stdout } = await runProcess({
    args: ["api", ...args],
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GH }),
    stdout: PROCESS_OUTPUT.CAPTURE,
  })

  if (status === SUCCESS_EXIT_CODE) {
    return JSON.parse(stdout)
  }

  throw new Error(`gh api failed: ${args.join(" ")}`)
}

export const queryRepository = ({
  number,
  query,
  repository,
}: {
  readonly number: string
  readonly query: string
  readonly repository: string
}): Promise<unknown> => {
  const [owner, name] = repository.split("/")

  return githubApi(["graphql", "-f", `query=${query}`, "-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `number=${number}`])
}
