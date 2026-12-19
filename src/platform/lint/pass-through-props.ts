import { type ESTree, type SourceCode, defineRule } from "vite-plus/lint/plugins"

const COMPONENT_NAME = /^[A-Z]/u

const HOOK_NAME = /^use[A-Z]/u

const OWN_SOURCE = /^(?:~\/|\.{1,2}\/)/u

const VENDORED_SOURCE = "~/src/presentation/components/shadcn/"

const VENDORED_FILES = "src/presentation/components/shadcn/"

const LOCAL_SOURCE = "./"

const TREE_SOURCES = new Set([
  "getCurrentLocale",
  "useFormatter",
  "useLocale",
  "useLocation",
  "useMatches",
  "useNavigate",
  "useNow",
  "useRouter",
  "useRouterState",
  "useTimeZone",
  "useTranslations",
])

const ROUTE_HOOKS = new Set(["useLoaderData", "useMatch", "useParams", "useRouteContext", "useSearch"])

const UI_LOCALE = "locale"

const QUERY_HOOKS = new Set(["useQuery", "useSuspenseQuery"])

const SESSION_QUERY = "getCurrentSessionQuery"

const FUNCTION_VALUES = new Set(["ArrowFunctionExpression", "FunctionExpression"])

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

const isFunctionValue = (node: ESTree.Node): node is FunctionNode => FUNCTION_VALUES.has(node.type)

const lastName = ({ node, sourceCode }: { readonly node: ESTree.Node; readonly sourceCode: SourceCode }): string => {
  const [name = ""] = sourceCode.getText(node).split(".").toReversed()

  return name
}

const innermost = ({ node, sourceCode }: { readonly node: ESTree.Node; readonly sourceCode: SourceCode }): ESTree.Node => {
  if (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    !HOOK_NAME.test(lastName({ node: node.callee, sourceCode }))
  ) {
    return innermost({ node: node.callee.object, sourceCode })
  }

  if (node.type === "ChainExpression" || node.type === "TSNonNullExpression") {
    return innermost({ node: node.expression, sourceCode })
  }

  if (node.type === "MemberExpression") {
    return innermost({ node: node.object, sourceCode })
  }

  if (node.type === "LogicalExpression") {
    return innermost({ node: node.left, sourceCode })
  }

  return node
}

const isConstant = ({ node, sourceCode }: { readonly node: ESTree.Node; readonly sourceCode: SourceCode }): boolean => {
  if (node.type === "Literal") {
    return true
  }

  if (node.type === "UnaryExpression") {
    return isConstant({ node: node.argument, sourceCode })
  }

  if (node.type !== "Identifier") {
    return false
  }

  const variable = sourceCode.getScope(node).references.find((reference) => reference.identifier === node)?.resolved
  const declarator = variable?.defs.at(0)?.node

  return (
    variable?.scope.type === "module" &&
    declarator?.type === "VariableDeclarator" &&
    declarator.parent.type === "VariableDeclaration" &&
    declarator.parent.kind === "const" &&
    declarator.init !== null &&
    isConstant({ node: declarator.init, sourceCode })
  )
}

const componentFunctions = (node: ESTree.Node): readonly FunctionNode[] => {
  if (node.type === "FunctionDeclaration" && node.id && COMPONENT_NAME.test(node.id.name)) {
    return [node]
  }

  if (
    node.type === "VariableDeclarator" &&
    node.id.type === "Identifier" &&
    COMPONENT_NAME.test(node.id.name) &&
    node.init &&
    isFunctionValue(node.init)
  ) {
    return [node.init]
  }

  return []
}

const objectRoot = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "ChainExpression") {
    return objectRoot(node.expression)
  }

  if (node.type === "MemberExpression") {
    return objectRoot(node.object)
  }

  return node
}

