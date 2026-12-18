import type { ESTree } from "vite/rolldown/utils"

import { isNode } from "~/src/platform/features/module-bindings"

export interface EditScope {
  readonly source: string
  readonly targets: ReadonlySet<ESTree.Node>
}

interface Edit {
  readonly end: number
  readonly start: number
  readonly text: string
}

interface Neighbours {
  readonly holes: boolean
  readonly keptAfter: boolean
  readonly keptBefore: boolean
  readonly keptPrevious: boolean
  readonly next: ESTree.Node | undefined
  readonly previous: ESTree.Node | undefined
}

export const LINE_BREAK = "\n"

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

  if (node.type !== "ArrayPattern") {
    return false
  }

  return allRemoved({ nodes: node.elements.filter((element) => element !== null), scope })
}

const isEmptied = ({ node, scope }: { readonly node: ESTree.Node; readonly scope: EditScope }): boolean => {
  if (node.type === "ImportDeclaration") {
    return allRemoved({ nodes: node.specifiers, scope })
  }

  if (node.type === "ExportNamedDeclaration") {
    return node.declaration === null ? allRemoved({ nodes: node.specifiers, scope }) : isRemoved({ node: node.declaration, scope })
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
  scope.source.slice(start, end).split(LINE_BREAK).length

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
  item,
  neighbours: { holes, keptAfter, keptBefore, keptPrevious, next, previous },
  scope,
}: {
  readonly item: ESTree.Node
  readonly neighbours: Neighbours
  readonly scope: EditScope
}): Edit => {
  if (keptAfter && next !== undefined && holes) {
    return { end: item.end, start: item.start, text: "" }
  }

  if (
    keptAfter &&
    next !== undefined &&
    keptPrevious &&
    previous !== undefined &&
    keepsGapAfter({ item, options: [previous, next], scope })
  ) {
    return { end: item.end, start: previous.end, text: "" }
  }

  if (keptAfter && next !== undefined) {
    return { end: next.start, start: item.start, text: "" }
  }

  const separator = next === undefined && !keptBefore ? (TRAILING_SEPARATOR.exec(scope.source.slice(item.end))?.[0].length ?? 0) : 0

  return { end: item.end + separator, start: previous?.end ?? item.start, text: "" }
}

const kindPrefix = (kind: string | undefined): string => (kind === TYPE_KIND ? `${TYPE_KIND} ` : "")

const importText = ({ node, scope }: { readonly node: ESTree.ImportDeclaration; readonly scope: EditScope }): string => {
  const kept = node.specifiers.filter((specifier) => !scope.targets.has(specifier))
  const named = kept.flatMap((specifier) =>
    specifier.type === "ImportSpecifier" ? [scope.source.slice(specifier.start, specifier.end)] : [],
  )
  const clauses = [
    ...kept.flatMap((specifier) => (specifier.type === "ImportDefaultSpecifier" ? [specifier.local.name] : [])),
    ...kept.flatMap((specifier) => (specifier.type === "ImportNamespaceSpecifier" ? [`* as ${specifier.local.name}`] : [])),
    ...(named.length > 0 ? [`{ ${named.join(", ")} }`] : []),
  ]

  return `import ${kindPrefix(node.importKind)}${clauses.join(", ")} from `
}

const exportText = ({ node, scope }: { readonly node: ESTree.ExportNamedDeclaration; readonly scope: EditScope }): string => {
  const kept = node.specifiers.filter((specifier) => !scope.targets.has(specifier)).map(({ end, start }) => scope.source.slice(start, end))

  return `export ${kindPrefix(node.exportKind)}{ ${kept.join(", ")} }${node.source === null ? "" : " from "}`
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

const itemEdits = ({
  item,
  neighbours,
  scope,
}: {
  readonly item: ESTree.Node
  readonly neighbours: Neighbours
  readonly scope: EditScope
}): Edit[] => (isRemoved({ node: item, scope }) ? [removal({ item, neighbours, scope })] : editsOf({ node: item, scope }))

const listEdits = ({
  holes,
  items,
  scope,
}: {
  readonly holes: boolean
  readonly items: readonly ESTree.Node[]
  readonly scope: EditScope
}): Edit[] => {
  const removed = items.map((item) => isRemoved({ node: item, scope }))

  return items.flatMap((item, index) =>
    itemEdits({
      item,
      neighbours: {
        holes,
        keptAfter: removed.slice(index + 1).includes(false),
        keptBefore: removed.slice(0, index).includes(false),
        keptPrevious: removed[index - 1] === false,
        next: items[index + 1],
        previous: items[index - 1],
      },
      scope,
    }),
  )
}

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
