import type { ESTree } from "vite/rolldown/utils"

import type { SourceModule } from "~/src/platform/features/module-bindings"
import { TEST_KIND, type TestCall, type TestKind } from "~/src/platform/features/test-cases"

export interface UnitScope {
  readonly callbacks: ReadonlyMap<ESTree.Node, TestCall>
  readonly guarded: ReadonlySet<ESTree.Node>
  readonly isDerived: (node: ESTree.Node) => boolean
  readonly module: Pick<SourceModule, "parents">
}

const STATEMENT = /(?:Declaration|Statement)$/u
const STATEMENT_LISTS: ReadonlySet<string> = new Set(["BlockStatement", "Program", "StaticBlock", "SwitchCase", "TSModuleBlock"])
export const FUNCTIONS: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"])
const FUNCTION_VALUES: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "ClassExpression", "FunctionExpression"])
const CASE_KINDS: ReadonlySet<TestKind> = new Set([TEST_KIND.CASE, TEST_KIND.STEP])
const SETUP_KINDS: ReadonlySet<TestKind> = new Set([TEST_KIND.GROUP, TEST_KIND.HOOK])
const LOOPS: ReadonlySet<string> = new Set(["DoWhileStatement", "ForInStatement", "ForOfStatement", "ForStatement", "WhileStatement"])

export const ancestorsOf = ({
  node,
  parents,
}: {
  readonly node: ESTree.Node
  readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node>
}): ESTree.Node[] => {
  const ancestors: ESTree.Node[] = []

  for (let parent = parents.get(node); parent !== undefined; parent = parents.get(parent)) {
    ancestors.push(parent)
  }

  return ancestors
}

const arrayElement = ({
  child,
  options: [parent, ...rest],
  scope,
}: {
  readonly child: ESTree.Node
  readonly options: readonly ESTree.Node[]
  readonly scope: UnitScope
}): ESTree.Node[] => {
  if (parent === undefined) {
    return []
  }

  return parent.type === "ArrayExpression" && !scope.guarded.has(parent) ? [child] : arrayElement({ child: parent, options: rest, scope })
}

const isItem = ({ child, parent }: { readonly child: ESTree.Node; readonly parent: ESTree.Node }): boolean => {
  if (parent.type === "ObjectExpression" || parent.type === "TSInterfaceBody" || parent.type === "TSTypeLiteral") {
    return true
  }

  if (parent.type === "JSXElement" || parent.type === "JSXFragment") {
    return parent.children.some((item) => item === child)
  }

  return parent.type === "ExportNamedDeclaration" && child.type === "ExportSpecifier"
}

const nearestItem = ({
  child,
  options: [parent, ...rest],
}: {
  readonly child: ESTree.Node
  readonly options: readonly ESTree.Node[]
}): ESTree.Node[] => {
  if (parent === undefined || STATEMENT.test(child.type)) {
    return []
  }

  return isItem({ child, parent }) ? [child] : nearestItem({ child: parent, options: rest })
}

const valueOf = (node: ESTree.Node): ESTree.Node => {
  if (
    node.type === "ParenthesizedExpression" ||
    node.type === "TSAsExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "TSSatisfiesExpression"
  ) {
    return valueOf(node.expression)
  }

  return node
}

const declaresValue = ({
  scope,
  variableDeclarator: { init },
}: {
  readonly scope: UnitScope
  readonly variableDeclarator: ESTree.VariableDeclarator
}): boolean => init === null || (!FUNCTION_VALUES.has(valueOf(init).type) && scope.isDerived(init))

export const isRemovableDeclarator = ({
  declarator,
  scope,
}: {
  readonly declarator: ESTree.VariableDeclarator
  readonly scope: UnitScope
}): boolean => {
  const [, parent] = ancestorsOf({ node: declarator, parents: scope.module.parents })

  return (
    parent !== undefined &&
    STATEMENT_LISTS.has(parent.type) &&
    !scope.guarded.has(parent) &&
    declaresValue({ scope, variableDeclarator: declarator })
  )
}

const isSetup = ({ ancestors, scope }: { readonly ancestors: readonly ESTree.Node[]; readonly scope: UnitScope }): boolean => {
  const owner = ancestors.find((ancestor) => FUNCTIONS.has(ancestor.type))

  return owner === undefined || scope.callbacks.has(owner)
}

const statementUnit = ({
  ancestors,
  node,
  scope,
}: {
  readonly ancestors: readonly ESTree.Node[]
  readonly node: ESTree.Node
  readonly scope: UnitScope
}): ESTree.Node[] => {
  const path = [node, ...ancestors]
  const index = path.findIndex((step) => STATEMENT.test(step.type))
  const statement = path[index]
  const parent = path[index + 1]
  const child = path[index - 1]

  if (statement === undefined || parent === undefined || !STATEMENT_LISTS.has(parent.type) || scope.guarded.has(parent)) {
    return []
  }

  if (statement.type === "ExpressionStatement") {
    return isSetup({ ancestors: path.slice(index + 1), scope }) || scope.isDerived(statement) ? [statement] : []
  }

  return child?.type === "VariableDeclarator" && isRemovableDeclarator({ declarator: child, scope }) ? [child] : []
}

const enclosingTest = ({
  kinds,
  path,
  scope,
}: {
  readonly kinds: ReadonlySet<TestKind>
  readonly path: readonly ESTree.Node[]
  readonly scope: UnitScope
}): TestCall[] =>
  path
    .flatMap((node) => scope.callbacks.get(node) ?? [])
    .filter(({ kind }) => kinds.has(kind))
    .slice(0, 1)

export const unitOf = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: UnitScope }): ESTree.Node[] => {
  const ancestors = ancestorsOf({ node, parents: scope.module.parents })
  const [testCase] = enclosingTest({ kinds: CASE_KINDS, path: [node, ...ancestors], scope })

  if (testCase !== undefined) {
    return callUnit({ scope, testCall: testCase })
  }

  const setups = enclosingTest({ kinds: SETUP_KINDS, path: [node, ...ancestors], scope }).flatMap((setup) =>
    callUnit({ scope, testCall: setup }),
  )

  return [
    ...arrayElement({ child: node, options: ancestors, scope }),
    ...nearestItem({ child: node, options: ancestors }),
    ...statementUnit({ ancestors, node, scope }),
    ...setups,
  ]
}

export const callUnit = ({ scope, testCall: { call } }: { readonly scope: UnitScope; readonly testCall: TestCall }): ESTree.Node[] => [
  ...statementUnit({ ancestors: ancestorsOf({ node: call, parents: scope.module.parents }), node: call, scope }),
  ...unitOf({ node: call, scope }),
]

export const emptiedUnit = ({ owner, scope }: { readonly owner: ESTree.Node; readonly scope: UnitScope }): ESTree.Node[] => {
  const parent = scope.module.parents.get(owner)
  const loops = LOOPS.has(owner.type) && parent !== undefined && STATEMENT_LISTS.has(parent.type) ? [owner] : []

  return [...loops, ...unitOf({ node: owner, scope })]
}
