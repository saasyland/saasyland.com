import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Environment } from "~/src/modules/_core/types/environment"
import type { Programs } from "~/src/modules/_core/types/programs"

import { configuredExecutable, runProcess } from "~/src/lib/programs/executables"

export const runCf = async ({
  command,
  environment,
  options,
  ...output
}: Pick<Programs["processOptions"], "stdout"> & {
  readonly command: readonly string[]
  readonly environment: Environment["name"]
  readonly options: readonly string[]
}): Promise<string> => {
  const { status, stdout } = await runProcess({
    ...output,
    args: ["exec", "cf", ...command, ...options, ...WORKERS.LOCAL_STATE_ARGUMENTS[environment]],
    command: configuredExecutable(PROGRAMS.VARIABLE.VP),
    stdin: "inherit",
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return stdout
  }

  throw new Error(`cf ${command.join(" ")} failed in ${environment}. If it could not sign in, run cf auth login.`)
}
