import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import type { UserConfig } from "vite-plus"
import type * as zod from "zod"

import { BUILD } from "~/src/modules/_core/constants/build"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"
import { buildZodSchemas } from "~/src/modules/_core/zod/build"

import {
  collectCliApiTables,
  collectCoverageScope,
  collectFlowTables,
  collectGlossaryTables,
  collectModuleTables,
  collectRepositoryFacts,
  collectSeededAccounts,
  collectSkillFiles,
  collectSonarStandIns,
  collectTestViewports,
  collectToolingTables,
  collectWorkerTables,
  readCheckSteps,
} from "~/src/lib/build/repository-facts-collector"
import { listBrowserTests } from "~/src/lib/checks/flow-inventory"
import { toScriptJson } from "~/src/lib/encoding/script-json"
import { runProgramAsync } from "~/src/lib/programs/executables"

import viteConfig from "~/vite.config"

const PARSED_MODULES: ReadonlySet<string> = new Set(["flows", "glossary", "skills"])

export const literalType = (value: zod.infer<typeof buildZodSchemas.exportedValue>): string => {
  if (Array.isArray(value)) {
    return `readonly [${value.map((item) => literalType(item)).join(", ")}]`
  }

  if (typeof value === "object" && value) {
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
  modules: Readonly<Record<string, Readonly<Record<string, object>>>>,
): [file: string, source: string][] =>
  Object.entries(modules).map(([name, exports]) => [
    join(BUILD.REPOSITORY_FACTS_DIRECTORY, `${name}.ts`),
    Object.entries(exports)
      .map(([exportName, value]) => {
        const json = JSON.stringify(value)
        const typeName = `${exportName.charAt(0).toUpperCase()}${exportName.slice(1)}`

        return `export type ${typeName} = ${literalType(buildZodSchemas.exportedValue.parse(JSON.parse(json)))}\nexport const ${exportName}: ${typeName} = ${valueSource({ json, parsed: PARSED_MODULES.has(name) })}\n`
      })
      .join(""),
  ])

const collectRepositoryModules = async (config: UserConfig) => {
  const factsOf = collectRepositoryFacts(config)

  return {
    facts: { facts: factsOf(await listBrowserTests()) },
    flows: { flowTables: collectFlowTables() },
    glossary: collectGlossaryTables(),
    skills: { skillFiles: collectSkillFiles(process.cwd()) },
    tables: {
      checkSteps: readCheckSteps(),
      cliApiTables: collectCliApiTables(),
      commitEmojis: GIT_HOOKS.COMMIT_EMOJIS,
      coverageScope: collectCoverageScope(config),
      moduleTables: collectModuleTables(),
      seededAccounts: collectSeededAccounts(),
      sonarStandIns: collectSonarStandIns(),
      testViewports: collectTestViewports(),
      toolingTables: collectToolingTables(),
      workerTables: collectWorkerTables(),
    },
  }
}

export const generateRepositoryFacts = async (destination = process.cwd()): Promise<void> => {
  const modules = await collectRepositoryModules(viteConfig({ command: "build", mode: ENVIRONMENT.NAME.DEVELOPMENT }))

  mkdirSync(join(destination, BUILD.REPOSITORY_FACTS_DIRECTORY), { recursive: true })
  for (const [file, source] of repositoryFactsSources(modules)) {
    writeFileSync(join(destination, file), source)
  }
}

await runProgramAsync({ main: generateRepositoryFacts, meta: import.meta })
