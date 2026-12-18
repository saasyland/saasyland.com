import type { ESTree } from "vite/rolldown/utils"

import {
  BINDING_KIND,
  DEFAULT_EXPORT,
  type ModuleBinding,
  isIntrinsicElement,
  nameOf,
  resolveSourceFile,
} from "~/src/platform/features/module-bindings"
import {
  type IndexedModule,
  type Located,
  type Project,
  TYPE_DECLARATIONS,
  WHOLE_KEY,
  cooked,
  definitionOf,
  descendants,
  indexOf,
  joined,
  optionsOf,
  propertyName,
  propertyOf,
  referencesOf,
  shapesOf,
  stringsOf,
  unwrapped,
  valueOf,
} from "~/src/platform/translations/source-values"

export const KEY_SEPARATOR = "."

export const TRANSLATOR_METHOD = { CALL: "call", HAS: "has", MARKUP: "markup", RAW: "raw", RICH: "rich" } as const

export type TranslatorMethod = (typeof TRANSLATOR_METHOD)[keyof typeof TRANSLATOR_METHOD]

export interface RenderedElement {
  readonly classes: readonly string[]
  readonly name: string
}

export type RenderChain = readonly RenderedElement[]

export interface ComponentReference {
  readonly file: string
  readonly name: string
}

export interface KeyRead {
  readonly chains: readonly RenderChain[]
  readonly file: string
  readonly line: number
  readonly method: TranslatorMethod
  readonly owner: string
  readonly parts: readonly string[]
}

export interface TranslationUsage {
  readonly declared: Set<string>
  readonly given: ReadonlyMap<string, ReadonlySet<string>>
  readonly components: ReadonlyMap<string, ReadonlyMap<string, readonly ComponentReference[]>>
  readonly own: ReadonlyMap<string, ReadonlySet<string>>
  readonly reads: readonly KeyRead[]
}

interface OpeningElement {
  readonly file: string
  readonly opening: ESTree.JSXOpeningElement
}

interface ChainWalk {
  readonly project: Project
  readonly seen: ReadonlySet<ESTree.Node>
}

interface FactoryCall {
  readonly call: ESTree.CallExpression
  readonly factory: string
}

interface TranslatorCall {
  readonly call?: ESTree.CallExpression
  readonly method: TranslatorMethod
}

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

type LocatedFunction = Located & { readonly node: FunctionNode }

type ImportBinding = Extract<ModuleBinding, { readonly kind: typeof BINDING_KIND.IMPORT }>

const FACTORY = { CREATE: "createTranslator", USE: "useTranslations" } as const
const FACTORIES: ReadonlySet<string> = new Set(Object.values(FACTORY))
const TRANSLATOR_SOURCES: ReadonlySet<string> = new Set(["use-intl", "use-intl/react"])
const METHODS: ReadonlyMap<string, TranslatorMethod> = new Map(
  Object.values(TRANSLATOR_METHOD)
    .filter((method) => method !== TRANSLATOR_METHOD.CALL)
    .map((method) => [method, method]),
)
const OPTION = { MESSAGES: "messages", NAMESPACE: "namespace" } as const
const NAMESPACE_LOADER = "loadNamespace"
const MESSAGE_PROPERTY = "message"
const NAME = /^[\w.-]+$/u
const LINE_BREAK = "\n"
const FUNCTIONS: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"])
const ESCAPED: TranslatorCall = { method: TRANSLATOR_METHOD.CALL }
const CHILDREN = "children"
const CLASS_NAME = "className"
const WHITESPACE = /\s+/u
const WRAPPERS: ReadonlySet<string> = new Set([
  "ChainExpression",
  "JSXExpressionContainer",
  "JSXFragment",
  "LogicalExpression",
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
])
const NOT_TEXT: ReadonlySet<string> = new Set(["JSXClosingElement", "JSXOpeningElement"])
const RENDERED: RenderChain[] = [[]]
const COMPONENT_NAME = /^[A-Z][a-z]/u
const TYPE_IMPORT = "type"
const TOP_LEVEL_WRAPPERS: ReadonlySet<string> = new Set(["ExportDefaultDeclaration", "ExportNamedDeclaration", "VariableDeclaration"])

