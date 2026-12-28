import type { ESTree } from "vite/rolldown/utils"

import type { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"

export interface SyntaxTree {
  binding: (SyntaxTree["importSite"] | SyntaxTree["localSite"]) & { readonly references: readonly ESTree.Node[] }
  callback: ESTree.ArrowFunctionExpression | (ESTree.Function & { readonly body: ESTree.FunctionBody })
  declared: {
    readonly declaration: ESTree.Node
    readonly name: string
    readonly removable: boolean
  }
  dynamicImport: {
    readonly node: ESTree.ImportExpression | ESTree.TSImportType
    readonly source: string
  }
  importSite: {
    readonly declaration: ESTree.ImportDeclarationSpecifier
    readonly kind: typeof SYNTAX_TREE.BINDING_KIND.IMPORT
    readonly name: string
    readonly path: readonly string[]
    readonly source: string
    readonly statement: ESTree.ImportDeclaration
  }
  localSite: SyntaxTree["declared"] & {
    readonly kind: typeof SYNTAX_TREE.BINDING_KIND.LOCAL
    readonly path: readonly string[]
    readonly statement: SyntaxTree["statement"]
  }
  module: {
    readonly ambientModules: readonly string[]
    readonly arrays: readonly ESTree.ArrayExpression[]
    readonly bindings: readonly SyntaxTree["binding"][]
    readonly blocks: readonly ESTree.BlockStatement[]
    readonly imports: readonly SyntaxTree["dynamicImport"][]
    readonly locals: readonly (SyntaxTree["declared"] & {
      readonly references: readonly ESTree.Node[]
    })[]
    readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node>
    readonly program: ESTree.Program
  }
  moduleMock: {
    readonly call: ESTree.CallExpression
    readonly source: string
    readonly specifier: ESTree.Node
  }
  statement: ESTree.Program["body"][number]
  testCall: {
    readonly call: ESTree.CallExpression
    readonly callbacks: readonly SyntaxTree["callback"][]
    readonly kind: SyntaxTree["testKind"]
    readonly tables: readonly ESTree.Node[]
  }
  testKind: (typeof SYNTAX_TREE.TEST_KIND)[keyof typeof SYNTAX_TREE.TEST_KIND]
}
