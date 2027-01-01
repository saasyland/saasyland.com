import { posix } from "node:path"
import { type ESTree, parseSync } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

type Pattern = ESTree.BindingPattern | ESTree.BindingProperty | ESTree.BindingRestElement | ESTree.ParamPattern

type FieldValue<TNode> = TNode extends ESTree.Node ? TNode[keyof TNode] : never

type Tracked = SyntaxTree["declared"] & {
  readonly references: ESTree.Node[]
}

type Scopes = readonly ReadonlyMap<string, Tracked>[]

type Role = "binding" | "jsxName" | "skip" | "visit"

interface Walk {
  readonly arrays: ESTree.ArrayExpression[]
  readonly blocks: ESTree.BlockStatement[]
  readonly imports: SyntaxTree["dynamicImport"][]
  readonly locals: Tracked[]
  readonly parents: Map<ESTree.Node, ESTree.Node>
  readonly references: ReadonlyMap<string, ESTree.Node[]>
}

interface Visit {
  readonly node: ESTree.Node
  readonly scopes: Scopes
  readonly walk: Walk
}

const LOWERCASE_START = /^[a-z]/u
const ROOT_ALIAS = "~/"
const RELATIVE_PREFIX = "."
const MODULE_SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"] as const
const QUERY = /\?.*/u

const SKIPPED_KEYS: Readonly<Partial<Record<ESTree.Node["type"], readonly string[]>>> = {
  BreakStatement: ["label"],
  ClassDeclaration: ["id"],
  ClassExpression: ["id"],
  ContinueStatement: ["label"],
  ExportAllDeclaration: ["exported"],
  ExportSpecifier: ["exported"],
  FunctionDeclaration: ["id"],
  FunctionExpression: ["id"],
  ImportAttribute: ["key"],
  ImportDeclaration: ["specifiers"],
  JSXAttribute: ["name"],
  JSXClosingElement: ["name"],
  LabeledStatement: ["label"],
  MetaProperty: ["meta", "property"],
  TSDeclareFunction: ["id"],
  TSEnumDeclaration: ["id"],
  TSEnumMember: ["id"],
  TSImportEqualsDeclaration: ["id"],
  TSImportType: ["qualifier"],
  TSInterfaceDeclaration: ["id"],
  TSMappedType: ["key"],
  TSModuleDeclaration: ["id"],
  TSNamedTupleMember: ["label"],
  TSNamespaceExportDeclaration: ["id"],
  TSQualifiedName: ["right"],
  TSTypeAliasDeclaration: ["id"],
  TSTypeParameter: ["name"],
  TSTypePredicate: ["parameterName"],
}

const PROPERTY_KEYS: Readonly<Partial<Record<ESTree.Node["type"], string>>> = {
  AccessorProperty: "key",
  MemberExpression: "property",
  MethodDefinition: "key",
  Property: "key",
  PropertyDefinition: "key",
  TSAbstractAccessorProperty: "key",
  TSAbstractMethodDefinition: "key",
  TSAbstractPropertyDefinition: "key",
  TSMethodSignature: "key",
  TSPropertySignature: "key",
}

const BINDING_KEYS: Readonly<Partial<Record<ESTree.Node["type"], string>>> = {
  ArrayPattern: "elements",
  ArrowFunctionExpression: "params",
  AssignmentPattern: "left",
  CatchClause: "param",
  FunctionDeclaration: "params",
  FunctionExpression: "params",
  ObjectPattern: "properties",
  RestElement: "argument",
  TSCallSignatureDeclaration: "params",
  TSConstructSignatureDeclaration: "params",
  TSConstructorType: "params",
  TSDeclareFunction: "params",
  TSEmptyBodyFunctionExpression: "params",
  TSFunctionType: "params",
  TSIndexSignature: "parameters",
  TSMethodSignature: "params",
  TSParameterProperty: "parameter",
  VariableDeclarator: "id",
}

export const childGroups = (node: ESTree.Node): [key: string, children: ESTree.Node[]][] =>
  Object.entries<FieldValue<ESTree.Node>>({ ...node }).map(([key, value]) => [
    key,
    [value].flat().filter((child) => child instanceof Object && "type" in child),
  ])

export const childNodes = (node: ESTree.Node): [string, ESTree.Node][] =>
  childGroups(node).flatMap(([key, children]) => children.map((child): [string, ESTree.Node] => [key, child]))

