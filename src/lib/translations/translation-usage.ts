import type { ESTree } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"
import type { Translations } from "~/src/modules/_core/types/translations"

import { isIntrinsicElement, nameOf, resolveSourceFile } from "~/src/lib/features/module-bindings"
import {
  cooked,
  definitionOf,
  descendants,
  indexOf,
  isPromiseAll,
  joined,
  optionsOf,
  propertyName,
  propertyOf,
  referencesOf,
  shapesOf,
  stringsOf,
  unwrapped,
} from "~/src/lib/translations/source-values"

interface ChainWalk {
  readonly project: Translations["project"]
  readonly seen: ReadonlySet<ESTree.Node>
}

interface FactoryCall {
  readonly call: ESTree.CallExpression
  readonly factory: string
}

interface TranslatorCall {
  readonly call?: ESTree.CallExpression
  readonly method: Translations["translatorMethod"]
}

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

type LocatedFunction = Translations["located"] & {
  readonly node: FunctionNode
}

type ImportBinding = Extract<SyntaxTree["binding"], { readonly kind: typeof SYNTAX_TREE.BINDING_KIND.IMPORT }>

const FACTORY = { CACHED: "cachedTranslator", CREATE: "createTranslator", LOAD: "loadTranslator", USE: "useTranslations" } as const
const FACTORIES: ReadonlySet<string> = new Set(Object.values(FACTORY))
const TRANSLATOR_SOURCES: ReadonlySet<string> = new Set(["use-intl", "use-intl/react", "~/src/integrations/use-intl/i18n.messages"])
const METHODS: ReadonlyMap<string, TranslatorCall["method"]> = new Map(
  Object.values(TRANSLATIONS.TRANSLATOR_METHOD)
    .filter((method) => method !== TRANSLATIONS.TRANSLATOR_METHOD.CALL)
    .map((method) => [method, method]),
)
const NAMESPACE_OPTION = "namespace"
const MESSAGE_FILE = /^~\/messages\/[^/]+\/(?<namespace>.+)\.json$/u
const MESSAGE_PROPERTY = "message"
const NAME = /^[\w.-]+$/u
const LINE_BREAK = "\n"
const FUNCTIONS: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"])
const ESCAPED: TranslatorCall = { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL }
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
const RENDERED: Translations["renderChain"][] = [[]]
const COMPONENT_NAME = /^[A-Z][a-z]/u
const TYPE_IMPORT = "type"
const TOP_LEVEL_WRAPPERS: ReadonlySet<string> = new Set(["ExportDefaultDeclaration", "ExportNamedDeclaration", "VariableDeclaration"])

const importedNamespaces = ({ module }: Translations["indexedModule"]): string[] =>
  module.bindings.flatMap((binding) => {
    if (binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT) {
      const { namespace } = MESSAGE_FILE.exec(binding.source)?.groups ?? {}

      return namespace ? [namespace] : []
    }

    return []
  })

const namespacesOf = ({
  factoryCall: { call, factory },
  file,
  project,
}: {
  readonly factoryCall: FactoryCall
  readonly file: string
  readonly project: Translations["project"]
}): string[] => {
  const options = optionsOf({ call, file, project })

  if (factory === FACTORY.USE) {
    return call.arguments.length === 0 ? [""] : options.flatMap((option) => stringsOf({ located: option, project }))
  }

  const namespaces = options.flatMap((option) => propertyOf({ located: option, name: NAMESPACE_OPTION }))

  if (namespaces.length === 0) {
    return importedNamespaces(indexOf({ file, project }))
  }

  return namespaces.flatMap((namespace) => stringsOf({ located: namespace, project }))
}

