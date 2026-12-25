import type { ESTree } from "vite/rolldown/utils"

import { ancestorsOf } from "~/src/platform/features/prune-units"

interface MemberStep {
  readonly name: string
  readonly node: ESTree.Node
}

const memberNames = ({ child, parent }: { readonly child: ESTree.Node; readonly parent: ESTree.Node }): string[] => {
  if (parent.type === "TSQualifiedName" || parent.type === "JSXMemberExpression") {
    return [parent.type === "TSQualifiedName" ? parent.right.name : parent.property.name]
  }

  if (parent.type !== "MemberExpression" || parent.object !== child) {
    return []
  }

  if (parent.computed) {
    return parent.property.type === "Literal" && typeof parent.property.value === "string" ? [parent.property.value] : []
  }

  return parent.property.type === "Identifier" ? [parent.property.name] : []
}

export const memberSteps = ({
  node,
  parents,
}: {
  readonly node: ESTree.Node
  readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node>
}): MemberStep[] => {
  const steps: MemberStep[] = []
  let child = node

  for (const parent of ancestorsOf({ node, parents })) {
    const names = memberNames({ child, parent })

    if (names.length === 0) {
      break
    }

    steps.push(...names.map((name) => ({ name, node: parent })))
    child = parent
  }

  return steps
}

const keyIs = ({ key, name }: { readonly key: ESTree.PropertyKey; readonly name: string }): boolean =>
  (key.type === "Identifier" && key.name === name) || (key.type === "Literal" && key.value === name)

const propertyAt = ({
  name,
  rest,
  value,
}: {
  readonly name: string
  readonly rest: readonly string[]
  readonly value: ESTree.Node
}): ESTree.Node[] => {
  if (value.type === "ParenthesizedExpression" || value.type === "TSAsExpression" || value.type === "TSSatisfiesExpression") {
    return propertyAt({ name, rest, value: value.expression })
  }

  if (value.type === "ObjectExpression") {
    return value.properties.flatMap((property) => {
      if (property.type !== "Property" || property.computed || !keyIs({ key: property.key, name })) {
        return []
      }

      const [next = "", ...after] = rest

      return rest.length === 0 ? [property] : propertyAt({ name: next, rest: after, value: property.value })
    })
  }

  return []
}

export const declaredProperties = ({
  declaration,
  name,
  rest,
}: {
  readonly declaration: ESTree.Node
  readonly name: string
  readonly rest: readonly string[]
}): ESTree.Node[] =>
  declaration.type === "VariableDeclarator" && declaration.init ? propertyAt({ name, rest, value: declaration.init }) : []
