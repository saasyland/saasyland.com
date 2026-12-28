import { type Context, type ESTree, type Visitor, definePlugin, defineRule } from "vite-plus/lint/plugins"

import { nameOf } from "../../lib/lint/ast.ts"
import { isTestTitle } from "../../lib/lint/class-text.ts"
import { TAILWINDCSS } from "./tailwindcss.constants.ts"
import { classListsIn, classTokensIn, loadTailwindDesign } from "./tailwindcss.design.ts"
import type { Tailwindcss } from "./tailwindcss.types.ts"

const design = await loadTailwindDesign(TAILWINDCSS.STYLESHEET)

const isInClassProp = ({ parent }: ESTree.Node): boolean => {
  if (parent?.type === "JSXAttribute") {
    return TAILWINDCSS.CLASS.PROP.test(nameOf(parent.name))
  }

  return parent ? isInClassProp(parent) : false
}

const wholeTokens = ({
  isFirst,
  raw,
  tail,
}: {
  readonly isFirst: boolean
  readonly raw: string
  readonly tail: boolean
}): Tailwindcss["classToken"][] =>
  classTokensIn(raw).filter(({ index, text }) => (isFirst || index > 0) && (tail || index + text.length < raw.length))

const classListVisitor = ({
  check,
  context,
}: {
  readonly check: (list: {
    readonly node: ESTree.Node
    readonly start: number
    readonly tokens: readonly Tailwindcss["classToken"][]
  }) => void
  readonly context: Context
}): Visitor => ({
  Literal: (node) => {
    if (typeof node.value !== "string" || isTestTitle(node)) {
      return
    }

    for (const tokens of classListsIn(context.sourceCode.getText(node).slice(TAILWINDCSS.QUOTE_LENGTH, -TAILWINDCSS.QUOTE_LENGTH))) {
      check({ node, start: node.start + TAILWINDCSS.QUOTE_LENGTH, tokens })
    }
  },

  TemplateElement: (node) => {
    if (isTestTitle(node)) {
      return
    }

    const { raw } = node.value
    const start = node.start + context.sourceCode.getText(node).indexOf(raw)
    const isFirst = context.sourceCode.text.charAt(start - 1) === "`"

    check({ node, start, tokens: wholeTokens({ isFirst, raw, tail: node.tail }) })
  },
})

export const canonicalClasses = defineRule({
  create: (context) =>
    classListVisitor({
      check: ({ node, start, tokens }) => {
        for (const { canonical, index, text } of design.fixesIn(tokens)) {
          context.report({
            data: { canonical, text },
            fix: (fixer) => fixer.replaceTextRange([start + index, start + index + text.length], canonical),
            messageId: "canonical",
            node,
          })
        }
      },

      context,
    }),

  meta: {
    docs: {
      description: "A Tailwind class is written in the canonical form that Tailwind gives it.",
    },
    fixable: "code",
    messages: {
      canonical: "Write {{text}} as {{canonical}}, the canonical form Tailwind gives that class.",
    },
    type: "suggestion",
  },
})

export const noConflictingClasses = defineRule({
  create: (context) =>
    classListVisitor({
      check: ({ node, tokens }) => {
        if (design.isClassList(tokens) || isInClassProp(node)) {
          for (const conflict of design.conflictsIn(tokens)) {
            context.report({ data: { classes: conflict.join(", ") }, messageId: "conflict", node })
          }
        }
      },

      context,
    }),

  meta: {
    docs: {
      description: "No two classes of a class list set the same CSS properties under the same conditions.",
    },
    messages: {
      conflict: "{{classes}} set the same CSS properties under the same conditions, so only one of them applies. Keep that one.",
    },
    type: "problem",
  },
})

export default definePlugin({
  meta: { name: "tailwind" },
  rules: { "canonical-classes": canonicalClasses, "no-conflicting-classes": noConflictingClasses },
})