const factoryCalls = (indexed: Translations["indexedModule"]): FactoryCall[] =>
  indexed.module.bindings.flatMap((binding) => {
    const [factory = ""] = binding.path
    const isFactory = binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT && TRANSLATOR_SOURCES.has(binding.source) && FACTORIES.has(factory)

    return (isFactory ? binding.references : []).flatMap((reference) => {
      const call = indexed.module.parents.get(reference)

      return call?.type === "CallExpression" && call.callee === reference ? [{ call, factory }] : []
    })
  })

const outermost = ({ indexed, node }: { readonly indexed: Translations["indexedModule"]; readonly node: ESTree.Node }): ESTree.Node => {
  const parent = indexed.module.parents.get(node)

  return parent && unwrapped(parent) === unwrapped(node) ? outermost({ indexed, node: parent }) : node
}

const callAt = ({
  indexed,
  reference,
}: {
  readonly indexed: Translations["indexedModule"]
  readonly reference: ESTree.Node
}): TranslatorCall => {
  const parent = indexed.module.parents.get(reference)

  if (parent?.type === "CallExpression" && parent.callee === reference) {
    return { call: parent, method: TRANSLATIONS.TRANSLATOR_METHOD.CALL }
  }

  if (parent?.type === "MemberExpression" && parent.property.type === "Identifier") {
    const method = METHODS.get(parent.property.name)
    const call = indexed.module.parents.get(parent)

    return typeof method === "string" && call?.type === "CallExpression" && call.callee === parent ? { call, method } : ESCAPED
  }

  return ESCAPED
}

const variablesOf = ({
  indexed,
  translator,
}: {
  readonly indexed: Translations["indexedModule"]
  readonly translator: ESTree.Node
}): ESTree.Node[] => {
  const parent = indexed.module.parents.get(translator)

  if (parent?.type === "VariableDeclarator" && parent.id.type === "Identifier") {
    return [parent]
  }

  if (parent?.type !== "ArrayExpression") {
    return []
  }

  const call = indexed.module.parents.get(parent)

  if (call?.type === "CallExpression" && isPromiseAll(call.callee)) {
    const declarator = indexed.module.parents.get(outermost({ indexed, node: call }))
    const variables = declarator?.type === "VariableDeclarator" && declarator.id.type === "ArrayPattern" ? declarator.id.elements : []

    return variables.flatMap((variable, index) => (variable && parent.elements[index] === translator ? [variable] : []))
  }

  return []
}

const translatorCalls = ({
  factory,
  indexed,
}: {
  readonly factory: ESTree.CallExpression
  readonly indexed: Translations["indexedModule"]
}): TranslatorCall[] => {
  const translator = outermost({ indexed, node: factory })
  const parent = indexed.module.parents.get(translator)

  if (parent?.type === "CallExpression" && parent.callee === translator) {
    return [{ call: parent, method: TRANSLATIONS.TRANSLATOR_METHOD.CALL }]
  }

  return variablesOf({ indexed, translator })
    .flatMap((declaration) => referencesOf({ declaration, indexedModule: indexed }))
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
  readonly project: Translations["project"]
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
  readonly project: Translations["project"]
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

  return texts.flatMap((text) => text.split(WHITESPACE)).filter(Boolean)
}

const componentsOf = ({
  located: { file, node },
  project,
}: {
  readonly located: Translations["located"]
  readonly project: Translations["project"]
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
  readonly project: Translations["project"]
  readonly prop: string
}): Translations["located"][] => {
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
}: {
  readonly file: string
  readonly opening: ESTree.JSXOpeningElement
  readonly project: Translations["project"]
  readonly prop: string
}): Translations["located"][] =>
  componentsOf({ located: { file, node: opening.name }, project }).flatMap((component) =>
    propReferences({ locatedFunction: component, project, prop }),
  )

const around = ({
  inner,
  outer,
}: {
  readonly inner: readonly Translations["renderChain"][]
  readonly outer: readonly Translations["renderChain"][]
}): Translations["renderChain"][] => inner.flatMap((within) => outer.map((beyond) => [...within, ...beyond]))

