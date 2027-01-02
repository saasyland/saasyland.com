import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { type ESTree, parseSync } from "vite/rolldown/utils"

import { childNodes, nameOf, resolveSourceFile } from "~/src/lib/features/module-bindings"

interface Module {
  readonly file: string
  readonly nodes: readonly ESTree.Node[]
  readonly source: string
}

type Sources = ReadonlyMap<string, string>

type Fallback = ESTree.Expression | null

interface Walk {
  readonly seen: ReadonlySet<string>
  readonly sources: Sources
}

const SOURCE_FILES = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/__test__/**", "src/lib/testing/**"] })

const STALE_BUILD_MODULE = "src/lib/browser/stale-build.ts"

const STALE_BUILD_CHECK = "isStaleBuildError"

const DECISION_POINT = { file: "src/presentation/components/custom/page/default-error.tsx", name: "DefaultError" } as const

const CATCH_BOUNDARY = "CatchBoundary"

const ERROR_COMPONENT_KEYS: ReadonlySet<string> = new Set(["defaultErrorComponent", "errorComponent"])

const ERROR_BOUNDARY_METHODS: ReadonlySet<string> = new Set(["componentDidCatch", "getDerivedStateFromError"])

const BOUNDARY_NAMES = [CATCH_BOUNDARY, ...ERROR_COMPONENT_KEYS, ...ERROR_BOUNDARY_METHODS]

const ERROR_PROP = "error"

const descendants = (node: ESTree.Node): ESTree.Node[] => [node, ...childNodes(node).flatMap(([, child]) => descendants(child))]

const parseModule = ({ file, source }: { readonly file: string; readonly source: string }): Module => {
  const { errors, program } = parseSync(file, source)

  expect(errors, `${file} does not parse`).toStrictEqual([])

  return { file, nodes: descendants(program), source }
}

const keyName = (key: ESTree.PropertyKey): string => {
  if (key.type === "Identifier") {
    return key.name
  }

  return key.type === "Literal" ? String(key.value) : ""
}

const at = ({ module, node }: { readonly module: Module; readonly node: ESTree.Node }): string =>
  `${module.file}:${module.source.slice(0, node.start).split("\n").length}`

const optionFallbacks = (node: ESTree.Node): Fallback[] => {
  if (node.type === "ObjectExpression") {
    return node.properties.flatMap((item) => (item.type === "Property" && ERROR_COMPONENT_KEYS.has(keyName(item.key)) ? [item.value] : []))
  }

  return []
}

const boundaryFallbacks = (node: ESTree.Node): Fallback[] => {
  if (node.type !== "JSXOpeningElement" || node.name.type !== "JSXIdentifier" || node.name.name !== CATCH_BOUNDARY) {
    return []
  }

  const value = node.attributes.find(
    (item) => item.type === "JSXAttribute" && item.name.type === "JSXIdentifier" && item.name.name === "errorComponent",
  )

  if (
    value?.type !== "JSXAttribute" ||
    value.value?.type !== "JSXExpressionContainer" ||
    value.value.expression.type === "JSXEmptyExpression"
  ) {
    return [null]
  }

  return [value.value.expression]
}

const classFallbacks = (node: ESTree.Node): Fallback[] =>
  node.type === "MethodDefinition" && ERROR_BOUNDARY_METHODS.has(keyName(node.key)) ? [null] : []

const fallbacksIn = (module: Module): [ESTree.Node, Fallback][] =>
  module.nodes.flatMap((node) =>
    [...optionFallbacks(node), ...boundaryFallbacks(node), ...classFallbacks(node)].map((fallback): [ESTree.Node, Fallback] => [
      node,
      fallback,
    ]),
  )

const isFunctionNode = (node: ESTree.Node): node is ESTree.ArrowFunctionExpression | ESTree.Function =>
  node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression" || node.type === "FunctionDeclaration"

const errorBinding = (fn: ESTree.ArrowFunctionExpression | ESTree.Function): string => {
  const [props] = fn.params
  if (props?.type === "ObjectPattern") {
    const property = props.properties.find((item) => item.type === "Property" && keyName(item.key) === ERROR_PROP)

    return property?.type === "Property" && property.value.type === "Identifier" ? property.value.name : ""
  }

  return ""
}

const throwsOnly = ({ name, statement }: { readonly name: string; readonly statement: ESTree.Statement }): boolean => {
  const [thrown] = statement.type === "BlockStatement" && statement.body.length === 1 ? statement.body : [statement]

  return thrown?.type === "ThrowStatement" && thrown.argument.type === "Identifier" && thrown.argument.name === name
}

const importsCheck = (module: Module): boolean =>
  module.nodes.some(
    (node) =>
      node.type === "ImportDeclaration" &&
      resolveSourceFile({ files: new Set([STALE_BUILD_MODULE]), from: module.file, specifier: node.source.value }) === STALE_BUILD_MODULE &&
      node.specifiers.some((specifier) => specifier.type === "ImportSpecifier" && nameOf(specifier.imported) === STALE_BUILD_CHECK),
  )

const passesStaleBuildsOn = ({
  fn,
  module,
}: {
  readonly fn: ESTree.ArrowFunctionExpression | ESTree.Function
  readonly module: Module
}): boolean => {
  const name = errorBinding(fn)
  const [first] = fn.body?.type === "BlockStatement" ? fn.body.body : []

  return (
    Boolean(name) &&
    importsCheck(module) &&
    first?.type === "IfStatement" &&
    !first.alternate &&
    first.test.type === "CallExpression" &&
    first.test.callee.type === "Identifier" &&
    first.test.callee.name === STALE_BUILD_CHECK &&
    first.test.arguments.length === 1 &&
    first.test.arguments[0]?.type === "Identifier" &&
    first.test.arguments[0].name === name &&
    throwsOnly({ name, statement: first.consequent })
  )
}

const declarationsOf = ({ module, name }: { readonly module: Module; readonly name: string }): ESTree.Node[] =>
  module.nodes.flatMap((node) => {
    if (node.type === "VariableDeclarator" && node.id.type === "Identifier" && node.id.name === name && node.init) {
      return [node.init]
    }

    if (node.type === "FunctionDeclaration" && node.id?.name === name) {
      return [node]
    }

    return []
  })

const destructuredKeysOf = ({ module, name }: { readonly module: Module; readonly name: string }): string[] =>
  module.nodes
    .flatMap((node): ESTree.Node[] => (node.type === "ObjectPattern" ? node.properties : []))
    .flatMap((item) =>
      item.type === "Property" && item.value.type === "Identifier" && item.value.name === name ? [keyName(item.key)] : [],
    )

const propertyValuesOf = ({ key, module }: { readonly key: string; readonly module: Module }): ESTree.Node[] =>
  module.nodes
    .flatMap((node) => (node.type === "ObjectExpression" ? node.properties : []))
    .flatMap((item) => (item.type === "Property" && keyName(item.key) === key ? [item.value] : []))

const importOf = ({
  module,
  name,
  sources,
}: {
  readonly module: Module
  readonly name: string
  readonly sources: Sources
}): { readonly file: string; readonly imported: string } | null => {
  for (const node of module.nodes) {
    if (node.type === "ImportDeclaration") {
      const specifier = node.specifiers.find((item) => item.type === "ImportSpecifier" && item.local.name === name)

      const file = resolveSourceFile({
        files: new Set([...sources.keys(), DECISION_POINT.file]),
        from: module.file,
        specifier: node.source.value,
      })
      if (specifier?.type === "ImportSpecifier" && typeof file === "string") {
        return { file, imported: nameOf(specifier.imported) }
      }
    }
  }

  return null
}

const passesOn = ({ module, node, seen, sources }: Walk & { readonly module: Module; readonly node: ESTree.Node }): boolean => {
  const place = `${module.file}:${node.start}`
  if (seen.has(place)) {
    return false
  }

  const visited: Walk = { seen: new Set([...seen, place]), sources }
  if (isFunctionNode(node)) {
    return passesStaleBuildsOn({ fn: node, module })
  }

  if (node.type !== "Identifier") {
    return false
  }

  const imported = importOf({ module, name: node.name, sources })
  if (imported) {
    if (imported.file === DECISION_POINT.file && imported.imported === DECISION_POINT.name) {
      return true
    }

    const source = sources.get(imported.file)
    if (source) {
      const target = parseModule({ file: imported.file, source })

      return declarationsOf({ module: target, name: imported.imported }).some((found) =>
        passesOn({ ...visited, module: target, node: found }),
      )
    }

    return false
  }

  const candidates = [
    ...declarationsOf({ module, name: node.name }),
    ...destructuredKeysOf({ module, name: node.name }).flatMap((key) => propertyValuesOf({ key, module })),
  ]

  return candidates.length > 0 && candidates.every((candidate) => passesOn({ ...visited, module, node: candidate }))
}

const checkBoundaries = (
  sources: Sources,
): {
  readonly at: string
  readonly passesOn: boolean
}[] =>
  Array.from(sources, ([file, source]) => ({ file, source }))
    .filter(({ source }) => BOUNDARY_NAMES.some((name) => source.includes(name)))
    .map(({ file, source }) => parseModule({ file, source }))
    .flatMap((module) =>
      fallbacksIn(module).map(([boundary, fallback]) => ({
        at: at({ module, node: boundary }),
        passesOn: Boolean(fallback && passesOn({ module, node: fallback, seen: new Set(), sources })),
      })),
    )

const STALE_BUILD_IMPORT = 'import { isStaleBuildError } from "~/src/lib/browser/stale-build"'

const checksOf = ({ others = {}, source }: { readonly others?: Readonly<Record<string, string>>; readonly source: string }): boolean[] =>
  checkBoundaries(new Map([["src/page.tsx", source], [STALE_BUILD_MODULE, ""], ...Object.entries(others)])).map(
    ({ passesOn: passes }) => passes,
  )

describe("error boundaries and stale builds", () => {
  it.each([
    ["a CatchBoundary without an errorComponent", "export const A = () => <CatchBoundary getResetKey={() => 1}><B /></CatchBoundary>"],
    [
      "an errorComponent that shows its own message for every error",
      "export const Route = createFileRoute('/a')({ errorComponent: () => <p>Failed</p> })",
    ],
    [
      "a component that checks the error but shows its message",
      `${STALE_BUILD_IMPORT}\nconst Failed = ({ error }) => { if (isStaleBuildError(error)) { console.error(error) }\n return <p>Failed</p> }\nexport const A = () => <CatchBoundary errorComponent={Failed} getResetKey={() => 1}><B /></CatchBoundary>`,
    ],
    [
      "a component that throws something other than its error",
      `${STALE_BUILD_IMPORT}\nconst Failed = ({ error }) => { if (isStaleBuildError(error)) { throw new Error("stale") }\n return <p>Failed</p> }\nexport const Route = createFileRoute('/a')({ errorComponent: Failed })`,
    ],
    [
      "a component whose check is not the one in src/lib/browser/stale-build.ts",
      "const isStaleBuildError = () => false\nconst Failed = ({ error }) => { if (isStaleBuildError(error)) { throw error }\n return <p>Failed</p> }\nexport const Route = createFileRoute('/a')({ errorComponent: Failed })",
    ],
    [
      "a component that rethrows only after it rendered something",
      `${STALE_BUILD_IMPORT}\nconst Failed = ({ error }) => { console.error(error)\n if (isStaleBuildError(error)) { throw error }\n return <p>Failed</p> }\nexport const Route = createFileRoute('/a')({ errorComponent: Failed })`,
    ],
    [
      "a component from a package, whose code the check cannot read",
      'import { ErrorComponent } from "@tanstack/react-router"\nexport const router = createRouter({ defaultErrorComponent: ErrorComponent })',
    ],
    [
      "an error boundary written as a class",
      "export class Boundary extends Component { static getDerivedStateFromError() { return { failed: true } } }",
    ],
  ])("finds %s", (_, source) => {
    expect(checksOf({ source })).toStrictEqual([false])
  })

  it.each([
    [
      "the router's DefaultError",
      'import { DefaultError } from "~/src/presentation/components/custom/page/default-error"\nexport const router = createRouter({ defaultErrorComponent: DefaultError })',
    ],
    [
      "an errorComponent that passes stale builds on before anything else",
      `${STALE_BUILD_IMPORT}\nexport const Route = createFileRoute('/a')({ errorComponent: ({ error }) => { if (isStaleBuildError(error)) throw error\n return <p>Failed</p> } })`,
    ],
    [
      "a component in the same file that passes them on",
      `${STALE_BUILD_IMPORT}\nconst Failed = ({ error: failure }) => { if (isStaleBuildError(failure)) { throw failure }\n return <p>Failed</p> }\nexport const A = () => <CatchBoundary errorComponent={Failed} getResetKey={() => 1}><B /></CatchBoundary>`,
    ],
    [
      "a component built for each item of a list that passes them on",
      `${STALE_BUILD_IMPORT}\nconst ITEMS = LIST.map((item) => ({ Failed: ({ error }) => { if (isStaleBuildError(error)) { throw error }\n return <p>{item}</p> }, item }))\nexport const A = () => ITEMS.map(({ Failed, item }) => <CatchBoundary errorComponent={Failed} getResetKey={() => item} key={item}><B /></CatchBoundary>)`,
    ],
  ])("passes %s", (_, source) => {
    expect(checksOf({ source })).toStrictEqual([true])
  })

  it("follows a component imported from another file of src", () => {
    const boundary =
      'import { Failed } from "~/src/failed"\nexport const A = () => <CatchBoundary errorComponent={Failed} getResetKey={() => 1}><B /></CatchBoundary>'
    const passing = `${STALE_BUILD_IMPORT}\nexport const Failed = ({ error }) => { if (isStaleBuildError(error)) { throw error }\n return <p>Failed</p> }`

    expect(checksOf({ others: { "src/failed.tsx": passing }, source: boundary })).toStrictEqual([true])
    expect(checksOf({ others: { "src/failed.tsx": "export const Failed = () => <p>Failed</p>" }, source: boundary })).toStrictEqual([false])
  })

  it("finds every boundary in src, and each one hands an error from a newer deploy to DefaultError", () => {
    const checks = checkBoundaries(new Map(SOURCE_FILES.map((file) => [file, readFileSync(file, "utf8")])))

    expect(checks.filter(({ passesOn: passes }) => !passes)).toStrictEqual([])
    expect(new Set(checks.map((check) => check.at.replace(/:\d+$/u, "")))).toStrictEqual(
      new Set([
        "src/presentation/components/custom/admin/dashboard/charts.tsx",
        "src/presentation/components/custom/admin/dashboard/panels.tsx",
        "src/presentation/components/custom/admin/dashboard/stats.tsx",
        "src/router.ts",
        "src/routes/_site._marketing.newsletter.confirm.tsx",
        "src/routes/_site._marketing.newsletter.unsubscribe.tsx",
      ]),
    )
  })
})
