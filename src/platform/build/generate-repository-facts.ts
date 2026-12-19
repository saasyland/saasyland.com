import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { COMMIT_EMOJIS } from "~/src/platform/commit-message"
import { runProgram } from "~/src/platform/executables"
import { parseBrowserTests, readBrowserTestList } from "~/src/platform/flow-inventory"
import {
  collectCliApiTables,
  collectCoverageScope,
  collectFlowTables,
  collectGlossaryTables,
  collectModuleTables,
  collectRepositoryFacts,
  collectSeededAccounts,
  collectSkillFiles,
  collectSonarTypeAwareRules,
  collectTestViewports,
  collectToolingTables,
  collectWorkerTables,
  readCheckSteps,
} from "~/src/platform/repository-facts-collector"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { toScriptJson } from "~/src/lib/script-json"

import viteConfig from "~/vite.config"

export const REPOSITORY_FACTS_DIRECTORY = ".source/repository-facts"

const PARSED_MODULES: ReadonlySet<string> = new Set(["flows", "glossary", "skills"])

export const literalType = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `readonly [${value.map((item) => literalType(item)).join(", ")}]`
  }

  if (typeof value === "object" && value !== null) {
    return `{ ${Object.entries(value)
      .map(([key, item]) => `readonly ${JSON.stringify(key)}: ${literalType(item)}`)
      .join("; ")} }`
  }

  return JSON.stringify(value)
}

const valueSource = ({ json, parsed }: { readonly json: string; readonly parsed: boolean }): string => {
  if (parsed) {
    return `JSON.parse(${toScriptJson(json)})`
  }

  return json
}

export const repositoryFactsSources = (
  modules: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): [file: string, source: string][] =>
  Object.entries(modules).map(([name, exports]) => [
    join(REPOSITORY_FACTS_DIRECTORY, `${name}.ts`),
    Object.entries(exports)
      .map(([exportName, value]) => {
        const json = JSON.stringify(value)
        const typeName = `${exportName.charAt(0).toUpperCase()}${exportName.slice(1)}`

        return `export type ${typeName} = ${literalType(JSON.parse(json))}\nexport const ${exportName}: ${typeName} = ${valueSource({ json, parsed: PARSED_MODULES.has(name) })}\n`
      })
      .join(""),
  ])

const collectRepositoryModules = async (config: unknown) => {
  const factsOf = collectRepositoryFacts(config)
  const [browserTests, glossary] = await Promise.all([readBrowserTestList(), collectGlossaryTables()])

  return {
    facts: { facts: factsOf(parseBrowserTests(browserTests)) },
    flows: { flowTables: collectFlowTables() },
    glossary,
    skills: { skillFiles: collectSkillFiles(process.cwd()) },
    tables: {
      checkSteps: readCheckSteps(),
      cliApiTables: collectCliApiTables(),
      commitEmojis: COMMIT_EMOJIS,
      coverageScope: collectCoverageScope(config),
      moduleTables: collectModuleTables(),
      seededAccounts: collectSeededAccounts(),
      sonarTypeAwareRules: collectSonarTypeAwareRules(),
      testViewports: collectTestViewports(),
      toolingTables: collectToolingTables(),
      workerTables: collectWorkerTables(),
    },
  }
}

export const generateRepositoryFacts = async (destination = process.cwd()): Promise<void> => {
  const modules = await collectRepositoryModules(viteConfig({ command: "build", mode: ENVIRONMENT.DEVELOPMENT }))

  mkdirSync(join(destination, REPOSITORY_FACTS_DIRECTORY), { recursive: true })
  for (const [file, source] of repositoryFactsSources(modules)) {
    writeFileSync(join(destination, file), source)
  }
}

await runProgram({ main: generateRepositoryFacts, meta: import.meta })
