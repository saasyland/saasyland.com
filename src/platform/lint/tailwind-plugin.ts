import { __unstable__loadDesignSystem } from "@tailwindcss/node"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { type ESTree, definePlugin, defineRule } from "vite-plus/lint/plugins"

import { isTestTitle } from "./radius-plugin.ts"

export const TAILWIND_STYLESHEET = "./src/presentation/styles/globals.css"

const ROOT_FONT_SIZE_PX = 16

const stylesheet = join(import.meta.dirname, "../../..", TAILWIND_STYLESHEET)

const design = await __unstable__loadDesignSystem(readFileSync(stylesheet, "utf8"), { base: dirname(stylesheet) })

const canonicalForms = new Map<string, string>()

export const canonicalClass = (token: string): string => {
  const known = canonicalForms.get(token)
  if (known !== undefined) {
    return known
  }

  const [css] = design.candidatesToCss([token])
  const [canonical = token] = typeof css === "string" ? design.canonicalizeCandidates([token], { rem: ROOT_FONT_SIZE_PX }) : []
  canonicalForms.set(token, canonical)

  return canonical
}

export interface ClassFix {
  readonly from: string
  readonly to: string
}

interface ClassToken {
  readonly index: number
  readonly text: string
}

const CLASS_TOKEN = /\S+/gu

const QUOTE_LENGTH = 1

const unquoted = (source: string): string => source.slice(QUOTE_LENGTH, source.length - QUOTE_LENGTH)

const tokensOf = (text: string): ClassToken[] => [...text.matchAll(CLASS_TOKEN)].map(({ 0: token, index }) => ({ index, text: token }))

export const classFixes = (text: string): ClassFix[] =>
  tokensOf(text)
    .map((token) => ({ from: token.text, to: canonicalClass(token.text) }))
    .filter(({ from, to }) => from !== to)

const BACKTICK = "`"

const wholeTokens = ({ isFirst, raw, tail }: { readonly isFirst: boolean; readonly raw: string; readonly tail: boolean }): ClassToken[] =>
  tokensOf(raw).filter(({ index, text }) => (isFirst || index > 0) && (tail || index + text.length < raw.length))

export const canonicalClasses = defineRule({
  create: (context) => {
    const check = ({
      node,
      start,
      tokens,
    }: {
      readonly node: ESTree.Node
      readonly start: number
      readonly tokens: readonly ClassToken[]
    }): void => {
      for (const { index, text: from } of tokens) {
        const to = canonicalClass(from)
        if (to !== from) {
          context.report({
            data: { from, to },
            fix: (fixer) => fixer.replaceTextRange([start + index, start + index + from.length], to),
            messageId: "canonical",
            node,
          })
        }
      }
    }

    return {
      Literal: (node) => {
        if (typeof node.value === "string" && !isTestTitle(node)) {
          const text = unquoted(context.sourceCode.getText(node))
          check({ node, start: node.range[0] + QUOTE_LENGTH, tokens: tokensOf(text) })
        }
      },

      TemplateElement: (node) => {
        if (!isTestTitle(node)) {
          const { raw } = node.value
          const start = node.range[0] + context.sourceCode.getText(node).indexOf(raw)
          const isFirst = context.sourceCode.text.charAt(start - 1) === BACKTICK
          check({ node, start, tokens: wholeTokens({ isFirst, raw, tail: node.tail }) })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A Tailwind class is written in the canonical form that Tailwind gives it.",
    },
    fixable: "code",
    messages: {
      canonical: "Write {{from}} as {{to}}, the canonical form Tailwind gives that class.",
    },
    type: "suggestion",
  },
})

export default definePlugin({
  meta: { name: "tailwind" },
  rules: { "canonical-classes": canonicalClasses },
})
