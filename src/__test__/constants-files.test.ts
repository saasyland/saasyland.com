import { globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import type { ESTree } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

import { analyzeModule, childNodes } from "~/src/lib/features/module-bindings"
import { closureOf } from "~/src/lib/programs/import-closure"
import { resolveImport } from "~/src/lib/testing/lib/import-closure"

const CATALOGUE_NAMES: ReadonlyMap<string, string> = new Map([
  ["COUNTRY", "COUNTRIES"],
  ["CURRENCY", "CURRENCIES"],
  ["LOCALE", "LOCALES"],
  ["TIMEZONE", "TIMEZONES"],
])

const LOCAL_IMPORT = /^(?:\.|~\/)/u

const FILES = globSync(["src/integrations/*/*.constants.ts", "src/modules/*/*.constants.ts", "src/modules/_core/constants/*.ts"])

const moduleOf = (file: string): SyntaxTree["module"] => analyzeModule({ file, source: readFileSync(file, "utf8") })

const objectNameOf = (file: string): string => {
  const name = basename(file, ".ts").replace(".constants", "").replaceAll("-", "_").toUpperCase()

  return CATALOGUE_NAMES.get(name) ?? name
}

const isExported = ({ kind, statement }: SyntaxTree["binding"]): boolean =>
  kind === SYNTAX_TREE.BINDING_KIND.LOCAL && statement.type === "ExportNamedDeclaration"

const isGroup = ({ kind, statement }: SyntaxTree["binding"]): boolean =>
  kind === SYNTAX_TREE.BINDING_KIND.LOCAL && statement.type === "VariableDeclaration"

const looseStatementsOf = (file: string): string[] => {
  const { program } = moduleOf(file)
  const beforeObject = program.body.slice(0, -1)

  return beforeObject.map(({ type }) => type).filter((type) => type !== "ImportDeclaration" && type !== "VariableDeclaration")
}

const groupsForNoEntryOf = (file: string): string[] => {
  const { bindings, parents } = moduleOf(file)
  const isOnlyPlaced = ({ references }: SyntaxTree["binding"]): boolean =>
    references.length < 2 && references.every((reference) => parents.get(reference)?.type === "Property")

  return bindings.filter((binding) => isGroup(binding) && isOnlyPlaced(binding)).map(({ name }) => name)
}

const nodesOf = (node: ESTree.Node): ESTree.Node[] => [node, ...childNodes(node).flatMap(([, child]) => nodesOf(child))]

const innerAssertionsOf = (file: string): string[] => {
  const { parents, program } = moduleOf(file)
  const isInner = (node: ESTree.Node): boolean => parents.get(node)?.type !== "VariableDeclarator"

  return nodesOf(program)
    .filter((node) => node.type === "TSSatisfiesExpression" || (node.type === "TSAsExpression" && isInner(node)))
    .map(({ type }) => type)
}

const localImportsOf = (file: string) =>
  moduleOf(file)
    .program.body.filter((statement) => statement.type === "ImportDeclaration")
    .filter(({ source }) => LOCAL_IMPORT.test(source.value))
    .map(({ importKind, source }) => ({ importKind, path: resolveImport({ file, specifier: source.value }) }))

const isImportedByItsTypes = (file: string): boolean =>
  closureOf({
    entries: localImportsOf(file)
      .filter(({ importKind }) => importKind === "type")
      .map(({ path }) => path),

    importsOf: (imported) => localImportsOf(imported).map(({ path }) => path),
  }).has(file)

describe("the constants files", () => {
  it.each(FILES)("%s exports one object, named after the file", (file) => {
    const exported = moduleOf(file).bindings.filter((binding) => isExported(binding))

    expect(exported.map(({ name }) => name)).toStrictEqual([objectNameOf(file)])
  })

  it.each(FILES)("%s has nothing but imports and groups before that object", (file) => {
    expect(looseStatementsOf(file)).toStrictEqual([])
  })

  it.each(FILES)("%s keeps a group outside the object only when another entry uses it", (file) => {
    expect(groupsForNoEntryOf(file)).toStrictEqual([])
  })

  it.each(FILES)("%s writes as const once for each group and never satisfies", (file) => {
    expect(innerAssertionsOf(file)).toStrictEqual([])
  })

  it.each(FILES)("%s imports no type that is derived from it", (file) => {
    expect(isImportedByItsTypes(file)).toBe(false)
  })
})
