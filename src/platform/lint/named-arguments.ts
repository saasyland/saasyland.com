import { type ESTree, type SourceCode, defineRule } from "vite-plus/lint/plugins"

import { type FunctionNode, isFunctionNode, isFunctionValue } from "./ast.ts"

const POSITIONAL_PARAMETERS = 1

const PLAYWRIGHT_FIXTURE_RUNNER = "runWith"

const OWN_SOURCE = /^(?:~\/|\.{1,2}\/|\/)/u

const VENDORED_SOURCE = "~/src/presentation/components/shadcn/"

const PASSES_CONTEXT = new Set(["ArrayExpression", "ObjectExpression", "Property", "SpreadElement"])

const TYPES_WRITTEN_HERE = new Set(["TSConstructorType", "TSFunctionType"])

const FUNCTION_MEMBERS = new Set(["TSCallSignatureDeclaration", "TSConstructSignatureDeclaration", "TSMethodSignature"])

type ContextNode = ESTree.ArrayExpression | ESTree.ObjectExpression | ESTree.ObjectPropertyKind

const unwrapped = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "TSSatisfiesExpression" || node.type === "TSAsExpression") {
    return unwrapped(node.expression)
  }

  return node
}

const takesPositionalArguments = (fn: FunctionNode): boolean =>
  fn.params.filter((param) => param.type !== "Identifier" || param.name !== "this").length > POSITIONAL_PARAMETERS

const isPlaywrightFixture = ({ params: [, runner] }: FunctionNode): boolean =>
  runner?.type === "Identifier" && runner.name === PLAYWRIGHT_FIXTURE_RUNNER

const isTypeGuard = (fn: FunctionNode): boolean => fn.returnType?.typeAnnotation.type === "TSTypePredicate"

const passesContext = (node: ESTree.Node): node is ContextNode => PASSES_CONTEXT.has(node.type)

const isOwnSource = (source: string): boolean => OWN_SOURCE.test(source) && !source.startsWith(VENDORED_SOURCE)

const enclosingFunction = (node: ESTree.Node): FunctionNode | null => {
  const { parent } = node
  if (!parent || isFunctionNode(parent)) {
    return parent
  }

  return enclosingFunction(parent)
}

const rootName = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "MemberExpression") {
    return rootName(node.object)
  }

  if (node.type === "TSQualifiedName") {
    return rootName(node.left)
  }

  if (node.type === "JSXMemberExpression") {
    return rootName(node.object)
  }

  return node
}

