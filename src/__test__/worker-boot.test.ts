import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join, normalize } from "node:path"
import { expect, it } from "vite-plus/test"

const WORKER_ENTRY = "src/server.ts"
const POLAR_CONSTANTS = "src/integrations/polar/polar.constants.ts"
const STATIC_IMPORT = /^import\b(?! type )[^;'"]*?\bfrom ["'](?<specifier>[^"']+)["']/gmu
const ALIAS = "~/"
const RELATIVE = /^\.{1,2}\//u
const MODULE_EXTENSIONS = ["", ".ts", ".tsx", "/index.ts"] as const

const resolve = (file: string, specifier: string): string[] => {
  const base = specifier.startsWith(ALIAS) ? specifier.slice(ALIAS.length) : normalize(join(dirname(file), specifier))

  return MODULE_EXTENSIONS.map((extension) => `${base}${extension}`)
    .filter((candidate) => existsSync(candidate) && statSync(candidate).isFile())
    .slice(0, 1)
}

const staticImportsOf = (file: string): string[] =>
  Array.from(readFileSync(file, "utf8").matchAll(STATIC_IMPORT), ({ groups }) => groups?.["specifier"] ?? "")
    .filter((specifier) => specifier.startsWith(ALIAS) || RELATIVE.test(specifier))
    .flatMap((specifier) => resolve(file, specifier))

const bootGraph = (): string[] => {
  const graph = [WORKER_ENTRY]

  for (const file of graph) {
    graph.push(...staticImportsOf(file).filter((imported) => !graph.includes(imported)))
  }

  return graph
}

it("keeps polar.constants.ts out of what the Worker evaluates on a cold start", () => {
  const graph = bootGraph()

  expect(graph).toContain("src/integrations/polar/polar.hosts.ts")
  expect(graph).not.toContain(POLAR_CONSTANTS)
})
