import type * as zod from "zod"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { runProcess, systemExecutable } from "~/src/lib/programs/executables"

interface Answered<TAnswer> {
  readonly schema: zod.ZodType<TAnswer>
}

export const githubApi = async <TAnswer>({ args, schema }: Answered<TAnswer> & { readonly args: readonly string[] }): Promise<TAnswer> => {
  const { status, stdout } = await runProcess({
    args: ["api", ...args],
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GH }),
    stdout: PROGRAMS.OUTPUT.CAPTURE,
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return schema.parse(JSON.parse(stdout))
  }

  throw new Error(`gh api failed: ${args.join(" ")}`)
}

export const queryRepository = <TAnswer>({
  number,
  query,
  repository,
  schema,
}: Answered<TAnswer> & {
  readonly number: string
  readonly query: string
  readonly repository: string
}): Promise<TAnswer> => {
  const [owner, name] = repository.split("/")

  return githubApi({
    args: ["graphql", "-f", `query=${query}`, "-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `number=${number}`],
    schema,
  })
}