export const isIntrinsicElement = (name: string): boolean => LOWERCASE_START.test(name) || name.includes("-")

export const nameOf = (node: ESTree.ModuleExportName): string => (node.type === "Literal" ? node.value : node.name)

export const resolveSourceFile = ({
  files,
  from,
  specifier,
}: {
  readonly files: ReadonlySet<string>
  readonly from: string
  readonly specifier: string
}): string | undefined => {
  const path = specifier.replace(QUERY, "")
  const isAliased = path.startsWith(ROOT_ALIAS)
  const base = isAliased ? path.slice(ROOT_ALIAS.length) : posix.join(posix.dirname(from), path)
  const candidates = isAliased || path.startsWith(RELATIVE_PREFIX) ? MODULE_SUFFIXES.map((suffix) => `${base}${suffix}`) : []

  return candidates.find((candidate) => files.has(candidate))
}

const patternDeclarations = ({
  node,
  owner,
  removable,
}: {
  readonly node: Pattern
  readonly owner: ESTree.Node
  readonly removable: boolean
}): SyntaxTree["declared"][] => {
  if (node.type === "Identifier") {
    return [{ declaration: owner, name: node.name, removable }]
  }

  if (node.type === "ObjectPattern") {
    return node.properties.flatMap((property) => patternDeclarations({ node: property, owner: property, removable }))
  }

  if (node.type === "ArrayPattern") {
    return node.elements.flatMap((element) => (element ? patternDeclarations({ node: element, owner: element, removable }) : []))
  }

  if (node.type === "Property") {
    return patternDeclarations({ node: node.value, owner, removable })
  }

  if (node.type === "AssignmentPattern") {
    return patternDeclarations({ node: node.left, owner, removable })
  }

  return patternDeclarations({ node: node.type === "RestElement" ? node.argument : node.parameter, owner, removable })
}

const shadows = (node: Pattern): SyntaxTree["declared"][] => patternDeclarations({ node, owner: node, removable: false })

const named = ({
  name,
  node,
  removable,
}: {
  readonly name: string
  readonly node: ESTree.Node
  readonly removable: boolean
}): SyntaxTree["declared"][] => [{ declaration: node, name, removable }]

const statementDeclarations = ({
  node,
  removable,
}: {
  readonly node: ESTree.Node
  readonly removable: boolean
}): SyntaxTree["declared"][] => {
  if (node.type === "VariableDeclaration") {
    return node.declarations.flatMap((declarator) => patternDeclarations({ node: declarator.id, owner: declarator, removable }))
  }

  if (node.type === "ExportNamedDeclaration") {
    return node.declaration ? statementDeclarations({ node: node.declaration, removable: false }) : []
  }

  if (node.type === "ExportDefaultDeclaration") {
    return statementDeclarations({ node: node.declaration, removable: false })
  }

  if (node.type === "ClassDeclaration" || node.type === "FunctionDeclaration" || node.type === "TSDeclareFunction") {
    return node.id ? named({ name: node.id.name, node, removable }) : []
  }

  if (
    node.type === "TSEnumDeclaration" ||
    node.type === "TSImportEqualsDeclaration" ||
    node.type === "TSInterfaceDeclaration" ||
    node.type === "TSTypeAliasDeclaration"
  ) {
    return named({ name: node.id.name, node, removable })
  }

  return node.type === "TSModuleDeclaration" && node.id.type === "Identifier" ? named({ name: node.id.name, node, removable: false }) : []
}

const ownName = (node: { readonly id: ESTree.BindingIdentifier | null }): SyntaxTree["declared"][] =>
  node.id ? named({ name: node.id.name, node: node.id, removable: false }) : []

const typeParameters = (declaration?: ESTree.TSTypeParameterDeclaration | null): SyntaxTree["declared"][] =>
  declaration?.params.flatMap(({ name }) => named({ name: name.name, node: name, removable: false })) ?? []

const inferred = (node: ESTree.Node): SyntaxTree["declared"][] => {
  if (node.type === "TSInferType") {
    return named({ name: node.typeParameter.name.name, node, removable: false })
  }

  return childNodes(node).flatMap(([, child]) => inferred(child))
}

const signature = (node: {
  readonly params: readonly Pattern[]
  readonly typeParameters?: ESTree.TSTypeParameterDeclaration | null
}): SyntaxTree["declared"][] => [...node.params.flatMap((parameter) => shadows(parameter)), ...typeParameters(node.typeParameters)]

