import type { Node } from "@takumi-rs/core"
import { type Rule, parse } from "postcss"

const BROWSER_FALLBACK_LAYER = "properties"
const ESCAPED_CHARACTER = /\\(?<character>.)/gu
const THEME_SELECTOR = ":root"
const WHITESPACE = /\s+/u

const childrenOf = (node: Node): readonly Node[] => {
  if (node.type === "container") {
    return node.children ?? []
  }

  return []
}

export const classNamesOf = (node: Node): string[] => [
  ...(node.className ?? "").split(WHITESPACE).filter(Boolean),
  ...childrenOf(node).flatMap((child) => classNamesOf(child)),
]

export const cardStylesheet = ({ classNames, css }: { readonly classNames: readonly string[]; readonly css: string }): string => {
  const cardSelectors = new Set([THEME_SELECTOR, ...classNames.map((className) => `.${className}`)])
  const stylesCard = ({ selectors }: Rule): boolean =>
    selectors.some((selector) => cardSelectors.has(selector.replaceAll(ESCAPED_CHARACTER, "$<character>")))
  const stylesheet = parse(css)

  stylesheet.walkRules((rule) => {
    if (rule.parent?.type === "rule" || stylesCard(rule)) {
      return
    }

    rule.remove()
  })
  stylesheet.walkAtRules((atRule) => {
    if (atRule.params === BROWSER_FALLBACK_LAYER || atRule.nodes?.length === 0) {
      atRule.remove()
    }
  })

  return stylesheet.toString()
}
