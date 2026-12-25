import type { ESTree } from "vite-plus/lint/plugins"

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

const FUNCTION_VALUES = new Set(["ArrowFunctionExpression", "FunctionExpression"])

export const isFunctionValue = (node: ESTree.Node): node is FunctionNode => FUNCTION_VALUES.has(node.type)

export const isFunctionNode = (node: ESTree.Node): node is FunctionNode => node.type === "FunctionDeclaration" || isFunctionValue(node)

export const isUndefined = (node: ESTree.Node | null): boolean => node?.type === "Identifier" && node.name === "undefined"

const isNull = (node: ESTree.Node): boolean => node.type === "Literal" && node.raw === "null"

export const isAbsent = (node: ESTree.Node): boolean => isUndefined(node) || isNull(node)

const isNode = (value: unknown): value is ESTree.Node => typeof value === "object" && value !== null && "type" in value

export const childrenOf = (node: ESTree.Node): ESTree.Node[] =>
  Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]: [string, unknown]) => [value].flat())
    .filter((value) => isNode(value))

interface NamedImports extends Readonly<Pick<ESTree.Program, "body">> {
  readonly names: readonly string[]
  readonly source: string
}

export const localNamesOf = ({ body, names, source }: NamedImports): ReadonlySet<string> => {
  const imported = new Set(names)

  return new Set(
    body
      .filter((statement) => statement.type === "ImportDeclaration")
      .filter((declaration) => declaration.source.value === source)
      .flatMap(({ specifiers }) => specifiers)
      .filter(
        (specifier) =>
          specifier.type === "ImportSpecifier" && specifier.imported.type === "Identifier" && imported.has(specifier.imported.name),
      )
      .map(({ local }) => local.name),
  )
}
