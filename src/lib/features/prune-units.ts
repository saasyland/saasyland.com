import type { ESTree } from "vite/rolldown/utils"

import type { SourceModule } from "~/src/lib/features/module-bindings"
import { TEST_KIND, type TestCall, type TestKind } from "~/src/lib/features/test-cases"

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

  for (let parent = parents.get(node); parent; parent = parents.get(parent)) {
    ancestors.push(parent)
  }

  return ancestors
}

interface Step {
  readonly child: ESTree.Node
  readonly parent: ESTree.Node
}

const stepsUp = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: UnitScope }): Step[] =>
  ancestorsOf({ node, parents: scope.module.parents }).map((parent, index, ancestors) => ({ child: ancestors[index - 1] ?? node, parent }))

const arrayElement = ({ scope, steps }: { readonly scope: UnitScope; readonly steps: readonly Step[] }): ESTree.Node[] =>
  steps
    .filter(({ parent }) => parent.type === "ArrayExpression" && !scope.guarded.has(parent))
    .slice(0, 1)
    .map(({ child }) => child)

const isItem = ({ child, parent }: Step): boolean => {
  if (parent.type === "ObjectExpression" || parent.type === "TSInterfaceBody" || parent.type === "TSTypeLiteral") {
    return true
  }

  if (parent.type === "JSXElement" || parent.type === "JSXFragment") {
    const children: readonly ESTree.Node[] = parent.children

    return children.includes(child)
  }

  return parent.type === "ExportNamedDeclaration" && child.type === "ExportSpecifier"
}

const isStatement = (node: ESTree.Node): boolean => STATEMENT.test(node.type)

const nearestItem = (steps: readonly Step[]): ESTree.Node[] =>
  steps
    .filter((step) => isStatement(step.child) || isItem(step))
    .slice(0, 1)
    .map(({ child }) => child)
    .filter((child) => !isStatement(child))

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
}): boolean => !init || (!FUNCTION_VALUES.has(valueOf(init).type) && scope.isDerived(init))

const isOpenList = ({ list, scope }: { readonly list: ESTree.Node; readonly scope: UnitScope }): boolean =>
  STATEMENT_LISTS.has(list.type) && !scope.guarded.has(list)

export const isRemovableDeclarator = ({
  declarator,
  scope,
}: {
  readonly declarator: ESTree.VariableDeclarator
  readonly scope: UnitScope
}): boolean => {
  const [, list] = ancestorsOf({ node: declarator, parents: scope.module.parents })

  return list instanceof Object && isOpenList({ list, scope }) && declaresValue({ scope, variableDeclarator: declarator })
}

const isSetup = ({ scope, statement }: { readonly scope: UnitScope; readonly statement: ESTree.Node }): boolean => {
  const owner = ancestorsOf({ node: statement, parents: scope.module.parents }).find((ancestor) => FUNCTIONS.has(ancestor.type))

  return !owner || scope.callbacks.has(owner)
}

const isRemovableExpression = ({ scope, statement }: { readonly scope: UnitScope; readonly statement: ESTree.Node }): boolean =>
  statement.type === "ExpressionStatement" && (isSetup({ scope, statement }) || scope.isDerived(statement))

const statementUnit = ({ scope, steps }: { readonly scope: UnitScope; readonly steps: readonly Step[] }): ESTree.Node[] => {
  const step = steps.find(({ child }) => isStatement(child))
  if (step && isOpenList({ list: step.parent, scope })) {
    const declarators = steps
      .filter(({ parent }) => parent === step.child)
      .map(({ child }) => child)
      .filter((child) => child.type === "VariableDeclarator")
      .filter((declarator) => isRemovableDeclarator({ declarator, scope }))

    return isRemovableExpression({ scope, statement: step.child }) ? [step.child, ...declarators] : declarators
  }

  return []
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
  const steps = stepsUp({ node, scope })
  const path = [node, ...steps.map(({ parent }) => parent)]
  const [testCase] = enclosingTest({ kinds: CASE_KINDS, path, scope })

  if (testCase) {
    return callUnit({ scope, testCall: testCase })
  }

  const setups = enclosingTest({ kinds: SETUP_KINDS, path, scope }).flatMap((setup) => callUnit({ scope, testCall: setup }))

  return [...arrayElement({ scope, steps }), ...nearestItem(steps), ...statementUnit({ scope, steps }), ...setups]
}

export const callUnit = ({ scope, testCall: { call } }: { readonly scope: UnitScope; readonly testCall: TestCall }): ESTree.Node[] => [
  ...statementUnit({ scope, steps: stepsUp({ node: call, scope }) }),
  ...unitOf({ node: call, scope }),
]

export const emptiedUnit = ({ owner, scope }: { readonly owner: ESTree.Node; readonly scope: UnitScope }): ESTree.Node[] => {
  const parent = scope.module.parents.get(owner)
  const loops = LOOPS.has(owner.type) && parent && STATEMENT_LISTS.has(parent.type) ? [owner] : []

  return [...loops, ...unitOf({ node: owner, scope })]
}
