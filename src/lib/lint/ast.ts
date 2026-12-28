import type { Definition, ESTree, SourceCode } from "vite-plus/lint/plugins"

import type { Lint } from "~/src/modules/_core/types/lint"

const VENDORED_FILES = "src/presentation/components/shadcn/"

const FUNCTION_VALUES = new Set(["ArrowFunctionExpression", "FunctionExpression"])

export const isVendoredFile = (filename: string): boolean => filename.includes(VENDORED_FILES)

export const isFunctionValue = (node: ESTree.Node): node is Lint["functionNode"] => FUNCTION_VALUES.has(node.type)

export const isFunctionNode = (node: ESTree.Node): node is Lint["functionNode"] =>
  node.type === "FunctionDeclaration" || isFunctionValue(node)

export const isUndefined = (node: ESTree.Node | null): boolean => node?.type === "Identifier" && node.name === "undefined"

const isNull = (node: ESTree.Node): boolean => node.type === "Literal" && node.raw === "null"

export const isAbsent = (node: ESTree.Node): boolean => isUndefined(node) || isNull(node)

export const nameOf = (node: ESTree.Node | null): string => {
  if (node?.type === "Identifier" || node?.type === "JSXIdentifier") {
    return node.name
  }

  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value
  }

  if (node?.type === "TSQualifiedName") {
    return nameOf(node.right)
  }

  if (node?.type === "MemberExpression" && !node.computed) {
    return nameOf(node.property)
  }

  return ""
}

export const definitionOf = ({
  node,
  sourceCode,
}: {
  readonly node: ESTree.Node
  readonly sourceCode: SourceCode
}): Definition | undefined => {
  const reference = sourceCode.getScope(node).references.find(({ identifier }) => identifier === node)
  const [definition] = reference?.resolved?.defs ?? []

  return definition
}

export const ancestorsOf = (node: ESTree.Node): ESTree.Node[] => {
  const ancestors: ESTree.Node[] = []

  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
    ancestors.push(ancestor)
  }

  return ancestors
}

const isNode = (value: unknown): value is ESTree.Node => value instanceof Object && "type" in value

export const childrenOf = (node: ESTree.Node): ESTree.Node[] =>
  Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]: [string, unknown]) => [value].flat())
    .filter((value) => isNode(value))

export const localNamesOf = ({
  body,
  names,
  source,
}: Readonly<Pick<ESTree.Program, "body">> & {
  readonly names: readonly string[]
  readonly source: string
}): ReadonlySet<string> => {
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