const isNamespaceLoad = (node: ESTree.Node): node is ESTree.CallExpression =>
  node.type === "CallExpression" && node.callee.type === "Identifier" && node.callee.name === NAMESPACE_LOADER

const loadedNamespaces = ({ messages, project }: { readonly messages: Located; readonly project: Project }): string[] =>
  valueOf({ located: messages, project, seen: new Set() })
    .flatMap(({ file, node }) => (isNamespaceLoad(node) ? optionsOf({ call: node, file, project }) : []))
    .flatMap((options) => propertyOf({ located: options, name: OPTION.NAMESPACE }))
    .flatMap((namespace) => stringsOf({ located: namespace, project }))

const namespacesOf = ({
  factoryCall: { call, factory },
  file,
  project,
}: {
  readonly factoryCall: FactoryCall
  readonly file: string
  readonly project: Project
}): string[] => {
  const options = optionsOf({ call, file, project })

  if (factory === FACTORY.USE) {
    return call.arguments.length === 0 ? [""] : options.flatMap((option) => stringsOf({ located: option, project }))
  }

  const namespaces = options.flatMap((option) => propertyOf({ located: option, name: OPTION.NAMESPACE }))

  if (namespaces.length > 0) {
    return namespaces.flatMap((namespace) => stringsOf({ located: namespace, project }))
  }

  return options
    .flatMap((option) => propertyOf({ located: option, name: OPTION.MESSAGES }))
    .flatMap((messages) => loadedNamespaces({ messages, project }))
}

const factoryCalls = (indexed: IndexedModule): FactoryCall[] =>
  indexed.module.bindings.flatMap((binding) => {
    const [factory = ""] = binding.path
    const isFactory = binding.kind === BINDING_KIND.IMPORT && TRANSLATOR_SOURCES.has(binding.source) && FACTORIES.has(factory)

    return (isFactory ? binding.references : []).flatMap((reference) => {
      const call = indexed.module.parents.get(reference)

      return call?.type === "CallExpression" && call.callee === reference ? [{ call, factory }] : []
    })
  })

const outermost = ({ indexed, node }: { readonly indexed: IndexedModule; readonly node: ESTree.Node }): ESTree.Node => {
  const parent = indexed.module.parents.get(node)

  return parent !== undefined && unwrapped(parent) === unwrapped(node) ? outermost({ indexed, node: parent }) : node
}

const callAt = ({ indexed, reference }: { readonly indexed: IndexedModule; readonly reference: ESTree.Node }): TranslatorCall => {
  const parent = indexed.module.parents.get(reference)

  if (parent?.type === "CallExpression" && parent.callee === reference) {
    return { call: parent, method: TRANSLATOR_METHOD.CALL }
  }

  if (parent?.type !== "MemberExpression" || parent.property.type !== "Identifier") {
    return ESCAPED
  }

  const method = METHODS.get(parent.property.name)
  const call = indexed.module.parents.get(parent)

  return method !== undefined && call?.type === "CallExpression" && call.callee === parent ? { call, method } : ESCAPED
}

const translatorCalls = ({
  factory,
  indexed,
}: {
  readonly factory: ESTree.CallExpression
  readonly indexed: IndexedModule
}): TranslatorCall[] => {
  const translator = outermost({ indexed, node: factory })
  const parent = indexed.module.parents.get(translator)

  if (parent?.type === "CallExpression" && parent.callee === translator) {
    return [{ call: parent, method: TRANSLATOR_METHOD.CALL }]
  }

  if (parent?.type !== "VariableDeclarator" || parent.id.type !== "Identifier") {
    return []
  }

  return referencesOf({ declaration: parent, indexedModule: indexed })
    .filter((reference) => indexed.module.parents.get(reference)?.type !== "ArrayExpression")
    .map((reference) => callAt({ indexed, reference }))
}

