import { resolve } from "node:path"
import type { CodeSplittingNameFunction } from "vite/rolldown"

import { closureOf } from "../programs/import-closure.ts"

const SOURCE_DIRECTORY = `${resolve(import.meta.dirname, "../..")}/`

export const entryChunkOf: CodeSplittingNameFunction = (module, graph) => {
  const imported = closureOf({ entries: [module], importsOf: (id) => graph.getModuleInfo(id)?.importedIds ?? [] })
  const importers = closureOf({ entries: [module], importsOf: (id) => graph.getModuleInfo(id)?.importers ?? [] })
  const importsPackage = [...imported].some((id) => !id.startsWith(SOURCE_DIRECTORY))
  const entry = [...importers].find((id) => !importsPackage && graph.getModuleInfo(id)?.isEntry === true)

  return entry && "shared"
}
