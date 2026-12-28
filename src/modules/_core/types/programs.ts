import type { PROGRAMS } from "~/src/modules/_core/constants/programs"

export interface Programs {
  commandOptions: {
    readonly capture?: boolean
    readonly cwd?: string
    readonly env?: NodeJS.ProcessEnv
  }
  commandResult: {
    readonly status: number
    readonly stdout: string
  }
  processOptions: Pick<Programs["commandOptions"], "cwd" | "env"> & {
    readonly stdin?: "ignore" | "inherit"
    readonly stdout?: (typeof PROGRAMS.OUTPUT)[keyof typeof PROGRAMS.OUTPUT] | { readonly file: string }
  }
}
