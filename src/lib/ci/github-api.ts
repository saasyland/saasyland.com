import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { runProcess, systemExecutable } from "~/src/lib/programs/executables"

export const githubApi = async (args: readonly string[]): Promise<unknown> => {
  const { status, stdout } = await runProcess({
    args: ["api", ...args],
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GH }),
    stdout: PROGRAMS.OUTPUT.CAPTURE,
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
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
