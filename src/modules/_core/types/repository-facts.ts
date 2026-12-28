import type { TranslationValues } from "use-intl"

import type {
  collectFlowTables,
  collectGlossaryTables,
  collectRepositoryFacts,
  collectSeededAccounts,
} from "~/src/lib/build/repository-facts-collector"

export interface RepositoryFacts {
  cell:
    | RepositoryFacts["cellLabel"]
    | {
        readonly text: string
      }
    | RepositoryFacts["fact"]
  cellLabel: {
    readonly label: string
    readonly namespace: string
    readonly values?: TranslationValues
  }
  fact: number | string | readonly string[]
  facts: ReturnType<ReturnType<typeof collectRepositoryFacts>>
  flowTables: ReturnType<typeof collectFlowTables>
  glossaryTables: ReturnType<typeof collectGlossaryTables>["glossaryTables"]
  row: readonly [RepositoryFacts["cell"], ...RepositoryFacts["cell"][]]
  seededAccounts: ReturnType<typeof collectSeededAccounts>
}
