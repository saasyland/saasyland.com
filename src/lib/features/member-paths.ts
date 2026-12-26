import type { ESTree } from "vite/rolldown/utils"

interface MemberStep {
  readonly name: string
  readonly node: ESTree.Node
}

const propertyNames = ({ computed, property }: ESTree.MemberExpression): string[] => {
  if (computed) {
    return property.type === "Literal" && typeof property.value === "string" ? [property.value] : []
  }

  return property.type === "Identifier" ? [property.name] : []
}

const memberStep = ({ node, parent }: { readonly node: ESTree.Node; readonly parent: ESTree.Node | undefined }): MemberStep[] => {
  if (parent?.type === "TSQualifiedName") {
    return [{ name: parent.right.name, node: parent }]
  }

  if (parent?.type === "JSXMemberExpression") {
    return [{ name: parent.property.name, node: parent }]
  }

  return parent?.type === "MemberExpression" && parent.object === node ? propertyNames(parent).map((name) => ({ name, node: parent })) : []
}

export const memberSteps = ({
  node,
  parents,
}: {
  readonly node: ESTree.Node
  readonly parents: ReadonlyMap<ESTree.Node, ESTree.Node>
}): MemberStep[] => {
  const steps = memberStep({ node, parent: parents.get(node) })

  return [...steps, ...steps.flatMap((step) => memberSteps({ node: step.node, parents }))]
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
    const [next = "", ...after] = rest
    const properties = value.properties
      .filter((property) => property.type === "Property")
      .filter(({ computed, key }) => !computed && keyIs({ key, name }))

    return rest.length === 0 ? properties : properties.flatMap((property) => propertyAt({ name: next, rest: after, value: property.value }))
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
