import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { localNamesOf } from "./ast.ts"

const ELEMENT_SUFFIX = "Element"

const isElement = (type: ESTree.TSType): boolean =>
  type.type === "TSTypeReference" && type.typeName.type === "Identifier" && type.typeName.name.endsWith(ELEMENT_SUFFIX)

const holdsElement = (type: ESTree.TSType): boolean => {
  if (type.type === "TSUnionType") {
    return (
      type.types.some((member) => isElement(member)) && type.types.every((member) => isElement(member) || member.type === "TSNullKeyword")
    )
  }

  return isElement(type)
}

export const domOnlyRefs = defineRule({
  create: (context) => {
    const names = localNamesOf({ body: context.sourceCode.ast.body, names: ["useRef"], source: "react" })

    return {
      CallExpression: (node) => {
        const types = node.typeArguments?.params ?? []

        const isRef = node.callee.type === "Identifier" && names.has(node.callee.name)
        if (isRef && !types.some((type) => holdsElement(type))) {
          context.report({ messageId: "value", node: node.callee })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A component's ref holds a DOM element, typed as that element.",
    },
    messages: {
      value:
        "Type this ref as the DOM element it holds. A value that only event handlers read lives in a src/hooks/use-*.ts hook, and a value the screen shows is state or is computed during render: react.dev/learn/referencing-values-with-refs",
    },
    type: "problem",
  },
})