const elementChains = ({
  element,
  file,
  walk,
}: {
  readonly element: ESTree.JSXElement
  readonly file: string
  readonly walk: ChainWalk
}): Translations["renderChain"][] => {
  const opening = element.openingElement
  const own: Translations["renderedElement"] = {
    classes: classesOf({ file, opening, project: walk.project }),
    name: elementName(opening.name),
  }
  const children = isIntrinsicElement(own.name) ? [] : passedProp({ file, opening, project: walk.project, prop: CHILDREN })
  const inner = children.length === 0 ? RENDERED : children.flatMap((child) => chainsOf({ chainWalk: walk, located: child }))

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
}): Translations["renderChain"][] => {
  const { parents } = indexOf({ file, project: walk.project }).module
  const opening = parents.get(attribute)
  const [element] = opening?.type === "JSXOpeningElement" && !isIntrinsicElement(elementName(opening.name)) ? [parents.get(opening)] : []

  if (opening?.type !== "JSXOpeningElement" || !element) {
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
  readonly located: Translations["located"]
}): Translations["renderChain"][] => {
  const indexed = indexOf({ file, project })
  const parent = indexed.module.parents.get(node)

  if (!parent || isFunction(parent)) {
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
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): Translations["keyRead"][] => {
  const namespaces = namespacesOf({ factoryCall: factory, file: indexed.file, project })

  return translatorCalls({ factory: factory.call, indexed }).flatMap(({ call = factory.call, method }) => {
    const [argument] = call === factory.call ? [] : call.arguments
    const shapes = argument ? shapesOf({ located: { file: indexed.file, node: argument }, project }) : [TRANSLATIONS.WHOLE_KEY]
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
        parts: namespace.length === 0 ? shape : joined({ left: [`${namespace}${TRANSLATIONS.KEY_SEPARATOR}`], right: shape }),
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
    return statement.declaration ? declarationsOf(statement.declaration) : []
  }

  if (statement.type === "VariableDeclaration") {
    return statement.declarations.flatMap(({ init }) => (!init || isFunction(unwrapped(init)) ? [] : [init]))
  }

  return SYNTAX_TREE.TYPE_DECLARATIONS.has(statement.type) ? [statement] : []
}

const declaredNames = ({ indexed, names }: { readonly indexed: Translations["indexedModule"]; readonly names: Set<string> }): void => {
  for (const declaration of indexed.module.program.body.flatMap((statement) => declarationsOf(statement))) {
    literalNames({ entersFunctions: false, names, node: declaration })
  }
}

const messageNames = ({
  indexed,
  names,
  project,
}: {
  readonly indexed: Translations["indexedModule"]
  readonly names: Set<string>
  readonly project: Translations["project"]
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
  readonly project: Translations["project"]
}): string[] =>
  element.attributes
    .flatMap((attribute) => (attribute.type === "JSXAttribute" && attribute.value ? [attribute.value] : []))
    .flatMap((value) => (value.type === "JSXExpressionContainer" ? [value.expression] : [value]))
    .flatMap((expression) => stringsOf({ located: { file, node: expression }, project }))

const elementNames = ({
  binding,
  indexed,
  project,
}: {
  readonly binding: ImportBinding
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): string[] =>
  binding.references.flatMap((reference) => {
    const element = indexed.module.parents.get(reference)

    if (element?.type === "JSXOpeningElement" && element.name === reference) {
      return attributeNames({ element, file: indexed.file, project })
    }

    return []
  })

const givenNames = ({
  given,
  indexed,
  project,
}: {
  readonly given: Map<string, Set<string>>
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): void => {
  for (const binding of indexed.module.bindings.filter((candidate) => candidate.kind === SYNTAX_TREE.BINDING_KIND.IMPORT)) {
    const names = elementNames({ binding, indexed, project })
    const origin = resolveSourceFile({ files: project.files, from: indexed.file, specifier: binding.source })

    if (typeof origin === "string") {
      const known = given.get(origin) ?? new Set<string>()

      addNames({ names: known, values: names })
      given.set(origin, known)
    }
  }
}

const isValueImport = ({ declaration, statement }: ImportBinding): boolean =>
  statement.importKind !== TYPE_IMPORT && (declaration.type !== "ImportSpecifier" || declaration.importKind !== TYPE_IMPORT)

const isTopLevel = ({ indexed, node }: { readonly indexed: Translations["indexedModule"]; readonly node: ESTree.Node }): boolean => {
  const parent = indexed.module.parents.get(node)

  if (parent) {
    return parent.type === "Program" || (TOP_LEVEL_WRAPPERS.has(parent.type) && isTopLevel({ indexed, node: parent }))
  }

  return false
}

const declaredName = (node: ESTree.Node): string[] => {
  if (node.type === "VariableDeclarator") {
    return node.id.type === "Identifier" ? [node.id.name] : []
  }

  if (node.type === "FunctionDeclaration") {
    return node.id ? [node.id.name] : []
  }

  return node.type === "ExportDefaultDeclaration" ? [SYNTAX_TREE.DEFAULT_EXPORT] : []
}

const ownerOf = ({ indexed, node }: { readonly indexed: Translations["indexedModule"]; readonly node: ESTree.Node }): string => {
  const parent = indexed.module.parents.get(node)
  const [name] = isTopLevel({ indexed, node }) ? declaredName(node) : []

  if (name) {
    return name
  }

  return parent ? ownerOf({ indexed, node: parent }) : ""
}

const importedComponent = ({
  binding,
  indexed,
  project,
}: {
  readonly binding: SyntaxTree["binding"]
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): Translations["componentReference"][] => {
  if (binding.kind !== SYNTAX_TREE.BINDING_KIND.IMPORT) {
    return [{ file: indexed.file, name: binding.name }]
  }

  if (isValueImport(binding) && COMPONENT_NAME.test(binding.name)) {
    const [name] = binding.path
    const file = resolveSourceFile({ files: project.files, from: indexed.file, specifier: binding.source })

    return file && name ? [{ file, name }] : []
  }

  return []
}

const reexportedComponents = ({
  indexed,
  project,
}: {
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): [string, Translations["componentReference"]][] =>
  indexed.module.program.body.flatMap((statement) => {
    if (statement.type === "ExportNamedDeclaration" && statement.source) {
      const file = resolveSourceFile({ files: project.files, from: indexed.file, specifier: statement.source.value }) ?? ""

      return statement.specifiers
        .filter(({ exported }) => Boolean(file) && COMPONENT_NAME.test(nameOf(exported)))
        .map(({ exported, local }): [string, Translations["componentReference"]] => [nameOf(exported), { file, name: nameOf(local) }])
    }

    return []
  })

const componentReferences = ({
  indexed,
  project,
}: {
  readonly indexed: Translations["indexedModule"]
  readonly project: Translations["project"]
}): Map<string, Translations["componentReference"][]> => {
  const edges = [
    ...indexed.module.bindings.flatMap((binding) =>
      importedComponent({ binding, indexed, project }).flatMap((target) =>
        binding.references.map((reference): [string, Translations["componentReference"]] => [
          ownerOf({ indexed, node: reference }),
          target,
        ]),
      ),
    ),
    ...reexportedComponents({ indexed, project }),
  ]
  const references = new Map<string, Translations["componentReference"][]>()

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
}): Translations["translationUsage"] => {
  const project: Translations["project"] = { files: new Set(files), modules: new Map(), read }
  const declared = new Set<string>()
  const given = new Map<string, Set<string>>()
  const components = new Map<string, ReadonlyMap<string, readonly Translations["componentReference"][]>>()
  const own = new Map<string, Set<string>>()
  const reads: Translations["keyRead"][] = []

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
