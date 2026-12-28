import type { Stack } from "@saasyland/stack"

import type { CLI } from "~/src/modules/_core/constants/cli"

export interface Cli {
  nextStep: {
    readonly answers: readonly Stack["answer"][]
    readonly withoutChoices: readonly string[]
  }
  packageManager: (typeof CLI.PACKAGE_MANAGERS)[number]
  treeEntry: {
    readonly children?: readonly Cli["treeEntry"][]
    readonly name: string
    readonly note?: string
  }
}