const blockDeclarations = (node: ESTree.Node): SyntaxTree["declared"][] => {
  if (node.type === "BlockStatement" || node.type === "StaticBlock" || node.type === "TSModuleBlock") {
    return node.body.flatMap((statement) => statementDeclarations({ node: statement, removable: true }))
  }

  if (node.type === "SwitchStatement") {
    return node.cases.flatMap(({ consequent }) =>
      consequent.flatMap((statement) => statementDeclarations({ node: statement, removable: true })),
    )
  }

  if (node.type === "ForStatement") {
    return node.init ? statementDeclarations({ node: node.init, removable: false }) : []
  }

  if (node.type === "ForInStatement" || node.type === "ForOfStatement") {
    return statementDeclarations({ node: node.left, removable: false })
  }

  return node.type === "CatchClause" && node.param ? shadows(node.param) : []
}

const signatureDeclarations = (node: ESTree.Node): SyntaxTree["declared"][] => {
  if (node.type === "FunctionExpression") {
    return [...ownName(node), ...signature(node)]
  }

  if (node.type === "ClassExpression") {
    return [...ownName(node), ...typeParameters(node.typeParameters)]
  }

  if (
    node.type === "ArrowFunctionExpression" ||
    node.type === "FunctionDeclaration" ||
    node.type === "TSCallSignatureDeclaration" ||
    node.type === "TSConstructSignatureDeclaration" ||
    node.type === "TSConstructorType" ||
    node.type === "TSDeclareFunction" ||
    node.type === "TSEmptyBodyFunctionExpression" ||
    node.type === "TSFunctionType" ||
    node.type === "TSMethodSignature"
  ) {
    return signature(node)
  }

  if (node.type === "ClassDeclaration" || node.type === "TSInterfaceDeclaration" || node.type === "TSTypeAliasDeclaration") {
    return typeParameters(node.typeParameters)
  }

  if (node.type === "TSMappedType") {
    return named({ name: node.key.name, node: node.key, removable: false })
  }

  return node.type === "TSConditionalType" ? inferred(node.extendsType) : []
}

const isSkipped = ({ key, node }: { readonly key: string; readonly node: ESTree.Node }): boolean =>
  Boolean(SKIPPED_KEYS[node.type]?.includes(key)) ||
  (node.type === "ExportNamedDeclaration" && Boolean(node.source) && key === "specifiers")

const roleOf = ({ binding, key, node }: { readonly binding: boolean; readonly key: string; readonly node: ESTree.Node }): Role => {
  if (PROPERTY_KEYS[node.type] === key) {
    return "computed" in node && node.computed ? "visit" : "skip"
  }

  if (BINDING_KEYS[node.type] === key || (binding && node.type === "Property")) {
    return "binding"
  }

  if (isSkipped({ key, node })) {
    return "skip"
  }

  return node.type === "JSXOpeningElement" && key === "name" ? "jsxName" : "visit"
}

const addReference = ({
  node,
  scopes,
  walk,
}: {
  readonly node: Extract<ESTree.Node, { readonly type: "Identifier" | "JSXIdentifier" }>
  readonly scopes: Scopes
  readonly walk: Walk
}): void => {
  const local = scopes.findLast((scope) => scope.has(node.name))?.get(node.name)
  const references = local ? local.references : walk.references.get(node.name)

  references?.push(node)
}

const record = ({ node, scopes, walk }: Visit): void => {
  if (node.type === "Identifier") {
    addReference({ node, scopes, walk })
  }

  if (node.type === "ArrayExpression") {
    walk.arrays.push(node)
  }

  if (node.type === "BlockStatement") {
    walk.blocks.push(node)
  }

  if (node.type === "TSImportType") {
    walk.imports.push({ node, source: node.source.value })
  }

  if (node.type === "ImportExpression" && node.source.type === "Literal") {
    walk.imports.push({ node, source: String(node.source.value) })
  }
}

const visitJsxObject = ({ node, scopes, walk }: Visit): void => {
  if (node.type === "JSXIdentifier") {
    addReference({ node, scopes, walk })
  }

  const children = childNodes(node)
  for (const [, child] of children) {
    walk.parents.set(child, node)
  }

  for (const [, child] of children.filter(([key]) => key === "object")) {
    visitJsxObject({ node: child, scopes, walk })
  }
}