const elementName = (name: ESTree.JSXElementName): string => (name.type === "JSXIdentifier" ? name.name : "")

const attributeName = (attribute: ESTree.JSXAttributeItem): string =>
  attribute.type === "JSXAttribute" && attribute.name.type === "JSXIdentifier" ? attribute.name.name : ""

const classTexts = ({
  file,
  node,
  project,
}: {
  readonly file: string
  readonly node: ESTree.Node
  readonly project: Project
}): string[] => {
  if (node.type === "Literal" && typeof node.value === "string") {
    return [node.value]
  }

  if (node.type === "TemplateElement") {
    return [cooked(node)]
  }

  return node.type === "Identifier" || node.type === "MemberExpression" ? stringsOf({ located: { file, node }, project }) : []
}

const classesOf = ({
  file,
  opening,
  project,
}: {
  readonly file: string
  readonly opening: ESTree.JSXOpeningElement
  readonly project: Project
}): string[] => {
  const texts: string[] = []

  for (const attribute of opening.attributes.filter((candidate) => attributeName(candidate) === CLASS_NAME)) {
    descendants({
      enter: (node) => {
        texts.push(...classTexts({ file, node, project }))

        return true
      },

      node: attribute,
    })
  }

  return texts.flatMap((text) => text.split(WHITESPACE)).filter((token) => token.length > 0)
}

const componentsOf = ({
  located: { file, node },
  project,
}: {
  readonly located: Located
  readonly project: Project
}): LocatedFunction[] => {
  const declaration = indexOf({ file, project }).targets.get(node)?.declaration
  const values =
    declaration?.type === "FunctionDeclaration" ? [{ file, node: declaration }] : definitionOf({ located: { file, node }, project })

  return values.flatMap((value) => {
    const component = unwrapped(value.node)

    return isFunction(component) ? [{ file: value.file, node: component }] : []
  })
}

const propReferences = ({
  locatedFunction: { file, node },
  project,
  prop,
}: {
  readonly locatedFunction: LocatedFunction
  readonly project: Project
  readonly prop: string
}): Located[] => {
  const [props] = node.params
  const indexed = indexOf({ file, project })

  return (props?.type === "ObjectPattern" ? props.properties : [])
    .filter((property) => property.type === "Property" && !property.computed && propertyName(property.key) === prop)
    .flatMap((property) => referencesOf({ declaration: property, indexedModule: indexed }))
    .map((reference) => ({ file, node: reference }))
}

const passedProp = ({
  file,
  opening,
  project,
  prop,
}: OpeningElement & {
  readonly project: Project
  readonly prop: string
}): Located[] =>
  componentsOf({ located: { file, node: opening.name }, project }).flatMap((component) =>
    propReferences({ locatedFunction: component, project, prop }),
  )

const around = ({ inner, outer }: { readonly inner: readonly RenderChain[]; readonly outer: readonly RenderChain[] }): RenderChain[] =>
  inner.flatMap((within) => outer.map((beyond) => [...within, ...beyond]))

const elementChains = ({
  element,
  file,
  walk,
}: {
  readonly element: ESTree.JSXElement
  readonly file: string
  readonly walk: ChainWalk
}): RenderChain[] => {
  const { openingElement: opening } = element
  const own: RenderedElement = { classes: classesOf({ file, opening, project: walk.project }), name: elementName(opening.name) }
  const children = isIntrinsicElement(own.name) ? [] : passedProp({ file, opening, project: walk.project, prop: CHILDREN })
  const inner = children.length > 0 ? children.flatMap((child) => chainsOf({ chainWalk: walk, located: child })) : RENDERED

  return around({ inner: around({ inner, outer: [[own]] }), outer: chainsOf({ chainWalk: walk, located: { file, node: element } }) })
}

