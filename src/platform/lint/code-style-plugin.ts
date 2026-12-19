import { type ESTree, type SourceCode, definePlugin, defineRule } from "vite-plus/lint/plugins"

const SHEBANG = "Shebang"

const DIRECTIVE =
  /(?:^[\s*]*(?:@ts-(?:expect-error|ignore|nocheck)|(?:eslint|oxlint)-disable))|\b(?:istanbul|[cv]8|node:coverage)\s+ignore\b/u

export const LINK_COMMENT_WORDS = 6

const TASK_MARKER = /\b(?:FIXME|HACK|TODO|XXX)\b/u

const LINK_COMMENT = new RegExp(String.raw`^(?:[\p{L}\p{N}'’,.:-]+ ){0,${LINK_COMMENT_WORDS}}(?:https://|/docs/)\S+$`, "u")

export const COMMENT_MESSAGES = {
  comment: `Remove this comment, or make it one line that links to where the reason lives, an https:// URL or a /docs/ path after at most ${LINK_COMMENT_WORDS} words. Say the rest in a name, a named constant or a smaller function, and put the reasoning in the commit message, the pull request or the docs.`,
  directive:
    "Remove this directive comment, which switches a check off, and fix the cause the rule, the compiler or the coverage report shows instead.",
} as const

export interface CommentSpan {
  readonly endLine: number
  readonly line: number
  readonly text: string
}

export const commentMessageId = (text: string): keyof typeof COMMENT_MESSAGES => (DIRECTIVE.test(text) ? "directive" : "comment")

const standsAlone = ({ comment, comments }: { readonly comment: CommentSpan; readonly comments: readonly CommentSpan[] }): boolean =>
  comments.every((other) => other === comment || other.endLine < comment.line - 1 || other.line > comment.endLine + 1)

export const isLinkComment = ({
  comment,
  comments,
}: {
  readonly comment: CommentSpan
  readonly comments: readonly CommentSpan[]
}): boolean =>
  comment.line === comment.endLine &&
  commentMessageId(comment.text) === "comment" &&
  !TASK_MARKER.test(comment.text) &&
  LINK_COMMENT.test(comment.text.trim()) &&
  standsAlone({ comment, comments })

export const noComments = defineRule({
  create: (context) => ({
    Program: () => {
      const comments = context.sourceCode
        .getAllComments()
        .filter(({ type }) => type !== SHEBANG)
        .map(({ loc, value }) => ({ endLine: loc.end.line, line: loc.start.line, loc, text: value }))

      for (const comment of comments) {
        if (!isLinkComment({ comment, comments })) {
          context.report({ loc: comment.loc, messageId: commentMessageId(comment.text) })
        }
      }
    },
  }),

  meta: {
    docs: {
      description:
        "Source files carry no comments but a one-line link to where the reason lives: names, the commit message, the pull request and the docs carry the meaning.",
    },
    messages: COMMENT_MESSAGES,
    type: "problem",
  },
})

const spansLines = (node: ESTree.Node): boolean => node.loc.start.line !== node.loc.end.line

