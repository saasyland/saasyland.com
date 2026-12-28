import { readFileSync, statSync } from "node:fs"
import { posix } from "node:path"
import { assert } from "vite-plus/test"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { closureOf } from "~/src/lib/programs/import-closure"

const ROOT_ALIAS = "~/"
const RESOLVED_SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]

const IMPORT_SPECIFIER = /^(?:import|export) (?!type )(?:[^"]*? from )?"(?<specifier>[^"]+)"/gmu
const TYPE_SPECIFIER = /^(?:import|export) type [^"]*? from "(?<specifier>[^"]+)"/gmu
const ON_DEMAND_SPECIFIER = /\bimport\("(?<specifier>[^"]+)"\)/gu
const LOCAL_SPECIFIER = /^(?:\.|~\/)/u
const QUERY_SEPARATOR = "?"

const isFile = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isFile() === true

export const resolveImport = ({ file, specifier }: { readonly file: string; readonly specifier: string }): string => {
  const [path = specifier] = specifier.split(QUERY_SEPARATOR)
  const base = path.startsWith(ROOT_ALIAS) ? path.slice(ROOT_ALIAS.length) : posix.join(posix.dirname(file), path)

  const resolved = RESOLVED_SUFFIXES.map((suffix) => `${base}${suffix}`).find((candidate) => isFile(candidate))
  assert.exists(resolved, `${file} imports ${specifier}, which resolves to no file`)

  return resolved
}

const specifiersIn = ({ file, pattern }: { readonly file: string; readonly pattern: RegExp }): string[] =>
  [...readFileSync(file, "utf8").matchAll(pattern)].map(({ groups }) => testingZodSchemas.specifier.parse(groups).specifier)

const localFiles = ({ file, specifiers }: { readonly file: string; readonly specifiers: readonly string[] }): string[] =>
  specifiers.filter((specifier) => LOCAL_SPECIFIER.test(specifier)).map((specifier) => resolveImport({ file, specifier }))

export const importSpecifiers = (file: string): string[] => specifiersIn({ file, pattern: IMPORT_SPECIFIER })

const staticImports = (file: string): string[] => localFiles({ file, specifiers: importSpecifiers(file) })

const typeImports = (file: string): string[] => localFiles({ file, specifiers: specifiersIn({ file, pattern: TYPE_SPECIFIER }) })

const onDemandImports = (file: string): string[] => localFiles({ file, specifiers: specifiersIn({ file, pattern: ON_DEMAND_SPECIFIER }) })

export const importClosure = (entries: readonly string[]): string[] => [...closureOf({ entries, importsOf: staticImports })]

export const typeCheckedFiles = (entries: readonly string[]): string[] => [
  ...closureOf({ entries, importsOf: (file) => [...staticImports(file), ...typeImports(file)] }),
]

export const shippedFiles = (entries: readonly string[]): ReadonlySet<string> =>
  closureOf({ entries, importsOf: (file) => [...staticImports(file), ...onDemandImports(file)] })