const attributeChains = ({
  attribute,
  file,
  walk,
}: {
  readonly attribute: ESTree.JSXAttribute
  readonly file: string
  readonly walk: ChainWalk
}): RenderChain[] => {
  const { parents } = indexOf({ file, project: walk.project }).module
  const opening = parents.get(attribute)
  const [element] = opening?.type === "JSXOpeningElement" && !isIntrinsicElement(elementName(opening.name)) ? [parents.get(opening)] : []

  if (opening?.type !== "JSXOpeningElement" || element === undefined) {
    return []
  }

  const references = passedProp({ file, opening, project: walk.project, prop: attributeName(attribute) })

  if (references.length === 0) {
    return RENDERED
  }

  return around({
    inner: references.flatMap((reference) => chainsOf({ chainWalk: walk, located: reference })),
    outer: chainsOf({ chainWalk: walk, located: { file, node: element } }),
  })
}

const isText = ({ node, parent }: { readonly node: ESTree.Node; readonly parent: ESTree.Node }): boolean =>
  !NOT_TEXT.has(parent.type) && (parent.type !== "ConditionalExpression" || parent.test !== node)

const chainsOf = ({
  chainWalk: { project, seen },
  located: { file, node },
}: {
  readonly chainWalk: ChainWalk
  readonly located: Located
}): RenderChain[] => {
  const indexed = indexOf({ file, project })
  const parent = indexed.module.parents.get(node)

  if (parent === undefined || isFunction(parent)) {
    return RENDERED
  }

  if (seen.has(node) || !isText({ node, parent })) {
    return []
  }

  const walk = { project, seen: new Set([...seen, node]) }

  if (WRAPPERS.has(parent.type) || parent.type === "ConditionalExpression") {
    return chainsOf({ chainWalk: walk, located: { file, node: parent } })
  }

  if (parent.type === "JSXElement") {
    return elementChains({ element: parent, file, walk })
  }

  if (parent.type === "JSXAttribute") {
    return attributeChains({ attribute: parent, file, walk })
  }

  if (parent.type === "VariableDeclarator" && parent.init === node) {
    return referencesOf({ declaration: parent, indexedModule: indexed }).flatMap((reference) =>
      chainsOf({ chainWalk: walk, located: { file, node: reference } }),
    )
  }

  return RENDERED
}

const lineAt = ({ offset, source }: { readonly offset: number; readonly source: string }): number =>
  source.slice(0, offset).split(LINE_BREAK).length

const readsOf = ({
  factory,
  indexed,
  project,
}: {
  readonly factory: FactoryCall
  readonly indexed: IndexedModule
  readonly project: Project
}): KeyRead[] => {
  const namespaces = namespacesOf({ factoryCall: factory, file: indexed.file, project })

  return translatorCalls({ factory: factory.call, indexed }).flatMap(({ call = factory.call, method }) => {
    const [argument] = call === factory.call ? [] : call.arguments
    const shapes = argument ? shapesOf({ located: { file: indexed.file, node: argument }, project }) : [WHOLE_KEY]
    const line = lineAt({ offset: call.start, source: indexed.source })
    const chains = chainsOf({ chainWalk: { project, seen: new Set() }, located: { file: indexed.file, node: call } })
    const owner = ownerOf({ indexed, node: call })

    return namespaces.flatMap((namespace) =>
      shapes.map((shape) => ({
        chains,
        file: indexed.file,
        line,
        method,
        owner,
        parts: namespace.length > 0 ? joined({ left: [`${namespace}${KEY_SEPARATOR}`], right: shape }) : shape,
      })),
    )
  })
}

const isFunction = (node: ESTree.Node): node is FunctionNode => FUNCTIONS.has(node.type)

const addNames = ({ names, values }: { readonly names: Set<string>; readonly values: readonly string[] }): void => {
  for (const value of values.filter((candidate) => NAME.test(candidate))) {
    names.add(value)
  }
}

