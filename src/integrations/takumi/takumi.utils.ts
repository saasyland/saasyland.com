import type { Node } from "@takumi-rs/core"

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
