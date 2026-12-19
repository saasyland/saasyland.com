import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { childrenOf } from "./ast.ts"

const DOM_ATTRIBUTES = new Set(["alt", "className", "dir", "hidden", "href", "id", "lang", "ref", "sizes", "src", "style", "tabIndex"])

const DOM_ATTRIBUTE_PREFIXES = ["aria-", "data-"]

const CLASS_NAME_SUFFIX = "ClassName"

const CHILDREN = "children"

const PROPS_SUFFIX = "Props"

const COMPONENT_NAME = /^[A-Z]/u

const isHeritage = (name: string): boolean =>
  name.startsWith("ComponentProps") || name === "PropsWithChildren" || name.endsWith("Attributes")

const nameOf = (node: ESTree.Node): string => {
  if (node.type === "Identifier") {
    return node.name
  }

  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value
  }

  if (node.type === "TSQualifiedName") {
    return nameOf(node.right)
  }

  return node.type === "MemberExpression" ? nameOf(node.property) : ""
}

const hasHeritage = (node: ESTree.Node): boolean =>
  ((node.type === "TSTypeReference" || node.type === "TSInterfaceHeritage") &&
    isHeritage(nameOf("typeName" in node ? node.typeName : node.expression))) ||
  childrenOf(node).some((child) => hasHeritage(child))

const isDomAttribute = (member: ESTree.TSPropertySignature): boolean => {
  if (member.computed) {
    return false
  }

  const name = nameOf(member.key)
  if (name === CHILDREN) {
    return member.typeAnnotation?.typeAnnotation.type !== "TSFunctionType"
  }

  return DOM_ATTRIBUTES.has(name) || name.endsWith(CLASS_NAME_SUFFIX) || DOM_ATTRIBUTE_PREFIXES.some((prefix) => name.startsWith(prefix))
}

const literalsOf = (node: ESTree.Node): ESTree.TSTypeLiteral[] => {
  if (node.type === "TSTypeLiteral") {
    return [node]
  }

  return node.type === "TSIntersectionType" ? node.types.flatMap((type) => literalsOf(type)) : []
}

const componentOf = (fn: ESTree.Node): string => {
  if (fn.type === "FunctionDeclaration" && fn.id !== null) {
    return fn.id.name
  }

  return fn.parent?.type === "VariableDeclarator" ? nameOf(fn.parent.id) : ""
}

const annotationOf = (parameter: ESTree.ParamPattern): ESTree.TSType[] => {
  if (parameter.type !== "ObjectPattern" && parameter.type !== "Identifier") {
    return []
  }

  return parameter.typeAnnotation ? [parameter.typeAnnotation.typeAnnotation] : []
}

const annotationsOf = (fn: ESTree.ArrowFunctionExpression | ESTree.Function): ESTree.TSType[] =>
  fn.params.slice(0, 1).flatMap((parameter) => annotationOf(parameter))

const isPending = (option: unknown): boolean =>
  typeof option === "object" && option !== null && "pending" in option && option.pending === true

export const noHandTypedDomProps = defineRule({
  create: (context) => {
    const pending = context.options.some((option) => isPending(option))
    const handTyped: ESTree.TSPropertySignature[] = []

    const check = (members: readonly ESTree.TSSignature[]): void => {
      handTyped.push(...members.filter((member) => member.type === "TSPropertySignature").filter((member) => isDomAttribute(member)))
    }

    const checkParameter = (fn: ESTree.ArrowFunctionExpression | ESTree.Function): void => {
      if (COMPONENT_NAME.test(componentOf(fn))) {
        check(
          annotationsOf(fn)
            .filter((annotation) => !hasHeritage(annotation))
            .flatMap((annotation) => literalsOf(annotation))
            .flatMap((literal) => literal.members),
        )
      }
    }

    return {
      ArrowFunctionExpression: checkParameter,
      FunctionDeclaration: checkParameter,

      "Program:exit": (program) => {
        if (pending && handTyped.length === 0) {
          context.report({ messageId: "stale", node: program })
        }

        for (const member of pending ? [] : handTyped) {
          context.report({ data: { name: nameOf(member.key) }, messageId: "handTyped", node: member.key })
        }
      },

      TSInterfaceDeclaration: (node) => {
        if (node.id.name.endsWith(PROPS_SUFFIX) && !node.extends.some((heritage) => hasHeritage(heritage))) {
          check(node.body.body)
        }
      },

      TSTypeAliasDeclaration: (node) => {
        if (node.id.name.endsWith(PROPS_SUFFIX) && !hasHeritage(node.typeAnnotation)) {
          check(literalsOf(node.typeAnnotation).flatMap((literal) => literal.members))
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A component that takes children, a class or a DOM attribute types its props from the element or component it renders.",
    },
    messages: {
      handTyped:
        'Type {{name}} from the element or component this renders, with ComponentProps<"div"> or ComponentProps<typeof Button> and Omit where an own prop takes a DOM name, and spread the rest onto it: react.dev/learn/typescript#typing-component-props',
      stale:
        "This file no longer hand-types a DOM prop. Remove it from HAND_TYPED_PROPS_FILES in src/platform/lint/exception-files.ts, so it cannot take one back unseen.",
    },
    schema: [{ additionalProperties: false, properties: { pending: { type: "boolean" } }, type: "object" }],
    type: "problem",
  },
})
