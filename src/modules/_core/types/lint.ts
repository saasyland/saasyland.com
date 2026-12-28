import type { ESTree } from "vite-plus/lint/plugins"

export interface Lint {
  classToken: {
    readonly utility: string
    readonly variants: readonly string[]
  }
  commentSpan: {
    readonly endLine: number
    readonly line: number
    readonly text: string
  }
  functionNode: ESTree.ArrowFunctionExpression | ESTree.Function
}
