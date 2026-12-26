import { LOCAL_STATE_ARGUMENTS } from "~/src/integrations/cloudflare-workers/workers.constants"

import type { Environment } from "~/src/modules/_core/constants/api"

import {
  EXECUTABLE_VARIABLE,
  type ProcessOptions,
  SUCCESS_EXIT_CODE,
  configuredExecutable,
  runProcess,
} from "~/src/lib/programs/executables"

interface CfCommand extends Pick<ProcessOptions, "stdout"> {
  readonly command: readonly string[]
  readonly environment: Environment
  readonly options: readonly string[]
}

export const runCf = async ({ command, environment, options, ...output }: CfCommand): Promise<string> => {
  const { status, stdout } = await runProcess({
    ...output,
    args: ["exec", "cf", ...command, ...options, ...LOCAL_STATE_ARGUMENTS[environment]],
    command: configuredExecutable(EXECUTABLE_VARIABLE.VP),
    stdin: "inherit",
  })

  if (status === SUCCESS_EXIT_CODE) {
    return stdout
  }

  throw new Error(`cf ${command.join(" ")} failed in ${environment}. If it could not sign in, run cf auth login.`)
}
