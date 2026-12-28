import type { ESTree } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

interface Chain {
  readonly kind: SyntaxTree["testKind"]
  readonly member: string
  readonly node: ESTree.Node
  readonly tables: readonly ESTree.Node[]
}

const HOOK_KINDS = ["afterAll", "afterEach", "beforeAll", "beforeEach"].map((hook): [string, SyntaxTree["testKind"]] => [
  hook,
  SYNTAX_TREE.TEST_KIND.HOOK,
])
const GROUP_KIND: [string, SyntaxTree["testKind"]] = ["describe", SYNTAX_TREE.TEST_KIND.GROUP]
const TEST_FUNCTIONS: ReadonlyMap<string, SyntaxTree["testKind"]> = new Map([
  ...HOOK_KINDS,
  GROUP_KIND,
  ["it", SYNTAX_TREE.TEST_KIND.CASE],
  ["test", SYNTAX_TREE.TEST_KIND.CASE],
])
const TEST_MEMBERS: ReadonlyMap<string, SyntaxTree["testKind"]> = new Map([...HOOK_KINDS, GROUP_KIND, ["step", SYNTAX_TREE.TEST_KIND.STEP]])
const TABLE_MEMBERS: ReadonlySet<string> = new Set(["each", "for"])
const MOCKER = "vi"
const MOCK_MEMBERS: ReadonlySet<string> = new Set(["doMock", "doUnmock", "mock", "unmock"])
const TEST_FILE = /\.(?:spec|test)\.[cm]?[jt]sx?$/u

export const isTestFile = (file: string): boolean => TEST_FILE.test(file)

const membersOf = ({
  object,
  parents,
}: {
  readonly object: ESTree.Node
  readonly parents: SyntaxTree["module"]["parents"]
}): Pick<Chain, "member" | "node">[] => {
  const parent = parents.get(object)
  if (parent?.type === "MemberExpression" && parent.object === object && parent.property.type === "Identifier") {
    return parent.computed ? [] : [{ member: parent.property.name, node: parent }]
  }

  return []
}

const isCallback = (node: ESTree.Node): node is SyntaxTree["callback"] =>
  node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression"

const callsOf = ({
  callee,
  parents,
}: {
  readonly callee: ESTree.Node
  readonly parents: SyntaxTree["module"]["parents"]
}): ESTree.CallExpression[] => {
  const call = parents.get(callee)

  return call?.type === "CallExpression" && call.callee === callee ? [call] : []
}

const testCallOf = ({
  call,
  chain: { kind, tables },
}: {
  readonly call: ESTree.CallExpression
  readonly chain: Chain
}): SyntaxTree["testCall"][] => {
  const callbacks = call.arguments.filter((argument) => isCallback(argument))
  const titled = kind === SYNTAX_TREE.TEST_KIND.HOOK || call.arguments.slice(0, 1).some((first) => !isCallback(first))

  return callbacks.length > 0 && titled ? [{ call, callbacks, kind, tables }] : []
}

const followChain = ({
  chain,
  parents,
}: {
  readonly chain: Chain
  readonly parents: SyntaxTree["module"]["parents"]
}): SyntaxTree["testCall"][] => {
  const [step] = membersOf({ object: chain.node, parents })

  if (step) {
    return followChain({ chain: { ...chain, ...step, kind: TEST_MEMBERS.get(step.member) ?? chain.kind }, parents })
  }

  return callsOf({ callee: chain.node, parents }).flatMap((call) => {
    if (callsOf({ callee: call, parents }).length === 0) {
      return testCallOf({ call, chain })
    }

    const tables = TABLE_MEMBERS.has(chain.member) ? call.arguments : chain.tables

    return followChain({ chain: { ...chain, node: call, tables }, parents })
  })
}

const importsOf = ({
  name,
  sourceModule: { bindings },
}: {
  readonly name: string
  readonly sourceModule: SyntaxTree["module"]
}): ESTree.Node[] =>
  bindings.flatMap((binding) => (binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT && binding.path.includes(name) ? binding.references : []))

export const testCallsOf = (module: SyntaxTree["module"]): SyntaxTree["testCall"][] =>
  [...TEST_FUNCTIONS].flatMap(([name, kind]) =>
    importsOf({ name, sourceModule: module }).flatMap((node) =>
      followChain({ chain: { kind, member: "", node, tables: [] }, parents: module.parents }),
    ),
  )

const mockOf = (call: ESTree.CallExpression): SyntaxTree["moduleMock"][] => {
  const [specifier] = call.arguments

  if (specifier?.type === "Literal" && typeof specifier.value === "string") {
    return [{ call, source: specifier.value, specifier }]
  }

  if (specifier?.type === "ImportExpression" && specifier.source.type === "Literal") {
    return [{ call, source: String(specifier.source.value), specifier }]
  }

  return []
}

const mockCallOf = ({
  parents,
  reference,
}: {
  readonly parents: SyntaxTree["module"]["parents"]
  readonly reference: ESTree.Node
}): SyntaxTree["moduleMock"][] =>
  membersOf({ object: reference, parents })
    .filter(({ member }) => MOCK_MEMBERS.has(member))
    .flatMap(({ node }) => callsOf({ callee: node, parents }))
    .flatMap((call) => mockOf(call))

export const moduleMocksOf = (module: SyntaxTree["module"]): SyntaxTree["moduleMock"][] =>
  importsOf({ name: MOCKER, sourceModule: module }).flatMap((reference) => mockCallOf({ parents: module.parents, reference }))