const literalNames = ({
  entersFunctions,
  names,
  node,
}: {
  readonly entersFunctions: boolean
  readonly names: Set<string>
  readonly node: ESTree.Node
}): void => {
  descendants({
    enter: (child) => {
      if (child.type === "Literal" && typeof child.value === "string") {
        addNames({ names, values: [child.value] })
      }

      if (child.type === "TemplateLiteral" && child.expressions.length === 0) {
        addNames({ names, values: child.quasis.map((quasi) => cooked(quasi)) })
      }

      if (child.type === "Property" && !child.computed) {
        addNames({ names, values: [propertyName(child.key)] })
      }

      return entersFunctions || !isFunction(child)
    },

    node,
  })
}

const declarationsOf = (statement: ESTree.Node): ESTree.Node[] => {
  if (statement.type === "ExportNamedDeclaration") {
    return statement.declaration === null ? [] : declarationsOf(statement.declaration)
  }

  if (statement.type === "VariableDeclaration") {
    return statement.declarations.flatMap(({ init }) => (init === null || isFunction(unwrapped(init)) ? [] : [init]))
  }

  return TYPE_DECLARATIONS.has(statement.type) ? [statement] : []
}

const declaredNames = ({ indexed, names }: { readonly indexed: IndexedModule; readonly names: Set<string> }): void => {
  for (const declaration of indexed.module.program.body.flatMap((statement) => declarationsOf(statement))) {
    literalNames({ entersFunctions: false, names, node: declaration })
  }
}

const messageNames = ({
  indexed,
  names,
  project,
}: {
  readonly indexed: IndexedModule
  readonly names: Set<string>
  readonly project: Project
}): void => {
  descendants({
    enter: (node) => {
      if (node.type === "Property" && !node.computed && propertyName(node.key) === MESSAGE_PROPERTY) {
        addNames({ names, values: stringsOf({ located: { file: indexed.file, node: node.value }, project }) })
      }

      return true
    },

    node: indexed.module.program,
  })
}

const attributeNames = ({
  element,
  file,
  project,
}: {
  readonly element: ESTree.JSXOpeningElement
  readonly file: string
  readonly project: Project
}): string[] =>
  element.attributes
    .flatMap((attribute) => (attribute.type === "JSXAttribute" && attribute.value !== null ? [attribute.value] : []))
    .flatMap((value) => (value.type === "JSXExpressionContainer" ? [value.expression] : [value]))
    .flatMap((expression) => stringsOf({ located: { file, node: expression }, project }))

const elementNames = ({
  binding,
  indexed,
  project,
}: {
  readonly binding: ImportBinding
  readonly indexed: IndexedModule
  readonly project: Project
}): string[] =>
  binding.references.flatMap((reference) => {
    const element = indexed.module.parents.get(reference)

    if (element?.type !== "JSXOpeningElement" || element.name !== reference) {
      return []
    }

    return attributeNames({ element, file: indexed.file, project })
  })

const givenNames = ({
  given,
  indexed,
  project,
}: {
  readonly given: Map<string, Set<string>>
  readonly indexed: IndexedModule
  readonly project: Project
}): void => {
  for (const binding of indexed.module.bindings) {
    const names = binding.kind === BINDING_KIND.IMPORT ? elementNames({ binding, indexed, project }) : []
    const origin =
      names.length > 0 && "source" in binding && resolveSourceFile({ files: project.files, from: indexed.file, specifier: binding.source })

    if (typeof origin === "string") {
      const known = given.get(origin) ?? new Set<string>()

      addNames({ names: known, values: names })
      given.set(origin, known)
    }
  }
}

const isValueImport = ({ declaration, statement }: ImportBinding): boolean =>
  statement.importKind !== TYPE_IMPORT && (declaration.type !== "ImportSpecifier" || declaration.importKind !== TYPE_IMPORT)

const isTopLevel = ({ indexed, node }: { readonly indexed: IndexedModule; readonly node: ESTree.Node }): boolean => {
  const parent = indexed.module.parents.get(node)

  if (parent?.type === "Program") {
    return true
  }

  return parent !== undefined && TOP_LEVEL_WRAPPERS.has(parent.type) && isTopLevel({ indexed, node: parent })
}

