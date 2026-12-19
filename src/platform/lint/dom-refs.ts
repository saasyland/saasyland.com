import { type ESTree, defineRule } from "vite-plus/lint/plugins"

export const REF_IMPORT = { importName: "useRef", name: "react" } as const

const ELEMENT_SUFFIX = "Element"

interface TypeNode {
  readonly type: string
  readonly typeName?: { readonly name?: string; readonly type: string }
  readonly types?: readonly TypeNode[]
}

const isElement = ({ type, typeName }: TypeNode): boolean =>
  type === "TSTypeReference" && typeName?.type === "Identifier" && typeName.name?.endsWith(ELEMENT_SUFFIX) === true

const membersOf = (node: TypeNode): readonly TypeNode[] => {
  const { types = [] } = node

  return node.type === "TSUnionType" ? types : [node]
}

export const holdsElement = (typeArguments: readonly TypeNode[]): boolean => {
  const members = typeArguments.slice(0, 1).flatMap((type) => membersOf(type))

  return members.some((member) => isElement(member)) && members.every((member) => isElement(member) || member.type === "TSNullKeyword")
}

const refNames = (program: ESTree.Program): ReadonlySet<string> =>
  new Set(
    program.body
      .flatMap((statement) =>
        statement.type === "ImportDeclaration" && statement.source.value === REF_IMPORT.name ? statement.specifiers : [],
      )
      .filter(
        (specifier) =>
          specifier.type === "ImportSpecifier" &&
          specifier.imported.type === "Identifier" &&
          specifier.imported.name === REF_IMPORT.importName,
      )
      .map(({ local }) => local.name),
  )

export const domOnlyRefs = defineRule({
  create: (context) => {
    const names = refNames(context.sourceCode.ast)

    return {
      CallExpression: (node) => {
        if (node.callee.type === "Identifier" && names.has(node.callee.name) && !holdsElement(node.typeArguments?.params ?? [])) {
          context.report({ messageId: "value", node: node.callee })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A component's ref holds a DOM element, typed as that element.",
    },
    messages: {
      value:
        "Type this ref as the DOM element it holds. A value that only event handlers read lives in a src/hooks/use-*.ts hook, and a value the screen shows is state or is computed during render: react.dev/learn/referencing-values-with-refs",
    },
    type: "problem",
  },
})
