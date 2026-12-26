import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { isAbsent, isFunctionNode } from "./ast.ts"

const EMPTY_LITERALS = new Set(["0", '""'])

const LEAVING = new Set(["ReturnStatement", "ThrowStatement"])

type TextOf = (node: ESTree.Node) => string

const isEmpty = (node: ESTree.Node): boolean => isAbsent(node) || (node.type === "Literal" && EMPTY_LITERALS.has(String(node.raw)))

const isNegated = (test: ESTree.Node): boolean => {
  if (test.type === "LogicalExpression") {
    return isNegated(test.left) || isNegated(test.right)
  }

  return (
    (test.type === "UnaryExpression" && test.operator === "!") ||
    (test.type === "BinaryExpression" && test.operator === "!==" && !isEmpty(test.right))
  )
}

const positiveOf = ({ test, textOf }: { readonly test: ESTree.Node; readonly textOf: TextOf }): string => {
  if (test.type === "UnaryExpression" && test.operator === "!") {
    return `(${textOf(test.argument)})`
  }

  if (test.type === "BinaryExpression" && test.operator === "!==" && !isEmpty(test.right)) {
    return `${textOf(test.left)} === ${textOf(test.right)}`
  }

  if (test.type === "BinaryExpression" && test.operator === "===" && isEmpty(test.right)) {
    return `${textOf(test.left)} !== ${textOf(test.right)}`
  }

  if (test.type === "LogicalExpression" && test.operator !== "??") {
    const left = positiveOf({ test: test.left, textOf })
    const right = positiveOf({ test: test.right, textOf })
    const opposite = test.operator === "&&" ? "||" : "&&"

    return left !== "" && right !== "" ? `(${left} ${opposite} ${right})` : ""
  }

  return ""
}

const statementsOf = (node: ESTree.Statement): readonly ESTree.Node[] => (node.type === "BlockStatement" ? node.body : [node])

const lastOf = (statements: readonly ESTree.Node[]): ESTree.Node | undefined => {
  const [last] = statements.toReversed()

  return last
}

const leaves = (statements: readonly ESTree.Node[]): boolean => LEAVING.has(lastOf(statements)?.type ?? "")

const isGuard = (statement: ESTree.Node): boolean =>
  statement.type === "IfStatement" && !statement.alternate && leaves(statementsOf(statement.consequent))

const endsFunction = (node: ESTree.Node): boolean => {
  const { parent } = node
  if (parent?.type === "BlockStatement") {
    return lastOf(parent.body) === node && endsFunction(parent)
  }

  return Boolean(parent && (isFunctionNode(parent) || (parent.type === "IfStatement" && endsFunction(parent))))
}

interface NegatedIf {
  readonly block: ESTree.BlockStatement
  readonly node: ESTree.IfStatement
  readonly text: string
}

const hasGuardsAfter = ({ block, node }: NegatedIf): boolean => {
  const following = block.body.slice(block.body.indexOf(node) + 1)

  return following.length > 1 && following.some((step) => isGuard(step))
}

const fallbackOf = ({ block, node: { consequent }, text }: NegatedIf): string => {
  const statements = statementsOf(consequent)
  const [first] = statements

  const last = lastOf(statements)
  if (first && last) {
    const isBareReturn = last.type === "ReturnStatement" && !last.argument

    return text.slice(first.start, isBareReturn && endsFunction(block) ? last.start : last.end).trim()
  }

  return ""
}

const workOf = ({ block, node, text }: NegatedIf): string => {
  const work = text.slice(node.end, block.end - 1).trim()

  return leaves(block.body) || fallbackOf({ block, node, text }) === "" ? work : `${work}\n\nreturn`.trim()
}

const canTurn = (negated: NegatedIf): boolean => {
  const { block, node } = negated
  const statements = statementsOf(node.consequent)
  if (lastOf(block.body) === node) {
    return endsFunction(block) && !statements.some((statement) => statement.type === "ReturnStatement")
  }

  return leaves(statements) && !hasGuardsAfter(negated) && (leaves(block.body) || endsFunction(block))
}

export const positiveFirst = defineRule({
  create: (context) => ({
    IfStatement: (node) => {
      const { alternate, test } = node

      const block = node.parent
      if (alternate || block.type !== "BlockStatement" || !isNegated(test)) {
        return
      }

      const { sourceCode } = context
      const negated = { block, node, text: sourceCode.text }

      const positive = positiveOf({ test, textOf: (part) => sourceCode.getText(part) })
      if (positive !== "" && canTurn(negated)) {
        const turned = `if (${positive}) {\n${workOf(negated)}\n}\n\n${fallbackOf(negated)}`.trim()
        context.report({
          fix: (fixer) => fixer.replaceTextRange([node.start, block.end - 1], `${turned}\n`),
          messageId: "negated",
          node: test,
        })
      }
    },
  }),

  meta: {
    docs: {
      description:
        "An if asks for what the function needs, and the fallback comes after it. Only a check that other checks follow refuses first.",
    },
    fixable: "code",
    messages: {
      negated:
        "This if starts with what is missing. Ask for what the function needs, do the work in that block, and put the fallback after it.",
    },
    type: "suggestion",
  },
})
