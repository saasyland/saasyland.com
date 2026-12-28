import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import type { ESTree } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

import { analyzeModule } from "~/src/lib/features/module-bindings"

const ROUTER_PACKAGES = new Set(["@tanstack/react-router", "@tanstack/router-core"])
const SERVER_FUNCTION_FACTORY = "createServerFn("

const CALLER = {
  DIRECT: "a direct call",
  MUTATION_FUNCTION: "mutationFn",
  QUERY_FUNCTION: "queryFn",
  USE_SERVER_FN: "useServerFn",
} as const

const HANDLED_BY = new Map<string, ReadonlySet<string>>([
  ["notFound", new Set([CALLER.QUERY_FUNCTION])],
  ["redirect", new Set([CALLER.MUTATION_FUNCTION, CALLER.QUERY_FUNCTION, CALLER.USE_SERVER_FN])],
])

const QUERY_CALLERS = new Set<string>([CALLER.MUTATION_FUNCTION, CALLER.QUERY_FUNCTION])

const SOURCE_FILES = "src/**/*.{ts,tsx}"
const SKIPPED_SOURCES = /__test__|\.test\.|src\/lib\/testing\/|routeTree\.gen\.ts/u
const DECLARATION_FILE = ".d.ts"

interface Source {
  readonly module: SyntaxTree["module"]
  readonly path: string
  readonly text: string
}

const analyze = ([path, text]: readonly [string, string]): Source => ({ module: analyzeModule({ file: path, source: text }), path, text })

const controlFlowImports = ({ module }: Source): string[] =>
  module.bindings
    .filter((binding) => binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT && ROUTER_PACKAGES.has(binding.source))
    .flatMap(({ path }) => path)
    .filter((name) => HANDLED_BY.has(name))

const isServerFunction = ({
  moduleBinding: { declaration, kind },
  text,
}: {
  readonly moduleBinding: SyntaxTree["binding"]
  readonly text: string
}): boolean =>
  kind === SYNTAX_TREE.BINDING_KIND.LOCAL &&
  declaration.type === "VariableDeclarator" &&
  Boolean(declaration.init && text.slice(declaration.init.start, declaration.init.end).startsWith(SERVER_FUNCTION_FACTORY))

const serverFunctions = (source: Source): (readonly [string, string[]])[] =>
  source.module.bindings
    .filter((binding) => isServerFunction({ moduleBinding: binding, text: source.text }))
    .map(({ name }) => [name, controlFlowImports(source)] as const)

const callerOf = ({ node, parents }: { readonly node: ESTree.Node; readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node> }): string => {
  const parent = parents.get(node)
  if (parent?.type === "CallExpression" && parent.callee.type === "Identifier" && parent.callee.name === CALLER.USE_SERVER_FN) {
    return CALLER.USE_SERVER_FN
  }

  for (let ancestor = parent; ancestor; ancestor = parents.get(ancestor)) {
    if (ancestor.type === "Property" && ancestor.key.type === "Identifier" && QUERY_CALLERS.has(ancestor.key.name)) {
      return ancestor.key.name
    }
  }

  return CALLER.DIRECT
}

const isTypeOnly = ({ node, parents }: { readonly node: ESTree.Node; readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node> }): boolean =>
  parents.get(node)?.type === "TSTypeQuery"

const lineOf = ({ node: { start }, text }: { readonly node: ESTree.Node; readonly text: string }): number =>
  text.slice(0, start).split("\n").length

const unhandledServerFunctionUses = (files: ReadonlyMap<string, string>): string[] => {
  const throwing = new Map(
    [...files]
      .filter(([, text]) => text.includes(SERVER_FUNCTION_FACTORY) && [...ROUTER_PACKAGES].some((name) => text.includes(name)))
      .flatMap((entry) => serverFunctions(analyze(entry)))
      .filter(([, thrown]) => thrown.length > 0),
  )
  const callers = [...files].filter(([, text]) => [...throwing.keys()].some((name) => text.includes(name))).map((entry) => analyze(entry))

  return callers.flatMap(({ module, path, text }) =>
    module.bindings
      .filter((binding) => binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT || isServerFunction({ moduleBinding: binding, text }))
      .flatMap(({ path: [name = ""], references }) =>
        references
          .filter((reference) => !isTypeOnly({ node: reference, parents: module.parents }))
          .flatMap((reference) => {
            const caller = callerOf({ node: reference, parents: module.parents })

            return (throwing.get(name) ?? [])
              .filter((thrown) => HANDLED_BY.get(thrown)?.has(caller) !== true)
              .map(
                (thrown) =>
                  `${path}:${lineOf({ node: reference, text })}: ${name} throws ${thrown}() and reaches ${caller}, which does not handle it`,
              )
          }),
      ),
  )
}

const REDIRECTING = `import { redirect } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"

export const leave = createServerFn().handler(() => {
  throw redirect({ to: "/" })
})
`

const MISSING = `import { notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"

export const find = createServerFn().handler(() => {
  throw notFound()
})
`

const PLAIN = `import { createServerFn } from "@tanstack/react-start"

export const read = createServerFn().handler(() => 1)
`

const withCaller = (caller: string): Map<string, string> =>
  new Map([
    ["missing.ts", MISSING],
    ["plain.ts", PLAIN],
    ["redirecting.ts", REDIRECTING],
    [
      "caller.tsx",
      `import { find } from "./missing"\nimport { read } from "./plain"\nimport { leave } from "./redirecting"\n\n${caller}\n`,
    ],
  ])

describe("unhandledServerFunctionUses", () => {
  it.each([
    ["a query function", "queryOptions({ queryFn: () => leave(), queryKey: [] })"],
    ["a mutation function", "mutationOptions({ mutationFn: () => leave() })"],
    ["useServerFn", "const Leave = () => useServerFn(leave)"],
    ["a query function, when it throws notFound", "queryOptions({ queryFn: () => find(), queryKey: [] })"],
    ["a direct call, when it throws neither", "const one = await read()"],
    ["a type of what it returns", "type Found = Awaited<ReturnType<typeof find>>"],
  ])("accepts a server function reached through %s", (_, caller) => {
    expect(unhandledServerFunctionUses(withCaller(caller))).toStrictEqual([])
  })

  it("tells a server function from a value of the same name in another module", () => {
    expect(
      unhandledServerFunctionUses(
        new Map([
          ["missing.ts", MISSING],
          ["schemas.ts", "const find = 1\n\nexport const schemas = { find }\n"],
        ]),
      ),
    ).toStrictEqual([])
  })

  it.each([
    ["a direct call that throws redirect", "const onClick = () => leave()", "leave throws redirect() and reaches a direct call"],
    ["useServerFn, which handles no notFound", "const Find = () => useServerFn(find)", "find throws notFound() and reaches useServerFn"],
    [
      "a mutation function, which handles no notFound",
      "mutationOptions({ mutationFn: () => find() })",
      "find throws notFound() and reaches mutationFn",
    ],
  ])("reports %s", (_, caller, report) => {
    expect(unhandledServerFunctionUses(withCaller(caller))).toStrictEqual([`caller.tsx:5: ${report}, which does not handle it`])
  })
})

describe("the redirects of server functions", () => {
  it("lets no server function throw redirect() or notFound() where its caller cannot handle it", () => {
    const files = new Map(
      globSync(SOURCE_FILES)
        .filter((path) => !SKIPPED_SOURCES.test(path))
        .filter((path) => !path.endsWith(DECLARATION_FILE))
        .map((path) => [path, readFileSync(path, "utf8")] as const),
    )

    expect(unhandledServerFunctionUses(files)).toStrictEqual([])
  })
})
