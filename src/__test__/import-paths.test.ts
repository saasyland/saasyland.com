import { existsSync, globSync, readFileSync, statSync } from "node:fs"
import { dirname, join, normalize } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { LINT_SCOPE, LINT_SCOPE_FILES } from "~/src/platform/lint/scopes"

import { codeUnitOrder } from "~/src/lib/sort-order"

const RELATIVE_IMPORT_ROOTS = [
  "vite.config.ts",
  "cloudflare.config.ts",
  "src/platform/build/generate-routes.ts",
  ...globSync("src/platform/lint/*-plugin.ts"),
]
const SOURCE_FILES = globSync(["**/*.{ts,tsx,mts}"], {
  exclude: ["**/node_modules/**", "remotion/**", ".cloudflare/**", ".source/**", "coverage/**", "src/routeTree.gen.ts"],
}).filter((file) => statSync(file).isFile())
const SPECIFIER_PATTERNS = [
  /^[ \t]*(?:import|export)\b[^;'"]*?\bfrom\s+["'](?<specifier>[^"']+)["']/gmu,
  /^[ \t]*import\s+["'](?<specifier>[^"']+)["']/gmu,
  /^[ \t]*vi\.(?:mock|doMock|unmock|importActual|importMock)\(\s*["'](?<specifier>[^"']+)["']/gmu,
  /\bimport\(\s*["'](?<specifier>[^"']+)["']/gu,
]
const RELATIVE = /^\.{1,2}\//u
const PARENT = "../"
const ALIAS = "~/"
const MODULE_EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"] as const

const importSchema = zod.object({ specifier: zod.string() })

const specifiersOf = (file: string): string[] => {
  const source = readFileSync(file, "utf8")

  return SPECIFIER_PATTERNS.flatMap((pattern) => Array.from(source.matchAll(pattern), ({ groups }) => importSchema.parse(groups).specifier))
}

const resolved = ({ file, specifier }: { readonly file: string; readonly specifier: string }): string[] => {
  const [path = ""] = specifier.split("?")
  const base = specifier.startsWith(ALIAS) ? path.slice(ALIAS.length) : normalize(join(dirname(file), path))

  return MODULE_EXTENSIONS.map((extension) => `${base}${extension}`).filter(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  )
}

const importsOf = (file: string): string[] =>
  specifiersOf(file)
    .filter((specifier) => RELATIVE.test(specifier) || specifier.startsWith(ALIAS))
    .flatMap((specifier) => resolved({ file, specifier }).slice(0, 1))

const importGraphOf = (roots: readonly string[]): Set<string> => {
  const graph = new Set(roots)

  for (const file of graph) {
    for (const imported of importsOf(file)) {
      graph.add(imported)
    }
  }

  return graph
}

describe("import paths", () => {
  it("import with ~/ everywhere except in the modules that vite.config.ts, cloudflare.config.ts and the scripts Node or oxlint run load", () => {
    const relativeOnly = importGraphOf(RELATIVE_IMPORT_ROOTS)
    const violations = SOURCE_FILES.filter((file) => !relativeOnly.has(file)).flatMap((file) =>
      specifiersOf(file)
        .filter((specifier) => RELATIVE.test(specifier))
        .filter((specifier) => resolved({ file, specifier }).length > 0)
        .map((specifier) => `${file}: ${specifier}`),
    )

    expect(violations).toStrictEqual([])
  })

  it("lets import/no-relative-parent-imports pass exactly the modules of that graph that import from a parent folder", () => {
    const parentImporters = [...importGraphOf(RELATIVE_IMPORT_ROOTS)]
      .filter((file) => specifiersOf(file).some((specifier) => specifier.startsWith(PARENT)))
      .toSorted(codeUnitOrder)

    expect(LINT_SCOPE_FILES[LINT_SCOPE.RELATIVE_IMPORTS]).toStrictEqual(parentImporters)
  })
})
