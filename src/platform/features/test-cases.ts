import type { ESTree } from "vite/rolldown/utils"

import { BINDING_KIND, type SourceModule } from "~/src/platform/features/module-bindings"

export const TEST_KIND = { CASE: "case", GROUP: "group", HOOK: "hook", STEP: "step" } as const

export type TestKind = (typeof TEST_KIND)[keyof typeof TEST_KIND]

export type Callback = ESTree.ArrowFunctionExpression | (ESTree.Function & { readonly body: ESTree.FunctionBody })

export interface TestCall {
  readonly call: ESTree.CallExpression
  readonly callbacks: readonly Callback[]
  readonly kind: TestKind
  readonly tables: readonly ESTree.Node[]
}

export interface ModuleMock {
  readonly call: ESTree.CallExpression
  readonly source: string
  readonly specifier: ESTree.Node
}

interface Chain {
  readonly kind: TestKind
  readonly member: string
  readonly node: ESTree.Node
  readonly tables: readonly ESTree.Node[]
}

type Parents = SourceModule["parents"]

const HOOK_KINDS = ["afterAll", "afterEach", "beforeAll", "beforeEach"].map((hook): [string, TestKind] => [hook, TEST_KIND.HOOK])
const GROUP_KIND: [string, TestKind] = ["describe", TEST_KIND.GROUP]
const TEST_FUNCTIONS: ReadonlyMap<string, TestKind> = new Map([...HOOK_KINDS, GROUP_KIND, ["it", TEST_KIND.CASE], ["test", TEST_KIND.CASE]])
const TEST_MEMBERS: ReadonlyMap<string, TestKind> = new Map([...HOOK_KINDS, GROUP_KIND, ["step", TEST_KIND.STEP]])
const TABLE_MEMBERS: ReadonlySet<string> = new Set(["each", "for"])
const MOCKER = "vi"
const MOCK_MEMBERS: ReadonlySet<string> = new Set(["doMock", "doUnmock", "mock", "unmock"])
const TEST_FILE = /\.(?:spec|test)\.[cm]?[jt]sx?$/u

export const isTestFile = (file: string): boolean => TEST_FILE.test(file)

const memberOf = ({ object, parent }: { readonly object: ESTree.Node; readonly parent: ESTree.Node | undefined }): string[] => {
  if (parent?.type !== "MemberExpression" || parent.object !== object || parent.computed) {
    return []
  }

  return parent.property.type === "Identifier" ? [parent.property.name] : []
}

const isCallback = (node: ESTree.Node): node is Callback => node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression"

const callsOf = ({ callee, parents }: { readonly callee: ESTree.Node; readonly parents: Parents }): ESTree.CallExpression[] => {
  const call = parents.get(callee)

  return call?.type === "CallExpression" && call.callee === callee ? [call] : []
}

const testCallOf = ({ call, chain: { kind, tables } }: { readonly call: ESTree.CallExpression; readonly chain: Chain }): TestCall[] => {
  const callbacks = call.arguments.filter((argument) => isCallback(argument))
  const titled = kind === TEST_KIND.HOOK || call.arguments.slice(0, 1).some((first) => !isCallback(first))

  return callbacks.length > 0 && titled ? [{ call, callbacks, kind, tables }] : []
}

const followChain = ({ chain, parents }: { readonly chain: Chain; readonly parents: Parents }): TestCall[] => {
  const parent = parents.get(chain.node)
  const [member] = memberOf({ object: chain.node, parent })

  if (parent !== undefined && member !== undefined) {
    return followChain({ chain: { ...chain, kind: TEST_MEMBERS.get(member) ?? chain.kind, member, node: parent }, parents })
  }

  const [call] = callsOf({ callee: chain.node, parents })

  if (!call) {
    return []
  }

  if (callsOf({ callee: call, parents }).length > 0) {
    return followChain({
      chain: { ...chain, node: call, tables: TABLE_MEMBERS.has(chain.member) ? call.arguments : chain.tables },
      parents,
    })
  }

  return testCallOf({ call, chain })
}

const importsOf = ({ name, sourceModule: { bindings } }: { readonly name: string; readonly sourceModule: SourceModule }): ESTree.Node[] =>
  bindings.flatMap((binding) => (binding.kind === BINDING_KIND.IMPORT && binding.path.includes(name) ? binding.references : []))

export const testCallsOf = (module: SourceModule): TestCall[] =>
  [...TEST_FUNCTIONS].flatMap(([name, kind]) =>
    importsOf({ name, sourceModule: module }).flatMap((node) =>
      followChain({ chain: { kind, member: "", node, tables: [] }, parents: module.parents }),
    ),
  )

const mockOf = (call: ESTree.CallExpression): ModuleMock[] => {
  const [specifier] = call.arguments

  if (specifier?.type === "Literal" && typeof specifier.value === "string") {
    return [{ call, source: specifier.value, specifier }]
  }

  if (specifier?.type !== "ImportExpression" || specifier.source.type !== "Literal") {
    return []
  }

  return [{ call, source: String(specifier.source.value), specifier }]
}

const mockCallOf = ({ parents, reference }: { readonly parents: Parents; readonly reference: ESTree.Node }): ModuleMock[] => {
  const member = parents.get(reference)
  const isMock = memberOf({ object: reference, parent: member }).some((name) => MOCK_MEMBERS.has(name))

  if (!isMock || !member) {
    return []
  }

  return callsOf({ callee: member, parents }).flatMap((call) => mockOf(call))
}

export const moduleMocksOf = (module: SourceModule): ModuleMock[] =>
  importsOf({ name: MOCKER, sourceModule: module }).flatMap((reference) => mockCallOf({ parents: module.parents, reference }))
