import type { OPTIONAL_FEATURE } from "~/src/modules/_core/constants/optional-feature"

export interface OptionalFeature {
  name: (typeof OPTIONAL_FEATURE.NAME)[keyof typeof OPTIONAL_FEATURE.NAME]
  prunedProject: {
    readonly deleted: ReadonlySet<string>
    readonly problems: readonly OptionalFeature["pruneProblem"][]
    readonly sources: ReadonlyMap<string, string>
  }
  pruneProblem: {
    readonly column: number
    readonly file: string
    readonly line: number
    readonly reason: string
  }
  scenario: (typeof OPTIONAL_FEATURE.SCENARIO)[keyof typeof OPTIONAL_FEATURE.SCENARIO]
  scriptReferences: {
    readonly files: readonly string[]
    readonly runs: readonly string[]
  }
}
