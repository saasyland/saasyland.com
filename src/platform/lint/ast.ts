import type { ESTree } from "vite-plus/lint/plugins"

const isNode = (value: unknown): value is ESTree.Node => typeof value === "object" && value !== null && "type" in value

export const childrenOf = (node: ESTree.Node): ESTree.Node[] =>
  Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]: [string, unknown]) => [value].flat())
    .filter((value) => isNode(value))
