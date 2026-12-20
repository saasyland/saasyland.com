import { type Context, type ESTree, type Visitor, definePlugin, defineRule } from "vite-plus/lint/plugins"

import { nameOf } from "./hydration-plugin.ts"
import { isTestTitle } from "./radius-plugin.ts"
import { type ClassToken, TAILWIND_STYLESHEET, classListsIn, classTokensIn, loadTailwindDesign } from "./tailwind-design.ts"

const BACKTICK = "`"
const CLASS_PROP = /class(?:Name)?$/iu
const QUOTE_LENGTH = 1

const design = await loadTailwindDesign(TAILWIND_STYLESHEET)

interface ClassList {
  readonly node: ESTree.Node
  readonly start: number
  readonly tokens: readonly ClassToken[]
}

const isInClassProp = ({ parent }: ESTree.Node): boolean => {
  if (parent?.type === "JSXAttribute") {
    return CLASS_PROP.test(nameOf(parent.name))
  }

  return parent ? isInClassProp(parent) : false
}

const wholeTokens = ({ isFirst, raw, tail }: { readonly isFirst: boolean; readonly raw: string; readonly tail: boolean }): ClassToken[] =>
  classTokensIn(raw).filter(({ index, text }) => (isFirst || index > 0) && (tail || index + text.length < raw.length))

const classListVisitor = ({ check, context }: { readonly check: (list: ClassList) => void; readonly context: Context }): Visitor => ({
  Literal: (node) => {
    if (typeof node.value !== "string" || isTestTitle(node)) {
      return
    }

    for (const tokens of classListsIn(context.sourceCode.getText(node).slice(QUOTE_LENGTH, -QUOTE_LENGTH))) {
      check({ node, start: node.start + QUOTE_LENGTH, tokens })
    }
  },

  TemplateElement: (node) => {
    if (isTestTitle(node)) {
      return
    }

    const { raw } = node.value
    const start = node.start + context.sourceCode.getText(node).indexOf(raw)
    const isFirst = context.sourceCode.text.charAt(start - 1) === BACKTICK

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
        const conflicts = design.conflictsIn(tokens)

        if (conflicts.length === 0 || !(design.isClassList(tokens) || isInClassProp(node))) {
          return
        }

        for (const conflict of conflicts) {
          context.report({ data: { classes: conflict.join(", ") }, messageId: "conflict", node })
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
