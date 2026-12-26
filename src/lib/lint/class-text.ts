import type { Context, ESTree, Visitor } from "vite-plus/lint/plugins"

import { nameOf } from "./ast.ts"

const IMPORTANT = /^!|!$/gu

const BRACKET_OR_COLON = /[()[\]:]/gu

const DEPTH_CHANGES: Readonly<Record<string, number>> = { "(": 1, ")": -1, "[": 1, "]": -1 }

const TEST_FUNCTIONS: ReadonlySet<string> = new Set(["describe", "it", "test"])

export interface ClassToken {
  readonly utility: string
  readonly variants: readonly string[]
}

const tokenOf = (token: string): ClassToken => {
  const variants: string[] = []
  let depth = 0
  let start = 0
  for (const { 0: character, index } of token.matchAll(BRACKET_OR_COLON)) {
    depth += DEPTH_CHANGES[character] ?? 0

    if (character === ":" && depth === 0) {
      variants.push(token.slice(start, index))
      start = index + 1
    }
  }

  return { utility: token.slice(start).replaceAll(IMPORTANT, ""), variants }
}

const tokensOf = (text: string): ClassToken[] =>
  text
    .split(/\s+/u)
    .filter((token) => token !== "")
    .map((token) => tokenOf(token))

const calleeRoot = (callee: ESTree.Node): string => {
  if (callee.type === "CallExpression") {
    return calleeRoot(callee.callee)
  }

  if (callee.type === "MemberExpression") {
    return calleeRoot(callee.object)
  }

  return callee.type === "Identifier" ? callee.name : ""
}

export const isTestTitle = (node: ESTree.Node): boolean => {
  const text = node.type === "TemplateElement" ? node.parent : node

  const call = text.parent
  if (call?.type === "CallExpression") {
    const [title] = call.arguments

    return title === text && TEST_FUNCTIONS.has(calleeRoot(call.callee))
  }

  return false
}

export const classTokenVisitor = (check: (node: ESTree.Node, tokens: readonly ClassToken[]) => void): Visitor => ({
  Literal: (node) => {
    if (typeof node.value === "string" && !isTestTitle(node)) {
      check(node, tokensOf(node.value))
    }
  },

  TemplateElement: (node) => {
    if (isTestTitle(node)) {
      return
    }

    check(node, tokensOf(node.value.cooked ?? node.value.raw))
  },
})

export const styleKeyVisitor = ({ context, key }: { readonly context: Context; readonly key: string }): Visitor => ({
  Property: (node) => {
    if (node.parent.type === "ObjectExpression" && nameOf(node.key) === key) {
      context.report({ messageId: "style", node: node.key })
    }
  },
})
