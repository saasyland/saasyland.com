declare module "virtual:repository-facts" {
  const facts: import("~/scripts/repository-facts").RepositoryFacts
  export default facts
}

declare module "virtual:repository-tables" {
  export const checkSteps: readonly string[]
  export const commitEmojis: Readonly<Record<string, string>>
  export const cliApiTables: import("~/scripts/repository-facts").CliApiTables
  export const seededAccounts: import("~/scripts/repository-facts").SeededAccounts
  export const sonarTypeAwareRules: import("~/scripts/repository-facts").SonarTypeAwareRules
  export const coverageScope: import("~/scripts/repository-facts").CoverageScope
  export const moduleTables: import("~/scripts/repository-facts").ModuleTables
  export const testViewports: import("~/scripts/repository-facts").TestViewports
  export const toolingTables: import("~/scripts/repository-facts").ToolingTables
  export const workerTables: import("~/scripts/repository-facts").WorkerTables
}

declare module "virtual:repository-tables/glossary" {
  export type GlossaryTables = import("~/scripts/repository-facts").GlossaryTables
  export const glossaryTables: GlossaryTables
  export const polishContextTerms: readonly string[]
}

declare module "virtual:repository-tables/flows" {
  export type FlowTables = import("~/scripts/repository-facts").FlowTables
  export const flowTables: FlowTables
}
