import type { ESTree } from "vite/rolldown/utils"

import {
  BINDING_KIND,
  type SourceModule,
  analyzeModule,
  childNodes,
  nameOf,
  resolveSourceFile,
} from "~/src/platform/features/module-bindings"

interface Target {
  readonly declaration?: ESTree.Node
  readonly path?: readonly string[]
  readonly source?: string
}

export interface IndexedModule {
  readonly file: string
  readonly module: SourceModule
  readonly references: ReadonlyMap<ESTree.Node, readonly ESTree.Node[]>
  readonly source: string
  readonly targets: ReadonlyMap<ESTree.Node, Target>
}

export interface Project {
  readonly files: ReadonlySet<string>
  readonly modules: Map<string, IndexedModule>
  readonly read: (file: string) => string
}

export interface Located {
  readonly file: string
  readonly node: ESTree.Node
}

type Shape = readonly string[]

const PROMISE_ALL = { METHOD: "all", OWNER: "Promise" } as const
const CONSTANT = "const"
export const WHOLE_KEY: Shape = ["", ""]
const LAST = -1
export const TYPE_DECLARATIONS: ReadonlySet<string> = new Set(["TSEnumDeclaration", "TSInterfaceDeclaration", "TSTypeAliasDeclaration"])

export const unwrapped = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "AwaitExpression") {
    return unwrapped(node.argument)
  }

  if (
    node.type === "ParenthesizedExpression" ||
    node.type === "TSAsExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "TSSatisfiesExpression"
  ) {
    return unwrapped(node.expression)
  }

  return node
}

export const descendants = ({ enter, node }: { readonly enter: (child: ESTree.Node) => boolean; readonly node: ESTree.Node }): void => {
  if (enter(node)) {
    for (const [, child] of childNodes(node)) {
      descendants({ enter, node: child })
    }
  }
}

export const referencesOf = ({
  declaration,
  indexedModule: { references },
}: {
  readonly declaration: ESTree.Node
  readonly indexedModule: IndexedModule
}): readonly ESTree.Node[] => references.get(declaration) ?? []

const isType = ({ declaration }: { readonly declaration: ESTree.Node }): number => Number(TYPE_DECLARATIONS.has(declaration.type))

export const indexOf = ({ file, project }: { readonly file: string; readonly project: Project }): IndexedModule => {
  const known = project.modules.get(file)

  if (known !== undefined) {
    return known
  }

  const source = project.read(file)
  const module = analyzeModule({ file, source })
  const targets = new Map<ESTree.Node, Target>()
  const references = new Map<ESTree.Node, readonly ESTree.Node[]>()

  for (const binding of [...module.locals, ...module.bindings].toSorted((left, right) => isType(left) - isType(right))) {
    const target: Target = "source" in binding ? { path: binding.path, source: binding.source } : { declaration: binding.declaration }

    references.set(binding.declaration, binding.references)

    for (const reference of binding.references.filter((node) => !targets.has(node))) {
      targets.set(reference, target)
    }
  }

  const indexed = { file, module, references, source, targets }

  project.modules.set(file, indexed)

  return indexed
}

export const propertyName = (key: ESTree.PropertyKey): string => {
  if (key.type === "Identifier") {
    return key.name
  }

  return key.type === "Literal" && typeof key.value === "string" ? key.value : ""
}

export const propertyOf = ({ located: { file, node }, name }: { readonly located: Located; readonly name: string }): Located[] => {
  if (node.type !== "ObjectExpression") {
    return []
  }

  return node.properties.flatMap((property) =>
    property.type === "Property" && !property.computed && propertyName(property.key) === name ? [{ file, node: property.value }] : [],
  )
}

const isConstant = ({ declarator, indexed }: { readonly declarator: ESTree.Node; readonly indexed: IndexedModule }): boolean => {
  const statement = indexed.module.parents.get(declarator)

  return statement?.type === "VariableDeclaration" && statement.kind === CONSTANT
}

const isPromiseAll = (node: ESTree.Node): boolean =>
  node.type === "MemberExpression" &&
  node.object.type === "Identifier" &&
  node.object.name === PROMISE_ALL.OWNER &&
  node.property.type === "Identifier" &&
  node.property.name === PROMISE_ALL.METHOD

const elementAt = ({ index, located: { file, node } }: { readonly index: number; readonly located: Located }): Located[] => {
  const value = unwrapped(node)

  if (value.type === "CallExpression" && isPromiseAll(value.callee)) {
    return value.arguments.slice(0, 1).flatMap((list) => elementAt({ index, located: { file, node: list } }))
  }

  const elements = value.type === "ArrayExpression" ? value.elements.slice(index, index + 1) : []

  return elements.flatMap((element) => (element === null || element.type === "SpreadElement" ? [] : [{ file, node: element }]))
}

const declaredValue = ({ declaration, indexed }: { readonly declaration: ESTree.Node; readonly indexed: IndexedModule }): Located[] => {
  if (declaration.type === "VariableDeclarator") {
    const isValue = declaration.init !== null && declaration.id.type === "Identifier" && isConstant({ declarator: declaration, indexed })

    return isValue && declaration.init !== null ? [{ file: indexed.file, node: declaration.init }] : []
  }

  const pattern = indexed.module.parents.get(declaration)

  if (pattern?.type !== "ArrayPattern") {
    return []
  }

  const declarator = indexed.module.parents.get(pattern)

  if (declarator?.type !== "VariableDeclarator" || declarator.init === null) {
    return []
  }

  const { init } = declarator
  const indexes = pattern.elements.flatMap((element, index) => (element === declaration ? [index] : []))

  if (!isConstant({ declarator, indexed })) {
    return []
  }

  return indexes.flatMap((index) => elementAt({ index, located: { file: indexed.file, node: init } }))
}

