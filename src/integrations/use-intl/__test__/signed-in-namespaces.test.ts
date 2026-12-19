import { readFileSync, readdirSync } from "node:fs"
import { posix } from "node:path"
import { expect, it } from "vite-plus/test"
import { type ESTree, Visitor, parseSync } from "vite/rolldown/utils"

import { resolveSourceFile } from "~/src/platform/features/module-bindings"
import { analyzeTranslations } from "~/src/platform/translations/translation-usage"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, SIGNED_IN_NAMESPACES } from "~/src/integrations/use-intl/i18n.messages"
import { toNamespace } from "~/src/integrations/use-intl/i18n.tree"

const SOURCE_DIRECTORY = "src"
const ROUTES_DIRECTORY = "src/routes/"
const API_ROUTES_DIRECTORY = "src/routes/api/"
const SIGNED_IN_ROUTE = /^src\/routes\/(?:admin|app)\./u
const SOURCE_FILE = /\.tsx?$/u
const TEST_DIRECTORY = "__test__"
const DECLARATION_EXTENSION = ".d.ts"
const KEY_SEPARATOR = "."

const sourceFilesIn = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(directory, entry.name)

    if (entry.isDirectory()) {
      return entry.name === TEST_DIRECTORY ? [] : sourceFilesIn(path)
    }

    return SOURCE_FILE.test(path) && !path.endsWith(DECLARATION_EXTENSION) ? [path] : []
  })

const files = sourceFilesIn(SOURCE_DIRECTORY)
const fileSet: ReadonlySet<string> = new Set(files)
const read = (file: string): string => readFileSync(file, "utf8")

const namespaces = readdirSync(`messages/${I18N.DEFAULT_LOCALE}`)
  .map((file) => toNamespace(file))
  .toSorted((left, right) => right.length - left.length)

const namespaceOf = (key: string): string | undefined =>
  namespaces.find((namespace) => key === namespace || key.startsWith(`${namespace}${KEY_SEPARATOR}`))

const namespacesReadBy = new Map<string, Set<string>>()

for (const { file, parts } of analyzeTranslations({ files, read }).reads) {
  const found = namespacesReadBy.get(file) ?? new Set<string>()

  for (const namespace of parts.map((part) => namespaceOf(part))) {
    if (namespace !== undefined) {
      found.add(namespace)
    }
  }

  namespacesReadBy.set(file, found)
}

const specifiersOf = (file: string): string[] => {
  const specifiers: string[] = []
  const statement = ({ source }: { source: ESTree.StringLiteral | null }): void => {
    if (source !== null) {
      specifiers.push(source.value)
    }
  }

  new Visitor({
    ExportAllDeclaration: statement,
    ExportNamedDeclaration: statement,
    ImportDeclaration: statement,

    ImportExpression: ({ source }) => {
      if (source.type === "Literal" && typeof source.value === "string") {
        specifiers.push(source.value)
      }
    },
  }).visit(parseSync(file, read(file)).program)

  return specifiers
}

const importsByFile = new Map(
  files.map((file) => [
    file,
    specifiersOf(file)
      .flatMap((specifier) => resolveSourceFile({ files: fileSet, from: file, specifier }) ?? [])
      .filter((imported) => !imported.startsWith(ROUTES_DIRECTORY)),
  ]),
)

const closureOf = (route: string): Set<string> => {
  const reached = new Set([route])
  const pending = [route]

  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    for (const imported of (importsByFile.get(file) ?? []).filter((next) => !reached.has(next))) {
      reached.add(imported)
      pending.push(imported)
    }
  }

  return reached
}

const pagesOutsideTheWorkspace = files.filter(
  (file) => file.startsWith(ROUTES_DIRECTORY) && !file.startsWith(API_ROUTES_DIRECTORY) && !SIGNED_IN_ROUTE.test(file),
)

it("reads no signed-in namespace on a page outside the app and admin layouts, which load them in place of the root", () => {
  const leaks = pagesOutsideTheWorkspace.flatMap((route) =>
    [...closureOf(route)].flatMap((file) =>
      [...(namespacesReadBy.get(file) ?? [])]
        .filter((namespace) => SIGNED_IN_NAMESPACES.includes(namespace))
        .map((namespace) => `${route}: ${file} reads ${namespace}`),
    ),
  )

  expect(leaks).toEqual([])
})

it("leaves every signed-in namespace out of the root and names only namespaces that exist", () => {
  expect(ROOT_NAMESPACES.filter((namespace) => SIGNED_IN_NAMESPACES.includes(namespace))).toEqual([])
  expect(SIGNED_IN_NAMESPACES.filter((namespace) => !namespaces.includes(namespace))).toEqual([])
})