const declaredName = (node: ESTree.Node): string[] => {
  if (node.type === "VariableDeclarator") {
    return node.id.type === "Identifier" ? [node.id.name] : []
  }

  if (node.type === "FunctionDeclaration") {
    return node.id === null ? [] : [node.id.name]
  }

  return node.type === "ExportDefaultDeclaration" ? [DEFAULT_EXPORT] : []
}

const ownerOf = ({ indexed, node }: { readonly indexed: IndexedModule; readonly node: ESTree.Node }): string => {
  const parent = indexed.module.parents.get(node)
  const [name = ""] = isTopLevel({ indexed, node }) ? declaredName(node) : []

  return name.length > 0 || parent === undefined ? name : ownerOf({ indexed, node: parent })
}

const importedComponent = ({
  binding,
  indexed,
  project,
}: {
  readonly binding: ModuleBinding
  readonly indexed: IndexedModule
  readonly project: Project
}): ComponentReference[] => {
  if (binding.kind !== BINDING_KIND.IMPORT) {
    return [{ file: indexed.file, name: binding.name }]
  }

  if (!isValueImport(binding) || !COMPONENT_NAME.test(binding.name)) {
    return []
  }

  const [name = ""] = binding.path
  const file = resolveSourceFile({ files: project.files, from: indexed.file, specifier: binding.source })

  return file !== undefined && name.length > 0 ? [{ file, name }] : []
}

const reexportedComponents = ({
  indexed,
  project,
}: {
  readonly indexed: IndexedModule
  readonly project: Project
}): [string, ComponentReference][] =>
  indexed.module.program.body.flatMap((statement) => {
    if (statement.type !== "ExportNamedDeclaration" || statement.source === null) {
      return []
    }

    const file = resolveSourceFile({ files: project.files, from: indexed.file, specifier: statement.source.value }) ?? ""

    return statement.specifiers
      .filter(({ exported }) => file.length > 0 && COMPONENT_NAME.test(nameOf(exported)))
      .map(({ exported, local }): [string, ComponentReference] => [nameOf(exported), { file, name: nameOf(local) }])
  })

const componentReferences = ({
  indexed,
  project,
}: {
  readonly indexed: IndexedModule
  readonly project: Project
}): Map<string, ComponentReference[]> => {
  const edges = [
    ...indexed.module.bindings.flatMap((binding) =>
      importedComponent({ binding, indexed, project }).flatMap((target) =>
        binding.references.map((reference): [string, ComponentReference] => [ownerOf({ indexed, node: reference }), target]),
      ),
    ),
    ...reexportedComponents({ indexed, project }),
  ]
  const references = new Map<string, ComponentReference[]>()

  for (const [owner, target] of edges) {
    references.set(owner, [...(references.get(owner) ?? []), target])
  }

  return references
}

export const analyzeTranslations = ({
  files,
  read,
}: {
  readonly files: readonly string[]
  readonly read: (file: string) => string
}): TranslationUsage => {
  const project: Project = { files: new Set(files), modules: new Map(), read }
  const declared = new Set<string>()
  const given = new Map<string, Set<string>>()
  const components = new Map<string, ReadonlyMap<string, readonly ComponentReference[]>>()
  const own = new Map<string, Set<string>>()
  const reads: KeyRead[] = []

  for (const file of files) {
    const indexed = indexOf({ file, project })
    const names = new Set<string>()

    literalNames({ entersFunctions: true, names, node: indexed.module.program })
    own.set(file, names)
    declaredNames({ indexed, names: declared })
    messageNames({ indexed, names: declared, project })
    givenNames({ given, indexed, project })
    components.set(file, componentReferences({ indexed, project }))
    reads.push(...factoryCalls(indexed).flatMap((factory) => readsOf({ factory, indexed, project })))
  }

  return { components, declared, given, own, reads }
}