const reexportedValue = ({
  located: { file, node },
  name,
  project,
}: {
  readonly located: Located
  readonly name: string
  readonly project: Project
}): Located[] => {
  if (node.type !== "ExportNamedDeclaration" || node.source === null) {
    return []
  }

  const origin = resolveSourceFile({ files: project.files, from: file, specifier: node.source.value })
  const specifiers = node.specifiers.filter(({ exported }) => nameOf(exported) === name)

  return origin === undefined ? [] : specifiers.flatMap(({ local }) => exportedValue({ file: origin, name: nameOf(local), project }))
}

const exportedValue = ({ file, name, project }: { readonly file: string; readonly name: string; readonly project: Project }): Located[] => {
  const indexed = indexOf({ file, project })
  const local = indexed.module.bindings.find(
    (binding) => binding.kind === BINDING_KIND.LOCAL && binding.name === name && binding.declaration.type === "VariableDeclarator",
  )

  if (local !== undefined) {
    return declaredValue({ declaration: local.declaration, indexed })
  }

  return indexed.module.program.body
    .flatMap((statement) => reexportedValue({ located: { file, node: statement }, name, project }))
    .slice(0, 1)
}

export const definitionOf = ({ located: { file, node }, project }: { readonly located: Located; readonly project: Project }): Located[] => {
  const indexed = indexOf({ file, project })
  const target = indexed.targets.get(node)

  if (target?.declaration !== undefined) {
    return declaredValue({ declaration: target.declaration, indexed })
  }

  const [name] = target?.path ?? []

  if (target?.source === undefined || name === undefined) {
    return []
  }

  const origin = resolveSourceFile({ files: project.files, from: file, specifier: target.source })

  return origin === undefined ? [] : exportedValue({ file: origin, name, project })
}

export const valueOf = ({
  located,
  project,
  seen,
}: {
  readonly located: Located
  readonly project: Project
  readonly seen: Set<ESTree.Node>
}): Located[] => {
  const node = unwrapped(located.node)

  if (seen.has(node)) {
    return []
  }

  seen.add(node)

  if (node.type === "Identifier") {
    return definitionOf({ located: { file: located.file, node }, project }).flatMap((definition) =>
      valueOf({ located: definition, project, seen }),
    )
  }

  if (node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier") {
    const { name } = node.property

    return valueOf({ located: { file: located.file, node: node.object }, project, seen })
      .flatMap((owner) => propertyOf({ located: owner, name }))
      .flatMap((member) => valueOf({ located: member, project, seen }))
  }

  return [{ file: located.file, node }]
}

export const joined = ({ left, right }: { readonly left: Shape; readonly right: Shape }): Shape => [
  ...left.slice(0, LAST),
  `${left.slice(LAST).join("")}${right.slice(0, 1).join("")}`,
  ...right.slice(1),
]

export const cooked = (element: ESTree.TemplateElement): string => element.value.cooked ?? ""

const templateShapes = ({
  located: { file, node },
  project,
  seen,
}: {
  readonly located: Located
  readonly project: Project
  readonly seen: ReadonlySet<ESTree.Node>
}): Shape[] => {
  if (node.type !== "TemplateLiteral") {
    return [WHOLE_KEY]
  }

  const texts = node.quasis.map((quasi) => cooked(quasi))
  const tails = texts.slice(1)
  let shapes: Shape[] = [texts.slice(0, 1)]

  for (const [index, expression] of node.expressions.entries()) {
    const tail = tails.slice(index, index + 1)
    shapes = shapes.flatMap((shape) =>
      shapesOf({ located: { file, node: expression }, project, seen }).map((part) =>
        joined({ left: joined({ left: shape, right: part }), right: tail }),
      ),
    )
  }

  return shapes
}

export const shapesOf = ({
  located,
  project,
  seen = new Set(),
}: {
  readonly located: Located
  readonly project: Project
  readonly seen?: ReadonlySet<ESTree.Node>
}): Shape[] => {
  const [value] = valueOf({ located, project, seen: new Set(seen) })

  if (value === undefined || seen.has(value.node)) {
    return [WHOLE_KEY]
  }

  const { file, node } = value
  const inner = new Set([...seen, node])

  if (node.type === "Literal" && typeof node.value === "string") {
    return [[node.value]]
  }

  if (node.type === "ConditionalExpression") {
    return [node.consequent, node.alternate].flatMap((branch) => shapesOf({ located: { file, node: branch }, project, seen: inner }))
  }

  if (node.type === "LogicalExpression") {
    return [node.left, node.right].flatMap((side) => shapesOf({ located: { file, node: side }, project, seen: inner }))
  }

  return templateShapes({ located: value, project, seen: inner })
}

export const stringsOf = ({ located, project }: { readonly located: Located; readonly project: Project }): string[] => {
  const shapes = shapesOf({ located, project })

  return shapes.every((shape) => shape.length === 1) ? shapes.flat() : []
}

export const optionsOf = ({
  call,
  file,
  project,
}: {
  readonly call: ESTree.CallExpression
  readonly file: string
  readonly project: Project
}): Located[] => call.arguments.slice(0, 1).flatMap((option) => valueOf({ located: { file, node: option }, project, seen: new Set() }))
