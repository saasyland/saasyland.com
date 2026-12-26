import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { nameOf } from "./ast.ts"

const TRANSLATOR = /^t(?:[A-Z]|$)/u

const translatorOf = (callee: ESTree.Node): string => (callee.type === "MemberExpression" ? nameOf(callee.object) : nameOf(callee))

const partsOf = (key: ESTree.Node): readonly ESTree.Node[] => (key.type === "TemplateLiteral" ? key.expressions : [key])

export const noConditionalMessageKey = defineRule({
  create: (context) => ({
    CallExpression: (node) => {
      const [key] = node.arguments
      const isMessage = TRANSLATOR.test(translatorOf(node.callee))

      if (key && isMessage && partsOf(key).some(({ type }) => type === "ConditionalExpression")) {
        context.report({ messageId: "conditional", node: key })
      }
    },
  }),

  meta: {
    docs: {
      description:
        "A ternary chooses between two messages, never between two keys inside one call, so every key is written out where it is read.",
    },
    messages: {
      conditional:
        'Choose between two messages, not between two keys: `isPending ? t("submitting") : t("submit")`. The editor shows the text of a key only when the call names it as a plain string.',
    },
    type: "problem",
  },
})