export const noPassThroughProps = defineRule({
  create: (context) => {
    const { sourceCode } = context

    const imports = new Map(
      sourceCode.ast.body
        .filter((statement) => statement.type === "ImportDeclaration")
        .flatMap(({ source, specifiers }) => specifiers.map(({ local }) => [local.name, source.value] as const)),
    )

    const isOwnComponent = (name: string): boolean => {
      const source = imports.get(name) ?? LOCAL_SOURCE

      return COMPONENT_NAME.test(name) && OWN_SOURCE.test(source) && !source.startsWith(VENDORED_SOURCE)
    }

    const passesToOwnComponent = (expression: ESTree.Node): boolean => {
      const container = expression.parent
      const attribute = container?.parent

      const element = attribute?.parent
      if (container?.type !== "JSXExpressionContainer" || attribute?.type !== "JSXAttribute" || element?.type !== "JSXOpeningElement") {
        return false
      }

      const [name = ""] = sourceCode.getText(element.name).split(".")

      return isOwnComponent(name)
    }

    const readsUiLocale = ({
      definition,
      expression,
      init,
    }: {
      readonly definition: ESTree.Node
      readonly expression: ESTree.Node
      readonly init: ESTree.Node
    }): boolean =>
      (expression.type === "MemberExpression" && sourceCode.getText(expression.property) === UI_LOCALE) ||
      (definition.parent?.type === "Property" && sourceCode.getText(definition.parent.key) === UI_LOCALE) ||
      lastName({ node: init, sourceCode }) === UI_LOCALE

    const isSuppliedValue = ({
      expression,
      identifier,
    }: {
      readonly expression: ESTree.Node
      readonly identifier: ESTree.Node
    }): boolean => {
      const reference = sourceCode.getScope(identifier).references.find((candidate) => candidate.identifier === identifier)
      const definition = reference?.resolved?.defs.at(0)

      const declarator = definition?.node
      if (!definition || declarator?.type !== "VariableDeclarator" || !declarator.init) {
        return false
      }

      const call = innermost({ node: declarator.init, sourceCode })
      if (call.type !== "CallExpression") {
        return false
      }

      const name = lastName({ node: call.callee, sourceCode })
      if (QUERY_HOOKS.has(name)) {
        return sourceCode.getText(call).includes(SESSION_QUERY)
      }

      return (
        TREE_SOURCES.has(name) ||
        (ROUTE_HOOKS.has(name) && readsUiLocale({ definition: definition.name, expression, init: declarator.init }))
      )
    }

    const isVendoredFile = context.filename.includes(VENDORED_FILES)

    const checkProps = ({ fn, props }: { readonly fn: FunctionNode; readonly props: ESTree.ObjectPattern }): void => {
      const isProp = ({ range }: ESTree.Node): boolean => range[0] >= props.range[0] && range[1] <= props.range[1]
      const primitiveDefaults = new Set(
        props.properties.flatMap((property) => {
          if (
            isVendoredFile &&
            property.type === "Property" &&
            property.value.type === "AssignmentPattern" &&
            property.value.left.type === "Identifier" &&
            isConstant({ node: property.value.right, sourceCode })
          ) {
            return [property.value.left.name]
          }

          return []
        }),
      )
      for (const variable of sourceCode.getDeclaredVariables(fn)) {
        const prop = variable.identifiers.find((identifier) => isProp(identifier))

        const uses = variable.references.filter(({ identifier }) => !variable.identifiers.includes(identifier))
        if (
          prop &&
          !primitiveDefaults.has(variable.name) &&
          uses.length > 0 &&
          uses.every(({ identifier }) => passesToOwnComponent(identifier))
        ) {
          context.report({ data: { name: variable.name }, messageId: "passThrough", node: prop })
        }
      }
    }

    const checkComponent = (node: ESTree.Node): void => {
      for (const fn of componentFunctions(node)) {
        const [props] = fn.params
        if (props?.type === "ObjectPattern") {
          checkProps({ fn, props })
        }
      }
    }

    return {
      FunctionDeclaration: checkComponent,

      JSXAttribute: (node) => {
        const { value } = node
        if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
          return
        }

        const root = objectRoot(value.expression)
        if (
          root.type === "Identifier" &&
          passesToOwnComponent(value.expression) &&
          isSuppliedValue({ expression: value.expression, identifier: root })
        ) {
          context.report({ data: { name: root.name }, messageId: "hookValue", node })
        }
      },

      VariableDeclarator: checkComponent,
    }
  },

  meta: {
    docs: {
      description: "A component reads what a hook, a loader or an import gives, and takes only props it uses itself.",
    },
    messages: {
      hookValue:
        "{{name}} is the same anywhere in the tree: the reader's locale, translations, formats, the router or the session. Read it where it is needed, with useLocale, useTranslations, useFormatter, the router's hooks or the session query, instead of passing it down as a prop.",
      passThrough:
        "{{name}} only passes through to another of the repository's components. Let that component read it from the hook, loader or import that gives it, or render it as children.",
    },
    type: "suggestion",
  },
})
