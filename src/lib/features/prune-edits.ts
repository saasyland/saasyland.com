import type { ESTree } from "vite/rolldown/utils"

import { TEXT } from "~/src/modules/_core/constants/text"

import { isNode } from "~/src/lib/features/module-bindings"

interface EditScope {
  readonly source: string
  readonly targets: ReadonlySet<ESTree.Node>
}

interface Edit {
  readonly end: number
  readonly start: number
  readonly text: string
}

const TRAILING_SEPARATOR = /^\s*[,;]/u
const TYPE_KIND = "type"
const SPECIFIERS = "specifiers"
const ARRAY_PATTERN = "ArrayPattern"

export const isRemoved = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): boolean =>
  scope.targets.has(node) || isEmptied({ node, scope })

const allRemoved = ({ nodes, scope }: { readonly nodes: readonly ESTree.Node[]; readonly scope: EditScope }): boolean =>
  nodes.length > 0 && nodes.every((node) => isRemoved({ node, scope }))

const isEmptiedPattern = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): boolean => {
  if (node.type === "ObjectPattern") {
    return allRemoved({ nodes: node.properties, scope })
  }

  if (node.type === "ArrayPattern") {
    return allRemoved({ nodes: node.elements.flatMap((element) => element ?? []), scope })
  }

  return false
}

const isEmptied = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): boolean => {
  if (node.type === "ImportDeclaration") {
    return allRemoved({ nodes: node.specifiers, scope })
  }

  if (node.type === "ExportNamedDeclaration") {
    return node.declaration ? isRemoved({ node: node.declaration, scope }) : allRemoved({ nodes: node.specifiers, scope })
  }

  if (node.type === "ExportDefaultDeclaration") {
    return isRemoved({ node: node.declaration, scope })
  }

  if (node.type === "VariableDeclaration") {
    return allRemoved({ nodes: node.declarations, scope })
  }

  if (node.type === "VariableDeclarator") {
    return isEmptiedPattern({ node: node.id, scope })
  }

  return isEmptiedPattern({ node: node.type === "Property" ? node.value : node, scope })
}

const childGroups = (node: ESTree.Node): ESTree.Node[][] =>
  Object.entries(node).flatMap(([key, value]: [string, unknown]) => {
    const values: unknown[] = Array.isArray(value) ? value : [value]
    const nodes = values.filter((child) => isNode(child))

    return key === SPECIFIERS || nodes.length === 0 ? [] : [nodes]
  })

const lineBreaks = ({ end, scope, start }: { readonly end: number; readonly scope: EditScope; readonly start: number }): number =>
  scope.source.slice(start, end).split(TEXT.LINE_BREAK).length

const neighboursOf = ({
  index,
  items,
  scope,
}: {
  readonly index: number
  readonly items: readonly ESTree.Node[]
  readonly scope: EditScope
}) => {
  const kept = items.map((item) => !isRemoved({ node: item, scope }))

  return {
    keptAfter: kept.slice(index + 1).includes(true),
    keptBefore: kept.slice(0, index).includes(true),
    keptPrevious: kept[index - 1] === true,
    next: items[index + 1],
    previous: items[index - 1],
  }
}

const keepsGapAfter = ({
  item,
  options: [previous, next],
  scope,
}: {
  readonly item: ESTree.Node
  readonly options: readonly [ESTree.Node, ESTree.Node]
  readonly scope: EditScope
}): boolean => lineBreaks({ end: next.start, scope, start: item.end }) > lineBreaks({ end: item.start, scope, start: previous.end })

const removal = ({
  holes,
  item,
  neighbours: { keptAfter, keptBefore, keptPrevious, next, previous },
  scope,
}: {
  readonly holes: boolean
  readonly item: ESTree.Node
  readonly neighbours: ReturnType<typeof neighboursOf>
  readonly scope: EditScope
}): Edit => {
  if (keptAfter && next && holes) {
    return { end: item.end, start: item.start, text: "" }
  }

  if (keptAfter && next && keptPrevious && previous && keepsGapAfter({ item, options: [previous, next], scope })) {
    return { end: item.end, start: previous.end, text: "" }
  }

  if (keptAfter && next) {
    return { end: next.start, start: item.start, text: "" }
  }

  const [separator = ""] = TRAILING_SEPARATOR.exec(scope.source.slice(item.end)) ?? []
  const end = !next && !keptBefore ? item.end + separator.length : item.end

  return { end, start: previous?.end ?? item.start, text: "" }
}

const kindPrefix = (kind = ""): string => (kind === TYPE_KIND ? `${TYPE_KIND} ` : "")

const importText = ({ node, scope }: { readonly node: ESTree.ImportDeclaration; readonly scope: EditScope }): string => {
  const kept = node.specifiers.filter((specifier) => !scope.targets.has(specifier))
  const named = kept.flatMap((specifier) =>
    specifier.type === "ImportSpecifier" ? [scope.source.slice(specifier.start, specifier.end)] : [],
  )
  const clauses = [
    ...kept.flatMap((specifier) => (specifier.type === "ImportDefaultSpecifier" ? [specifier.local.name] : [])),
    ...kept.flatMap((specifier) => (specifier.type === "ImportNamespaceSpecifier" ? [`* as ${specifier.local.name}`] : [])),
    ...(named.length === 0 ? [] : [`{ ${named.join(", ")} }`]),
  ]

  return `import ${kindPrefix(node.importKind)}${clauses.join(", ")} from `
}

const exportText = ({ node, scope }: { readonly node: ESTree.ExportNamedDeclaration; readonly scope: EditScope }): string => {
  const kept = node.specifiers.filter((specifier) => !scope.targets.has(specifier)).map(({ end, start }) => scope.source.slice(start, end))

  return `export ${kindPrefix(node.exportKind)}{ ${kept.join(", ")} }${node.source ? " from " : ""}`
}

const specifierEdits = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): Edit[] => {
  if (node.type === "ImportDeclaration" && node.specifiers.some((specifier) => scope.targets.has(specifier))) {
    return [{ end: node.source.start, start: node.start, text: importText({ node, scope }) }]
  }

  if (node.type === "ExportNamedDeclaration" && node.specifiers.some((specifier) => scope.targets.has(specifier))) {
    return [{ end: node.source?.start ?? node.end, start: node.start, text: exportText({ node, scope }) }]
  }

  return []
}

const listEdits = ({
  holes,
  items,
  scope,
}: {
  readonly holes: boolean
  readonly items: readonly ESTree.Node[]
  readonly scope: EditScope
}): Edit[] =>
  items.flatMap((item, index) => {
    if (isRemoved({ node: item, scope })) {
      return [removal({ holes, item, neighbours: neighboursOf({ index, items, scope }), scope })]
    }

    return editsOf({ node: item, scope })
  })

export const editsOf = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): Edit[] => [
  ...specifierEdits({ node, scope }),
  ...childGroups(node).flatMap((items) => listEdits({ holes: node.type === ARRAY_PATTERN, items, scope })),
]

export const applyEdits = ({ edits, source }: { readonly edits: readonly Edit[]; readonly source: string }): string => {
  let text = source

  for (const edit of edits.toSorted((left, right) => right.start - left.start)) {
    text = `${text.slice(0, edit.start)}${edit.text}${text.slice(edit.end)}`
  }

  return text
}