const topLevelDeclaration = (statement: ESTree.Node): ESTree.Node => {
  if ((statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration") && statement.declaration) {
    return statement.declaration
  }

  return statement
}

const keepsSignature = (identifier: ESTree.Node): boolean => {
  const { parent } = identifier

  return (
    (parent?.type === "CallExpression" && parent.callee === identifier) ||
    parent?.type === "ExportSpecifier" ||
    parent?.type === "TSTypeQuery"
  )
}

interface FileNames {
  readonly imports: ReadonlyMap<string, string>
  readonly ownTypes: ReadonlySet<string>
  readonly ownValues: ReadonlySet<string>
  readonly sourceCode: SourceCode
  readonly typeAliases: ReadonlyMap<string, ESTree.TSType>
}

const OWN_TYPE_DECLARATIONS = new Set(["ClassDeclaration", "TSEnumDeclaration", "TSInterfaceDeclaration"])

const OWN_VALUE_DECLARATIONS = new Set(["ClassDeclaration", "FunctionDeclaration"])

const declaredName = (declaration: ESTree.Node): string => {
  if ("id" in declaration && declaration.id?.type === "Identifier") {
    return declaration.id.name
  }

  return ""
}

const fileNames = (sourceCode: SourceCode): FileNames => {
  const declarations = sourceCode.ast.body.map((statement) => topLevelDeclaration(statement))
  const imports = declarations
    .filter((declaration) => declaration.type === "ImportDeclaration")
    .flatMap(({ source, specifiers }) => specifiers.map(({ local }) => [local.name, source.value] as const))
  const variables = declarations
    .filter((declaration) => declaration.type === "VariableDeclaration")
    .flatMap(({ declarations: declarators }) => declarators.map((declarator) => declaredName(declarator)))

  return {
    imports: new Map(imports),
    ownTypes: new Set(declarations.filter(({ type }) => OWN_TYPE_DECLARATIONS.has(type)).map((declaration) => declaredName(declaration))),
    ownValues: new Set([
      ...variables,
      ...declarations.filter(({ type }) => OWN_VALUE_DECLARATIONS.has(type)).map((declaration) => declaredName(declaration)),
    ]),
    sourceCode,
    typeAliases: new Map(
      declarations
        .filter((declaration) => declaration.type === "TSTypeAliasDeclaration")
        .map(({ id, typeAnnotation }) => [id.name, typeAnnotation] as const),
    ),
  }
}

const isOwnImport = ({ name, names }: { readonly name: string; readonly names: FileNames }): boolean =>
  isOwnSource(names.imports.get(name) ?? "")

const isExternalValue = ({ names, node }: { readonly names: FileNames; readonly node: ESTree.Node }): boolean => {
  const root = rootName(node)
  if (root.type !== "Identifier" && root.type !== "JSXIdentifier") {
    return root.type !== "ThisExpression"
  }

  const source = names.imports.get(root.name)
  if (source !== undefined) {
    return !isOwnSource(source)
  }

  const reference = names.sourceCode.getScope(root).references.find(({ identifier }) => identifier === root)

  return !names.ownValues.has(root.name) && !reference?.resolved?.defs.at(0)
}

const isExternalCallee = ({ callee, names }: { readonly callee: ESTree.Node; readonly names: FileNames }): boolean => {
  if (callee.type === "MemberExpression") {
    const root = rootName(callee)

    return root.type !== "Identifier" || !isOwnImport({ name: root.name, names })
  }

  return isExternalValue({ names, node: callee })
}

const isExternalTypeName = ({ name, names }: { readonly name: string; readonly names: FileNames }): boolean => {
  const alias = names.typeAliases.get(name)
  if (alias) {
    return isExternalType({ names, type: alias })
  }

  return !names.ownTypes.has(name) && !isOwnImport({ name, names })
}

const isExternalReference = ({ names, type }: { readonly names: FileNames; readonly type: ESTree.TSTypeReference }): boolean => {
  const name = names.sourceCode.getText(rootName(type.typeName))
  const typeArguments = type.typeArguments?.params ?? []
  if (isExternalTypeName({ name, names })) {
    return typeArguments.every((argument) => isExternalType({ names, type: argument }))
  }

  return typeArguments.some((argument) => argument.type === "TSTypeReference" && isExternalType({ names, type: argument }))
}

const isExternalType = ({ names, type }: { readonly names: FileNames; readonly type: ESTree.Node }): boolean => {
  if (type.type === "TSTypeLiteral") {
    return !type.members.some((member) => definesFunction(member))
  }

  if (TYPES_WRITTEN_HERE.has(type.type)) {
    return false
  }

  if (type.type === "TSTypeReference") {
    return isExternalReference({ names, type })
  }

  return innerTypes(type).every((inner) => isExternalType({ names, type: inner }))
}

const definesFunction = (member: ESTree.Node): boolean =>
  FUNCTION_MEMBERS.has(member.type) ||
  (member.type === "TSPropertySignature" && TYPES_WRITTEN_HERE.has(member.typeAnnotation?.typeAnnotation.type ?? ""))

const innerTypes = (type: ESTree.Node): readonly ESTree.Node[] => {
  if (type.type === "TSArrayType") {
    return [type.elementType]
  }

  if (type.type === "TSTypeOperator") {
    return [type.typeAnnotation]
  }

  if (type.type === "TSIndexedAccessType") {
    return [type.objectType]
  }

  if (type.type === "TSUnionType" || type.type === "TSIntersectionType") {
    return type.types
  }

  return []
}

const isExternalElement = ({ attribute, names }: { readonly attribute: ESTree.Node | null; readonly names: FileNames }): boolean => {
  if (attribute?.type !== "JSXAttribute" || attribute.parent.type !== "JSXOpeningElement") {
    return false
  }

  const { name } = attribute.parent
  if (name.type === "JSXIdentifier" && name.name.at(0) === name.name.at(0)?.toLowerCase()) {
    return true
  }

  return isExternalValue({ names, node: name })
}

const returnsExternally = ({ fn, names }: { readonly fn: FunctionNode; readonly names: FileNames }): boolean => {
  if (fn.returnType) {
    return isExternalType({ names, type: fn.returnType.typeAnnotation })
  }

  return isContextual({ names, node: fn })
}

const isAnnotatedExternally = ({ names, parent }: { readonly names: FileNames; readonly parent: ESTree.Node }): boolean => {
  if (parent.type === "VariableDeclarator") {
    const { typeAnnotation } = parent.id

    return typeAnnotation ? isExternalType({ names, type: typeAnnotation.typeAnnotation }) : false
  }

  if (parent.type === "PropertyDefinition" && parent.typeAnnotation) {
    return isExternalType({ names, type: parent.typeAnnotation.typeAnnotation })
  }

  return false
}

const isContextual = ({ names, node }: { readonly names: FileNames; readonly node: Exclude<ESTree.Node, ESTree.Program> }): boolean => {
  const { parent } = node
  if (parent.type === "CallExpression" || parent.type === "NewExpression") {
    return parent.callee !== node && isExternalCallee({ callee: parent.callee, names })
  }

  if (parent.type === "AssignmentExpression") {
    return parent.right === node && parent.left.type === "MemberExpression" && isExternalValue({ names, node: parent.left })
  }

  if (parent.type === "JSXExpressionContainer") {
    return isExternalElement({ attribute: parent.parent, names })
  }

  if (parent.type === "TSSatisfiesExpression") {
    return isExternalType({ names, type: parent.typeAnnotation })
  }

  if (parent.type === "ReturnStatement") {
    const fn = enclosingFunction(parent)

    return fn !== null && returnsExternally({ fn, names })
  }

  if (parent.type === "ArrowFunctionExpression") {
    return returnsExternally({ fn: parent, names })
  }

  return (
    parent.type === "ExportDefaultDeclaration" ||
    isAnnotatedExternally({ names, parent }) ||
    (passesContext(parent) && isContextual({ names, node: parent }))
  )
}

const keepsExternalContract = ({ names, owner }: { readonly names: FileNames; readonly owner: ESTree.Class }): boolean => {
  const { implements: implemented = [], superClass } = owner

  return (
    (superClass !== null && isExternalValue({ names, node: superClass })) ||
    implemented.some(({ expression }) => isExternalValue({ names, node: expression }))
  )
}

export const namedArguments = defineRule({
  create: (context) => {
    const names = fileNames(context.sourceCode)

    const isPassedToExternal = ({ declaration, name }: { readonly declaration: ESTree.Node; readonly name: ESTree.Node }): boolean =>
      context.sourceCode
        .getDeclaredVariables(declaration)
        .filter(({ identifiers }) => new Set<ESTree.Node>(identifiers).has(name))
        .some(({ references }) =>
          references.some(
            ({ identifier }) => identifier !== name && !keepsSignature(identifier) && isContextual({ names, node: identifier }),
          ),
        )

    const check = ({ fn, name }: { readonly fn: FunctionNode; readonly name: ESTree.Node }): void => {
      if (takesPositionalArguments(fn) && !isTypeGuard(fn) && !isPlaywrightFixture(fn)) {
        context.report({ messageId: "named", node: name })
      }
    }

    return {
      ArrayExpression: (node) => {
        if (isContextual({ names, node })) {
          return
        }

        for (const element of node.elements) {
          const value = element && unwrapped(element)
          if (value && isFunctionValue(value) && !isContextual({ names, node: value })) {
            check({ fn: value, name: value })
          }
        }
      },

      FunctionDeclaration: (node) => {
        if (node.id && node.body && !isPassedToExternal({ declaration: node, name: node.id })) {
          check({ fn: node, name: node.id })
        }
      },

      MethodDefinition: (node) => {
        const owner = node.parent.parent

        const isClass = owner?.type === "ClassDeclaration" || owner?.type === "ClassExpression"
        if (isClass && node.kind === "method" && !keepsExternalContract({ names, owner })) {
          check({ fn: node.value, name: node.key })
        }
      },

      ObjectExpression: (node) => {
        if (isContextual({ names, node })) {
          return
        }

        for (const property of node.properties.filter((member) => member.type === "Property")) {
          const value = unwrapped(property.value)
          if (isFunctionValue(value) && !isContextual({ names, node: value })) {
            check({ fn: value, name: property.key })
          }
        }
      },

      VariableDeclarator: (node) => {
        const { id, init } = node

        const value = init && unwrapped(init)
        if (
          id.type === "Identifier" &&
          value &&
          isFunctionValue(value) &&
          !isContextual({ names, node: value }) &&
          !isPassedToExternal({ declaration: node, name: id })
        ) {
          check({ fn: value, name: id })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A function with two or more parameters takes one object, so every call names its arguments.",
    },
    messages: {
      named:
        "Take one object and destructure it, so every call names its arguments: withSecurityHeaders({ response, url }). Only a signature that a library, the platform or the language sets stays positional: a function passed to it, a declaration typed with its type, or a method of a class that extends or implements it. A type guard keeps the parameter it narrows.",
    },
    type: "suggestion",
  },
})