const scopeOf = ({ node, walk }: { readonly node: ESTree.Node; readonly walk: Walk }): Map<string, Tracked>[] => {
  const declared = [...blockDeclarations(node), ...signatureDeclarations(node)]
  const tracked = declared.map((declaration): Tracked => {
    const references: ESTree.Node[] = []

    return Object.assign(declaration, { references })
  })

  walk.locals.push(...tracked)

  return tracked.length === 0 ? [] : [new Map(tracked.map((entry) => [entry.name, entry]))]
}

const visitChildren = ({
  frame,
  node,
  walk,
}: {
  readonly frame: {
    readonly binding: boolean
    readonly scopes: Scopes
  }
  readonly node: ESTree.Node
  readonly walk: Walk
}): void => {
  const scopes = [...frame.scopes, ...scopeOf({ node, walk })]

  for (const [key, child] of childNodes(node)) {
    const visit = VISITORS[roleOf({ binding: frame.binding, key, node })]
    walk.parents.set(child, node)
    visit?.({ node: child, scopes, walk })
  }
}

const visitNode = ({ node, scopes, walk }: Visit): void => {
  record({ node, scopes, walk })
  visitChildren({ frame: { binding: false, scopes }, node, walk })
}

const VISITORS: Readonly<Partial<Record<Role, (visit: Visit) => void>>> = {
  binding: ({ node, scopes, walk }) => {
    visitChildren({ frame: { binding: true, scopes }, node, walk })
  },

  jsxName: ({ node, scopes, walk }) => {
    if (node.type === "JSXIdentifier" && isIntrinsicElement(node.name)) {
      return
    }

    visitJsxObject({ node, scopes, walk })
  },

  visit: visitNode,
}

const importedPath = (specifier: ESTree.ImportDeclarationSpecifier): string[] => {
  if (specifier.type === "ImportSpecifier") {
    return [nameOf(specifier.imported)]
  }

  return specifier.type === "ImportDefaultSpecifier" ? [SYNTAX_TREE.DEFAULT_EXPORT] : []
}

const bindingSites = (statement: SyntaxTree["statement"]): (SyntaxTree["importSite"] | SyntaxTree["localSite"])[] => {
  if (statement.type === "ImportDeclaration") {
    return statement.specifiers.map((specifier) => ({
      declaration: specifier,
      kind: SYNTAX_TREE.BINDING_KIND.IMPORT,
      name: specifier.local.name,
      path: importedPath(specifier),
      source: statement.source.value,
      statement,
    }))
  }

  return statementDeclarations({ node: statement, removable: true }).map((declared) =>
    Object.assign(declared, { kind: SYNTAX_TREE.BINDING_KIND.LOCAL, path: [declared.name], statement }),
  )
}

const isModuleStatement = (statement: SyntaxTree["statement"]): boolean =>
  statement.type === "ImportDeclaration" ||
  statement.type === "ExportAllDeclaration" ||
  statement.type === "ExportDefaultDeclaration" ||
  statement.type === "ExportNamedDeclaration"

const ambientModules = (program: ESTree.Program): string[] => {
  if (program.body.some((statement) => isModuleStatement(statement))) {
    return []
  }

  return program.body.flatMap((statement) =>
    statement.type === "TSModuleDeclaration" && statement.id.type === "Literal" ? [statement.id.value] : [],
  )
}

export const analyzeModule = ({ file, source }: { readonly file: string; readonly source: string }): SyntaxTree["module"] => {
  const { errors, program } = parseSync(file, source)

  const [error] = errors

  if (error) {
    throw new Error(`${file} does not parse, so its references cannot be pruned: ${errors.map(({ message }) => message).join("; ")}`)
  }

  const references = new Map<string, ESTree.Node[]>()
  const bindings = program.body
    .flatMap((statement) => bindingSites(statement))
    .map((site) => {
      const shared = references.get(site.name) ?? []

      references.set(site.name, shared)

      return Object.assign(site, { references: shared })
    })
  const walk: Walk = { arrays: [], blocks: [], imports: [], locals: [], parents: new Map(), references }

  for (const statement of program.body) {
    walk.parents.set(statement, program)
    visitNode({ node: statement, scopes: [], walk })
  }

  return {
    ambientModules: ambientModules(program),
    arrays: walk.arrays,
    bindings,
    blocks: walk.blocks,
    imports: walk.imports,
    locals: walk.locals,
    parents: walk.parents,
    program,
  }
}