export const noMultilineTernary = defineRule({
  create: (context) => ({
    ConditionalExpression: (node) => {
      if (spansLines(node)) {
        context.report({ messageId: "multiline", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "A ternary fits on one line; longer choices are early returns, a pair of && conditions or a small component.",
    },
    messages: {
      multiline:
        'A ternary that spans lines. Keep it on one line, or choose with an early return, a pair of && conditions or a small component; conditional classes use cn("base", { classes: condition }).',
    },
    type: "problem",
  },
})

const isUndefined = (node: ESTree.Node | null): boolean => node?.type === "Identifier" && node.name === "undefined"

const isNull = (node: ESTree.Node): boolean => node.type === "Literal" && node.raw === "null"

const isAbsent = (node: ESTree.Node): boolean => isUndefined(node) || isNull(node)

export const noUndefinedFallback = defineRule({
  create: (context) => ({
    LogicalExpression: (node) => {
      if (node.operator === "??" && isUndefined(node.right)) {
        context.report({ messageId: "fallback", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Nothing turns null into undefined with ?? undefined; the value is validated or parsed instead.",
    },
    messages: {
      fallback:
        "`?? undefined` turns null into undefined by hand. Validate the value with the module's Zod schema first, or read it with a parser that returns undefined, such as searchParam in src/lib/search-params.ts.",
    },
    type: "problem",
  },
})

export const noUndefinedBranch = defineRule({
  create: (context) => ({
    ConditionalExpression: (node) => {
      if (isAbsent(node.consequent) || isAbsent(node.alternate)) {
        context.report({ messageId: "ternary", node })
      }
    },

    ReturnStatement: (node) => {
      if (isUndefined(node.argument)) {
        context.report({ messageId: "return", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "No ternary chooses undefined or null and no function spells out return undefined; the code says what it does instead.",
    },
    messages: {
      return:
        "`return undefined` spells out the default. Return the expression that is already undefined when nothing matches, such as find, a lookup or a Zod parse's data, or end a function that returns nothing with a bare return.",
      ternary:
        "A ternary with an undefined or null branch. Return early from a guard clause, use optional chaining or ?? with a real default, look the value up in a map or with find, render with && in JSX, or give a Vite plugin hook a filter.",
    },
    type: "problem",
  },
})

const ZOD = "zod"

const ZOD_SOURCE = /^zod(?:\/|$)/u

const isZodNamespace = (node: ESTree.ImportDeclaration): boolean => {
  const [specifier, ...others] = node.specifiers

  return node.source.value === ZOD && others.length === 0 && specifier?.type === "ImportNamespaceSpecifier" && specifier.local.name === ZOD
}

export const zodNamespaceImport = defineRule({
  create: (context) => ({
    ImportDeclaration: (node) => {
      if (ZOD_SOURCE.test(node.source.value) && !isZodNamespace(node)) {
        context.report({ messageId: "import", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Zod is imported one way, as the namespace zod from the package root, the form Zod 4's documentation shows.",
    },
    messages: {
      import:
        'Import Zod as `import * as zod from "zod"`, or `import type * as zod from "zod"` for types only, and read every export through `zod.`.',
    },
    type: "problem",
  },
})

const ROUTE_FACTORIES = new Set(["createFileRoute", "createRootRoute", "createRootRouteWithContext", "createRoute"])

const ROUTE_OPTION_ORDER = [["validateSearch"], ["loaderDeps"], ["context"], ["beforeLoad"], ["loader"], ["head", "headers", "scripts"]]

const ROUTE_OPTION_RANKS = new Map(ROUTE_OPTION_ORDER.flatMap((names, rank) => names.map((name) => [name, rank] as const)))

const isRouteFactory = (node: ESTree.Node): boolean => node.type === "Identifier" && ROUTE_FACTORIES.has(node.name)

const takesRouteOptions = (node: ESTree.CallExpression): boolean =>
  isRouteFactory(node.callee) || (node.callee.type === "CallExpression" && isRouteFactory(node.callee.callee))

export const routeOptionOrder = defineRule({
  create: (context) => ({
    CallExpression: (node) => {
      const [options] = node.arguments
      if (!takesRouteOptions(node) || options?.type !== "ObjectExpression") {
        return
      }

      let latest = { name: "", rank: -1 }
      for (const property of options.properties) {
        if (property.type === "Property" && property.key.type === "Identifier") {
          const { name } = property.key

          const rank = ROUTE_OPTION_RANKS.get(name) ?? latest.rank
          if (rank < latest.rank) {
            context.report({ data: { later: latest.name, option: name }, messageId: "order", node: property })
          }

          if (rank > latest.rank) {
            latest = { name, rank }
          }
        }
      }
    },
  }),

  meta: {
    docs: {
      description:
        "Route options that TanStack Router infers types through come in the order its docs give: validateSearch, loaderDeps, context, beforeLoad, loader, then head, headers and scripts.",
    },
    messages: {
      order:
        "`{{option}}` comes after `{{later}}`, so TypeScript infers `{{later}}` before the types `{{option}}` gives it. Declare validateSearch, loaderDeps, context, beforeLoad and loader in that order, and head, headers and scripts after loader.",
    },
    type: "problem",
  },
})

const BLOCK_STATEMENTS = new Set([
  "BlockStatement",
  "DoWhileStatement",
  "ForInStatement",
  "ForOfStatement",
  "ForStatement",
  "IfStatement",
  "SwitchStatement",
  "TryStatement",
  "WhileStatement",
])

const FUNCTION_VALUES = new Set(["ArrowFunctionExpression", "FunctionExpression"])

type Paragraph = "afterBlock" | "beforeChecked" | "beforeReturn" | "betweenMembers"

interface Neighbours {
  readonly next: ESTree.Node
  readonly previous: ESTree.Node
}

interface Step extends Neighbours {
  readonly following: ESTree.Node | undefined
}

const isFunctionMember = (node: ESTree.Node): boolean => node.type === "Property" && (node.method || FUNCTION_VALUES.has(node.value.type))

const isFunctionPair = ({ next, previous }: Neighbours): boolean => isFunctionMember(previous) || isFunctionMember(next)

const isMultilinePair = ({ next, previous }: Neighbours): boolean => spansLines(previous) || spansLines(next)

export const statementSpacing = defineRule({
  create: (context) => {
    const { sourceCode } = context

    const firstLine = (node: ESTree.Node): number => (sourceCode.getCommentsBefore(node)[0] ?? node).loc.start.line

    const isSeparated = ({ next, previous }: Neighbours): boolean => firstLine(next) - previous.loc.end.line > 1

    const isChecked = ({ following, next }: Step): boolean => {
      if (next.type !== "VariableDeclaration" || following?.type !== "IfStatement" || isSeparated({ next: following, previous: next })) {
        return false
      }

      const [testStart, testEnd] = following.test.range

      return sourceCode
        .getDeclaredVariables(next)
        .some(({ references }) => references.some(({ identifier }) => identifier.range[0] >= testStart && identifier.range[1] <= testEnd))
    }

    const paragraphs: readonly { readonly applies: (step: Step) => boolean; readonly messageId: Paragraph }[] = [
      { applies: ({ previous }) => BLOCK_STATEMENTS.has(previous.type) && spansLines(previous), messageId: "afterBlock" },
      { applies: ({ next }) => next.type === "ReturnStatement", messageId: "beforeReturn" },
      { applies: isChecked, messageId: "beforeChecked" },
    ]

    const separate = ({ messageId, next, previous }: Neighbours & { readonly messageId: Paragraph }): void => {
      const lineEnd = sourceCode.text.indexOf("\n", previous.range[1])

      context.report({ fix: (fixer) => fixer.insertTextBeforeRange([lineEnd, lineEnd], "\n"), messageId, node: next })
    }

    const checkStatements = (statements: readonly ESTree.Node[]): void => {
      for (const [index, next] of statements.entries()) {
        const previous = statements[index - 1]
        if (previous && previous.loc.end.line < next.loc.start.line && !isSeparated({ next, previous })) {
          const step = { following: statements[index + 1], next, previous }

          const paragraph = paragraphs.find(({ applies }) => applies(step))
          if (paragraph) {
            separate({ messageId: paragraph.messageId, next, previous })
          }
        }
      }
    }

    const checkMembers = ({
      members,
      needsParagraph,
    }: {
      readonly members: readonly ESTree.Node[]
      readonly needsParagraph: (pair: Neighbours) => boolean
    }): void => {
      for (const [index, next] of members.entries()) {
        const previous = members[index - 1]
        if (previous) {
          const pair = { next, previous }
          if (needsParagraph(pair) && isMultilinePair(pair) && !isSeparated(pair)) {
            separate({ messageId: "betweenMembers", next, previous })
          }
        }
      }
    }

    return {
      BlockStatement: (node) => {
        checkStatements(node.body)
      },

      ClassBody: (node) => {
        checkMembers({ members: node.body, needsParagraph: () => true })
      },

      ObjectExpression: (node) => {
        checkMembers({ members: node.properties, needsParagraph: isFunctionPair })
      },

      Program: (node) => {
        checkStatements(node.body)
      },

      StaticBlock: (node) => {
        checkStatements(node.body)
      },

      SwitchCase: (node) => {
        checkStatements(node.consequent)
      },
    }
  },

  meta: {
    docs: {
      description:
        "A blank line separates the steps of a function: after a multi-line block, before a return, before a value that the next if checks, and between multi-line methods.",
    },
    fixable: "whitespace",
    messages: {
      afterBlock: "Add a blank line after this multi-line block, so the next step starts its own paragraph.",
      beforeChecked: "Add a blank line before this declaration: it and the if that checks it are one step.",
      beforeReturn: "Add a blank line before this return, so what the function gives back stands apart from how it got there.",
      betweenMembers: "Add a blank line between these members: a multi-line method or function reads as its own paragraph.",
    },
    type: "layout",
  },
})

const POSITIONAL_PARAMETERS = 1

const OWN_SOURCE = /^(?:~\/|\.{1,2}\/|\/)/u

const VENDORED_SOURCE = "~/src/presentation/components/shadcn/"

const PASSES_CONTEXT = new Set(["ArrayExpression", "ObjectExpression", "Property", "SpreadElement"])

const FUNCTION_NODES = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"])

const TYPES_WRITTEN_HERE = new Set(["TSConstructorType", "TSFunctionType"])

const FUNCTION_MEMBERS = new Set(["TSCallSignatureDeclaration", "TSConstructSignatureDeclaration", "TSMethodSignature"])

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

type ContextNode = ESTree.ArrayExpression | ESTree.ObjectExpression | ESTree.ObjectPropertyKind

const isFunctionValue = (node: ESTree.Node): node is FunctionNode => FUNCTION_VALUES.has(node.type)

const unwrapped = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "TSSatisfiesExpression" || node.type === "TSAsExpression") {
    return unwrapped(node.expression)
  }

  return node
}

const takesPositionalArguments = (fn: FunctionNode): boolean =>
  fn.params.filter((param) => param.type !== "Identifier" || param.name !== "this").length > POSITIONAL_PARAMETERS

const isTypeGuard = (fn: FunctionNode): boolean => fn.returnType?.typeAnnotation.type === "TSTypePredicate"

const passesContext = (node: ESTree.Node): node is ContextNode => PASSES_CONTEXT.has(node.type)

const isFunctionNode = (node: ESTree.Node): node is FunctionNode => FUNCTION_NODES.has(node.type)

const isOwnSource = (source: string): boolean => OWN_SOURCE.test(source) && !source.startsWith(VENDORED_SOURCE)

const enclosingFunction = (node: ESTree.Node): FunctionNode | null => {
  const { parent } = node
  if (parent === null || isFunctionNode(parent)) {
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
  readonly allowsOwnSignatures: boolean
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

const fileNames = ({
  allowsOwnSignatures,
  sourceCode,
}: {
  readonly allowsOwnSignatures: boolean
  readonly sourceCode: SourceCode
}): FileNames => {
  const declarations = sourceCode.ast.body.map((statement) => topLevelDeclaration(statement))
  const imports = declarations
    .filter((declaration) => declaration.type === "ImportDeclaration")
    .flatMap(({ source, specifiers }) => specifiers.map(({ local }) => [local.name, source.value] as const))
  const variables = declarations
    .filter((declaration) => declaration.type === "VariableDeclaration")
    .flatMap(({ declarations: declarators }) => declarators.map((declarator) => declaredName(declarator)))

  return {
    allowsOwnSignatures,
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
  !names.allowsOwnSignatures && isOwnSource(names.imports.get(name) ?? "")

const isExternalValue = ({ names, node }: { readonly names: FileNames; readonly node: ESTree.Node }): boolean => {
  const root = rootName(node)
  if (root.type !== "Identifier" && root.type !== "JSXIdentifier") {
    return root.type !== "ThisExpression"
  }

  const source = names.imports.get(root.name)
  if (names.allowsOwnSignatures) {
    return true
  }

  if (source !== undefined) {
    return !isOwnSource(source)
  }

  const reference = names.sourceCode.getScope(root).references.find(({ identifier }) => identifier === root)

  return !names.ownValues.has(root.name) && reference?.resolved?.defs.at(0) === undefined
}

const isExternalCallee = ({ callee, names }: { readonly callee: ESTree.Node; readonly names: FileNames }): boolean => {
  if (callee.type !== "MemberExpression") {
    return isExternalValue({ names, node: callee })
  }

  const root = rootName(callee)

  return root.type !== "Identifier" || !isOwnImport({ name: root.name, names })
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
  if (names.allowsOwnSignatures) {
    return true
  }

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
    return (
      parent.id.typeAnnotation !== undefined &&
      parent.id.typeAnnotation !== null &&
      isExternalType({ names, type: parent.id.typeAnnotation.typeAnnotation })
    )
  }

  if (parent.type !== "PropertyDefinition" || !parent.typeAnnotation) {
    return false
  }

  return isExternalType({ names, type: parent.typeAnnotation.typeAnnotation })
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

  if (parent.type === "TSAsExpression") {
    return names.allowsOwnSignatures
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

const allowsOwnSignatures = (option: unknown): boolean =>
  typeof option === "object" && option !== null && "allowOwnSignatures" in option && option.allowOwnSignatures === true

export const namedArguments = defineRule({
  create: (context) => {
    const names = fileNames({
      allowsOwnSignatures: context.options.some((option) => allowsOwnSignatures(option)),
      sourceCode: context.sourceCode,
    })

    const isPassedToExternal = ({ declaration, name }: { readonly declaration: ESTree.Node; readonly name: ESTree.Node }): boolean =>
      context.sourceCode
        .getDeclaredVariables(declaration)
        .filter(({ identifiers }) => identifiers.some((identifier) => identifier === name))
        .some(({ references }) =>
          references.some(
            ({ identifier }) =>
              identifier !== name &&
              !keepsSignature(identifier) &&
              (names.allowsOwnSignatures || isContextual({ names, node: identifier })),
          ),
        )

    const check = ({ fn, name }: { readonly fn: FunctionNode; readonly name: ESTree.Node }): void => {
      if (takesPositionalArguments(fn) && !isTypeGuard(fn)) {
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
        "Take one object and destructure it, so every call names its arguments: serveImmutableFile({ env, request }). Only a signature that a library, the platform or the language sets stays positional: a function passed to it, a declaration typed with its type, or a method of a class that extends or implements it. A type guard keeps the parameter it narrows.",
    },
    schema: [{ additionalProperties: false, properties: { allowOwnSignatures: { type: "boolean" } }, type: "object" }],
    type: "suggestion",
  },
})

export default definePlugin({
  meta: { name: "code-style" },
  rules: {
    "named-arguments": namedArguments,
    "no-comments": noComments,
    "no-multiline-ternary": noMultilineTernary,
    "no-undefined-branch": noUndefinedBranch,
    "no-undefined-fallback": noUndefinedFallback,
    "route-option-order": routeOptionOrder,
    "statement-spacing": statementSpacing,
    "zod-namespace-import": zodNamespaceImport,
  },
})
