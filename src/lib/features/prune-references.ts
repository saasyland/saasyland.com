import { posix } from "node:path"
import type { ESTree } from "vite/rolldown/utils"

import { firstDifference } from "~/src/lib/collections/sort-order"
import { declaredProperties, memberSteps } from "~/src/lib/features/member-paths"
import {
  BINDING_KIND,
  type ModuleBinding,
  type SourceModule,
  analyzeModule,
  childNodes,
  nameOf,
  resolveSourceFile,
} from "~/src/lib/features/module-bindings"
import { LINE_BREAK, applyEdits, editsOf, isRemoved } from "~/src/lib/features/prune-edits"
import { PACKAGE_FILE, pruneScripts } from "~/src/lib/features/prune-scripts"
import { FUNCTIONS, ancestorsOf, callUnit, emptiedUnit, isRemovableDeclarator, unitOf } from "~/src/lib/features/prune-units"
import { type ModuleMock, TEST_KIND, type TestCall, isTestFile, moduleMocksOf, testCallsOf } from "~/src/lib/features/test-cases"
import { addAll } from "~/src/lib/programs/add-all"

const CODE_FILE = /\.[cm]?[jt]sx?$/u
const DECLARATION_FILE = ".d.ts"
const PATH_SEPARATOR = "."
const AFTER_FIRST_LINE = /\n[\s\S]*/u

export interface PruneProblem {
  readonly column: number
  readonly file: string
  readonly line: number
  readonly reason: string
}

export interface ProjectPrune {
  readonly deleted: ReadonlySet<string>
  readonly generated: ReadonlySet<string>
  readonly kept: readonly string[]
  readonly names: ReadonlyMap<string, readonly string[]>
  readonly namespaces: ReadonlySet<string>
  readonly read: (file: string) => string
}

export interface PrunedProject {
  readonly deleted: ReadonlySet<string>
  readonly problems: readonly PruneProblem[]
  readonly sources: ReadonlyMap<string, string>
}

type Paths = ReadonlyMap<string, ReadonlySet<string>>

interface Context {
  readonly deleted: ReadonlySet<string>
  readonly files: ReadonlySet<string>
  readonly names: readonly string[]
  readonly namespaces: ReadonlySet<string>
  readonly paths: Paths
}

interface FilePrune {
  readonly changed: boolean
  readonly deleted: boolean
  readonly file: string
  readonly problems: readonly PruneProblem[]
  readonly removed: ReadonlySet<string>
  readonly source: string
}

interface Prune {
  readonly callbacks: ReadonlyMap<ESTree.Node, TestCall>
  readonly context: Context
  readonly deciding: Set<ESTree.Node>
  readonly emptied: Set<ESTree.Node>
  readonly file: string
  readonly guarded: ReadonlySet<ESTree.Node>
  readonly isDerived: (node: ESTree.Node) => boolean
  readonly mocks: readonly ModuleMock[]
  readonly module: SourceModule
  readonly problems: PruneProblem[]
  readonly removed: Set<string>
  readonly source: string
  readonly stranded: Set<ESTree.Node>
  readonly targets: Set<ESTree.Node>
  readonly tests: readonly TestCall[]
  readonly unprunable: Map<ESTree.Node, ESTree.Node>
}

interface Mark {
  readonly removed: number
  readonly targets: number
  readonly unprunable: number
}

interface Owner {
  readonly module: string
  readonly path: readonly string[]
}

interface ParsedFile {
  readonly file: string
  readonly mocks: readonly ModuleMock[]
  readonly module: SourceModule
  readonly source: string
  readonly tests: readonly TestCall[]
}

export const resolveModule = ({
  from,
  pick: { deleted, files },
  specifier,
}: {
  readonly from: string
  readonly pick: Pick<Context, "deleted" | "files">
  readonly specifier: string
}): string => (deleted.has(specifier) ? specifier : (resolveSourceFile({ files, from, specifier }) ?? ""))

const pathsOf = ({ context, owner }: { readonly context: Context; readonly owner: string }): string[] => [
  ...(context.paths.get(owner) ?? []),
]

const isGone = ({
  context,
  owner,
  path,
}: {
  readonly context: Context
  readonly owner: string
  readonly path: readonly string[]
}): boolean =>
  context.deleted.has(owner) ||
  path.some((_, index) => context.paths.get(owner)?.has(path.slice(0, index + 1).join(PATH_SEPARATOR)) === true)

const positionAt = ({ offset, source }: { readonly offset: number; readonly source: string }): Pick<PruneProblem, "column" | "line"> => ({
  column: offset - source.lastIndexOf(LINE_BREAK, offset - 1),
  line: source.slice(0, offset).split(LINE_BREAK).length,
})

const problemAt = ({
  node,
  prune,
  reason,
}: {
  readonly node: ESTree.Node
  readonly prune: Prune
  readonly reason: string
}): PruneProblem => ({
  file: prune.file,
  ...positionAt({ offset: node.start, source: prune.source }),
  reason,
})

const boundBy = ({ declarator, prune }: { readonly declarator: ESTree.VariableDeclarator; readonly prune: Prune }): ESTree.Node[] =>
  [...prune.module.bindings, ...prune.module.locals]
    .filter(({ declaration }) => declaration === declarator || isInside({ node: declaration, ranges: [declarator.id] }))
    .flatMap(({ references }) => references)

const markOf = ({ removed, targets, unprunable }: Prune): Mark => ({
  removed: removed.size,
  targets: targets.size,
  unprunable: unprunable.size,
})

const dropAfter = <Item>({ items, size }: { readonly items: Map<Item, unknown> | Set<Item>; readonly size: number }): void => {
  for (const item of [...items.keys()].slice(size)) {
    items.delete(item)
  }
}

const rollBack = ({ mark, prune }: { readonly mark: Mark; readonly prune: Prune }): void => {
  dropAfter({ items: prune.removed, size: mark.removed })
  dropAfter({ items: prune.targets, size: mark.targets })
  dropAfter({ items: prune.unprunable, size: mark.unprunable })
}

const usesOf = ({ prune, target }: { readonly prune: Prune; readonly target: ESTree.Node }): ESTree.Node[] =>
  target.type === "VariableDeclarator" ? boundBy({ declarator: target, prune }) : []

const takeUnit = ({ prune, target }: { readonly prune: Prune; readonly target: ESTree.Node }): boolean => {
  if (prune.targets.has(target)) {
    return true
  }

  const mark = markOf(prune)

  prune.targets.add(target)

  if (target.type === "ExportSpecifier") {
    prune.removed.add(nameOf(target.exported))
  }

  if (usesOf({ prune, target }).every((use) => cut({ node: use, prune, reported: use }))) {
    return true
  }

  rollBack({ mark, prune })

  return false
}

const take = ({ prune, units }: { readonly prune: Prune; readonly units: readonly ESTree.Node[] }): boolean =>
  units.some((unit) => takeUnit({ prune, target: unit }))

const cut = ({ node, prune, reported }: { readonly node: ESTree.Node; readonly prune: Prune; readonly reported: ESTree.Node }): boolean => {
  if (take({ prune, units: unitOf({ node, scope: prune }) })) {
    return true
  }

  prune.unprunable.set(reported, node)

  return false
}

const ownerOf = ({ binding, prune }: { readonly binding: ModuleBinding; readonly prune: Prune }): Owner => ({
  module:
    binding.kind === BINDING_KIND.IMPORT ? resolveModule({ from: prune.file, pick: prune.context, specifier: binding.source }) : prune.file,
  path: binding.path,
})

const goneMember = ({
  owner,
  prune,
  reference,
}: {
  readonly owner: Owner
  readonly prune: Prune
  readonly reference: ESTree.Node
}): ESTree.Node[] => {
  const steps = memberSteps({ node: reference, parents: prune.module.parents })
  const path = [...owner.path, ...steps.map(({ name }) => name)]

  return steps
    .filter((_, index) => isGone({ context: prune.context, owner: owner.module, path: path.slice(0, owner.path.length + index + 1) }))
    .slice(0, 1)
    .map(({ node }) => node)
}

const isTaken = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): boolean =>
  [node, ...ancestorsOf({ node, parents: prune.module.parents })].some((ancestor) => prune.targets.has(ancestor))

const declaratorsOf = ({ declaration, prune }: { readonly declaration: ESTree.Node; readonly prune: Prune }): ESTree.VariableDeclarator[] =>
  [declaration, ...ancestorsOf({ node: declaration, parents: prune.module.parents })]
    .filter((node) => node.type === "VariableDeclarator")
    .slice(0, 1)
    .filter((declarator) => declarator === declaration || isInside({ node: declaration, ranges: [declarator.id] }))

const isDoomedDeclarator = ({ declarator, prune }: { readonly declarator: ESTree.VariableDeclarator; readonly prune: Prune }): boolean => {
  if (prune.deciding.has(declarator)) {
    return false
  }

  prune.deciding.add(declarator)
  const isRemovable = isRemovableDeclarator({ declarator, scope: prune })
  prune.deciding.delete(declarator)

  return isRemovable
}

const isDoomed = ({ declaration, prune }: { readonly declaration: ESTree.Node; readonly prune: Prune }): boolean =>
  declaratorsOf({ declaration, prune }).some((declarator) => isDoomedDeclarator({ declarator, prune }))

const isGoneDeclaration = ({ declaration, prune }: { readonly declaration: ESTree.Node; readonly prune: Prune }): boolean =>
  isTaken({ node: declaration, prune }) || isDoomed({ declaration, prune })

const isGoneBinding = ({ binding, prune }: { readonly binding: ModuleBinding; readonly prune: Prune }): boolean => {
  const { module, path } = ownerOf({ binding, prune })

  return isGone({ context: prune.context, owner: module, path })
}

const isRemovedReference = ({
  binding,
  prune,
  reference,
}: {
  readonly binding: ModuleBinding
  readonly prune: Prune
  readonly reference: ESTree.Node
}): boolean =>
  isGoneBinding({ binding, prune }) ||
  isGoneDeclaration({ declaration: binding.declaration, prune }) ||
  goneMember({ owner: ownerOf({ binding, prune }), prune, reference }).length > 0

const isDerived = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): boolean => {
  const ranges = [node]
  const fromModule = prune.module.bindings.flatMap((binding) =>
    binding.references
      .filter((reference) => isInside({ node: reference, ranges }))
      .map((reference) => isRemovedReference({ binding, prune, reference })),
  )
  const fromScopes = prune.module.locals
    .filter(({ declaration }) => !isInside({ node: declaration, ranges }))
    .flatMap(({ declaration, references }) =>
      references.filter((reference) => isInside({ node: reference, ranges })).map(() => isGoneDeclaration({ declaration, prune })),
    )
  const references = [...fromModule, ...fromScopes]

  return references.length > 0 && references.every(Boolean)
}

const goneReferences = ({ binding, prune }: { readonly binding: ModuleBinding; readonly prune: Prune }): readonly ESTree.Node[] => {
  if (isGoneBinding({ binding, prune })) {
    return binding.references
  }

  const owner = ownerOf({ binding, prune })

  return binding.references.flatMap((reference) => goneMember({ owner, prune, reference }))
}

const pruneBindings = (prune: Prune): void => {
  for (const { declaration } of prune.module.bindings.filter((binding) => isGoneBinding({ binding, prune }))) {
    prune.targets.add(declaration)
  }

  for (const reference of prune.module.bindings.flatMap((binding) => goneReferences({ binding, prune }))) {
    cut({ node: reference, prune, reported: reference })
  }
}

const isGoneModule = ({ prune, specifier }: { readonly prune: Prune; readonly specifier: string }): boolean =>
  isGone({ context: prune.context, owner: resolveModule({ from: prune.file, pick: prune.context, specifier }), path: [] })

const pruneExportFrom = ({
  from,
  prune,
  specifier,
}: {
  readonly from: string
  readonly prune: Prune
  readonly specifier: ESTree.ExportSpecifier
}): void => {
  const owner = resolveModule({ from: prune.file, pick: prune.context, specifier: from })
  const local = nameOf(specifier.local)
  const exported = nameOf(specifier.exported)

  if (isGone({ context: prune.context, owner, path: [local] })) {
    prune.targets.add(specifier)
    prune.removed.add(exported)
  }

  const members = pathsOf({ context: prune.context, owner }).filter((path) => path.startsWith(`${local}${PATH_SEPARATOR}`))
  addAll({ items: members.map((path) => `${exported}${path.slice(local.length)}`), to: prune.removed })
}

const pruneGoneExportAll = ({ prune, statement }: { readonly prune: Prune; readonly statement: ESTree.ExportAllDeclaration }): void => {
  prune.targets.add(statement)

  if (statement.exported) {
    prune.removed.add(nameOf(statement.exported))

    return
  }

  prune.problems.push(
    problemAt({
      node: statement,
      prune,
      reason: "`export *` from a removed file: the names it brought cannot be followed into the files that import this one",
    }),
  )
}

const pruneExportAll = ({ prune, statement }: { readonly prune: Prune; readonly statement: ESTree.ExportAllDeclaration }): void => {
  const owner = resolveModule({ from: prune.file, pick: prune.context, specifier: statement.source.value })
  const prefix = statement.exported ? `${nameOf(statement.exported)}${PATH_SEPARATOR}` : ""

  if (prune.context.deleted.has(owner)) {
    pruneGoneExportAll({ prune, statement })
  }

  addAll({ items: pathsOf({ context: prune.context, owner }).map((path) => `${prefix}${path}`), to: prune.removed })
}

const pruneModuleStatements = (prune: Prune): void => {
  const { body } = prune.module.program
  const exportsFrom = body
    .filter((statement) => statement.type === "ExportNamedDeclaration")
    .flatMap(({ source, specifiers }) => (source ? specifiers.map((specifier) => ({ from: source.value, specifier })) : []))

  addAll({
    items: body.filter((statement) => statement.type === "ImportDeclaration" && isGoneModule({ prune, specifier: statement.source.value })),
    to: prune.targets,
  })

  for (const { from, specifier } of exportsFrom) {
    pruneExportFrom({ from, prune, specifier })
  }

  for (const statement of body.filter((candidate) => candidate.type === "ExportAllDeclaration")) {
    pruneExportAll({ prune, statement })
  }
}

const declarationsOf = ({ name, prune }: { readonly name: string; readonly prune: Prune }): ESTree.Node[] =>
  prune.module.bindings
    .filter((binding) => binding.kind === BINDING_KIND.LOCAL && binding.name === name)
    .map(({ declaration }) => declaration)

const pruneName = ({ name, prune }: { readonly name: string; readonly prune: Prune }): void => {
  const [declared = "", ...path] = name.split(PATH_SEPARATOR)
  const [property = "", ...rest] = path
  const declarations = declarationsOf({ name: declared, prune })
  const properties = declarations.flatMap((declaration) => declaredProperties({ declaration, name: property, rest }))
  addAll({ items: properties, to: prune.targets })

  const found = path.length === 0 ? declarations : properties
  if (found.length === 0) {
    prune.problems.push(
      problemAt({
        node: prune.module.program,
        prune,
        reason: `the removed features take away \`${name}\`, which ${prune.file} does not declare`,
      }),
    )
  }
}

const pruneNames = (prune: Prune): void => {
  for (const name of prune.context.names) {
    pruneName({ name, prune })
  }
}

const importUnit = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): ESTree.Node => {
  if (node.type === "ImportExpression") {
    const enclosing = ancestorsOf({ node, parents: prune.module.parents }).find(({ type }) => FUNCTIONS.has(type)) ?? node

    return prune.callbacks.has(enclosing) ? node : enclosing
  }

  return node
}

const pruneDynamicImports = (prune: Prune): void => {
  const mocked = new Set(prune.mocks.map(({ specifier }) => specifier))
  const gone = prune.module.imports.filter(({ node, source }) => !mocked.has(node) && isGoneModule({ prune, specifier: source }))

  for (const { node } of gone) {
    cut({ node: importUnit({ node, prune }), prune, reported: node })
  }
}

const pruneMocks = (prune: Prune): void => {
  for (const { call, specifier } of prune.mocks.filter(({ source }) => isGoneModule({ prune, specifier: source }))) {
    cut({ node: call, prune, reported: specifier })
  }
}

const pruneNamespaces = (prune: Prune): void => {
  const namespaces = prune.module.arrays
    .flatMap(({ elements }) => elements)
    .filter((element) => element?.type === "Literal")
    .filter(({ value }) => typeof value === "string" && prune.context.namespaces.has(value))

  addAll({ items: namespaces, to: prune.targets })
}

const isEmptiedArray = ({ prune, value }: { readonly prune: Prune; readonly value: ESTree.Node }): boolean =>
  value.type === "ArrayExpression" &&
  value.elements.length > 0 &&
  value.elements.every((element) => Boolean(element && prune.targets.has(element)))

const emptiedArrayOwners = ({
  elements,
  prune,
}: {
  readonly elements: ESTree.ArrayExpression["elements"]
  readonly prune: Prune
}): ESTree.ObjectExpression[] =>
  elements
    .filter((element) => element?.type === "ObjectExpression")
    .filter(
      (owner) =>
        !prune.targets.has(owner) &&
        owner.properties.some((property) => property.type === "Property" && isEmptiedArray({ prune, value: property.value })),
    )

const pruneEmptiedArrays = (prune: Prune): void => {
  const owners = prune.module.arrays.flatMap(({ elements }) => emptiedArrayOwners({ elements, prune }))
  const [owner] = owners

  if (owner) {
    addAll({ items: owners, to: prune.targets })
    pruneEmptiedArrays(prune)
  }
}

const removedNodes = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): ESTree.Node[] =>
  childNodes(node).flatMap(([, child]) => (isRemoved({ node: child, scope: prune }) ? [child] : removedNodes({ node: child, prune })))

const isInside = ({ node, ranges }: { readonly node: ESTree.Node; readonly ranges: readonly ESTree.Node[] }): boolean =>
  ranges.some((range) => node.start >= range.start && node.end <= range.end)

const settleUnused = (prune: Prune): void => {
  const removed = removedNodes({ node: prune.module.program, prune })
  const candidates = [
    ...prune.module.bindings.filter((binding) => binding.kind === BINDING_KIND.IMPORT || binding.removable),
    ...prune.module.locals.filter(({ removable }) => removable),
  ]
  const kept = candidates.filter(
    ({ declaration, references }) =>
      references.length === 0 ||
      references.some((reference) => !isInside({ node: reference, ranges: removed })) ||
      isInside({ node: declaration, ranges: removed }),
  )
  const declarations = new Set(candidates.map(({ declaration }) => declaration)).difference(
    new Set(kept.map(({ declaration }) => declaration)),
  )

  if (declarations.size === 0) {
    return
  }

  addAll({ items: declarations, to: prune.targets })
  settleUnused(prune)
}

const isEmptiedBlock = ({ block, removed }: { readonly block: ESTree.Node; readonly removed: readonly ESTree.Node[] }): boolean =>
  block.type === "BlockStatement" &&
  block.body.length > 0 &&
  !isInside({ node: block, ranges: removed }) &&
  block.body.every((statement: ESTree.Node) => isInside({ node: statement, ranges: removed }))

const casesIn = ({ prune, testCall: { callbacks } }: { readonly prune: Prune; readonly testCall: TestCall }): TestCall[] =>
  prune.tests.filter(({ call, kind }) => kind === TEST_KIND.CASE && isInside({ node: call, ranges: callbacks }))

const isEmptiedTest = ({
  prune,
  removed,
  test,
}: {
  readonly prune: Prune
  readonly removed: readonly ESTree.Node[]
  readonly test: TestCall
}): boolean => {
  const cases = test.kind === TEST_KIND.GROUP ? casesIn({ prune, testCall: test }) : []

  return (
    test.tables.some((table) => table.type === "ArrayExpression" && isEmptiedArray({ prune, value: table })) ||
    test.callbacks.some(({ body }) => isEmptiedBlock({ block: body, removed })) ||
    (cases.length > 0 && cases.every(({ call }) => isInside({ node: call, ranges: removed })))
  )
}

const pruneEmptiedTests = ({ prune, removed }: { readonly prune: Prune; readonly removed: readonly ESTree.Node[] }): void => {
  const kept = prune.tests
    .filter(({ call }) => !isInside({ node: call, ranges: removed }))
    .filter((test) => isEmptiedTest({ prune, removed, test }))
    .filter((testCall) => !take({ prune, units: callUnit({ scope: prune, testCall }) }))

  addAll({ items: kept.map(({ call }) => call), to: prune.emptied })
  addAll({ items: kept.flatMap(({ callbacks }) => callbacks.map(({ body }) => body)), to: prune.stranded })
  addAll({ items: kept.flatMap(({ tables }) => tables), to: prune.stranded })
}

const pruneEmptiedBlocks = ({ prune, removed }: { readonly prune: Prune; readonly removed: readonly ESTree.Node[] }): void => {
  const emptied = prune.module.blocks
    .filter((block) => isEmptiedBlock({ block, removed }))
    .flatMap((block) =>
      ancestorsOf({ node: block, parents: prune.module.parents })
        .slice(0, 1)
        .map((owner) => ({ block, owner })),
    )
    .filter(({ owner }) => !prune.callbacks.has(owner))
  const kept = emptied.filter(({ owner }) => !take({ prune, units: emptiedUnit({ owner, scope: prune }) }))

  addAll({ items: kept.map(({ block }) => block), to: prune.stranded })
}

const pruneEmptied = (prune: Prune): void => {
  const removed = removedNodes({ node: prune.module.program, prune })

  pruneEmptiedTests({ prune, removed })
  pruneEmptiedBlocks({ prune, removed })
}

const retryUnprunable = (prune: Prune): void => {
  const attempts = new Map(prune.unprunable)

  prune.unprunable.clear()

  for (const [reported, node] of attempts) {
    cut({ node, prune, reported })
  }
}

const settleSource = (prune: Prune): void => {
  const before = prune.targets.size

  retryUnprunable(prune)
  pruneEmptiedArrays(prune)
  pruneEmptied(prune)
  settleUnused(prune)

  if (prune.targets.size > before) {
    settleSource(prune)
  }
}

const textOf = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): string =>
  prune.source.slice(node.start, node.end).replace(AFTER_FIRST_LINE, "")

const unprunableReason = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): string =>
  `\`${textOf({ node, prune })}\` names what the removed features take away, and no array element, object property, JSX element, test, statement or declaration around it can go with it`

const emptiedReason = ({ node, prune }: { readonly node: ESTree.Node; readonly prune: Prune }): string =>
  `\`${textOf({ node, prune })}\` is left empty once the code that names what the removed features take away goes, and it cannot go whole`

const isLeftWithoutCases = ({ prune, removed }: { readonly prune: Prune; readonly removed: readonly ESTree.Node[] }): boolean => {
  const cases = prune.tests.filter(({ kind }) => kind === TEST_KIND.CASE)

  return isTestFile(prune.file) && cases.length > 0 && cases.every(({ call }) => isInside({ node: call, ranges: removed }))
}

const finish = (prune: Prune): FilePrune => {
  const removed = prune.targets.size > 0 ? removedNodes({ node: prune.module.program, prune }) : []
  const problems = [
    ...[...prune.unprunable.keys()]
      .filter((node) => !isInside({ node, ranges: removed }))
      .map((node) => problemAt({ node, prune, reason: unprunableReason({ node, prune }) })),
    ...[...prune.emptied]
      .filter((node) => !isInside({ node, ranges: removed }))
      .map((node) => problemAt({ node, prune, reason: emptiedReason({ node, prune }) })),
  ]
  const deleted = isLeftWithoutCases({ prune, removed })
  const changed = prune.targets.size > 0

  return {
    changed,
    deleted,
    file: prune.file,
    problems: deleted ? [] : [...prune.problems, ...problems],
    removed: prune.removed,
    source: changed ? applyEdits({ edits: editsOf({ node: prune.module.program, scope: prune }), source: prune.source }) : prune.source,
  }
}

const pruneSource = ({
  context,
  guarded,
  parsed,
}: {
  readonly context: Context
  readonly guarded: ReadonlySet<ESTree.Node>
  readonly parsed: ParsedFile
}): FilePrune => {
  const { file, mocks, module, source, tests } = parsed
  const prune: Prune = {
    callbacks: new Map(tests.flatMap((test) => test.callbacks.map((callback): [ESTree.Node, TestCall] => [callback, test]))),
    context,
    deciding: new Set(),
    emptied: new Set(),
    file,
    guarded,
    isDerived: (node) => isDerived({ node, prune }),
    mocks,
    module,
    problems: [],
    removed: new Set(context.names),
    source,
    stranded: new Set(),
    targets: new Set(),
    tests,
    unprunable: new Map(),
  }

  pruneModuleStatements(prune)
  pruneBindings(prune)
  pruneNames(prune)
  pruneDynamicImports(prune)
  pruneMocks(prune)
  pruneNamespaces(prune)

  if (prune.targets.size > 0) {
    settleSource(prune)
  }

  const stranded = prune.stranded.difference(guarded)

  if (stranded.size === 0) {
    return finish(prune)
  }

  return pruneSource({ context, guarded: guarded.union(stranded), parsed })
}

const pathCount = (paths: Paths): number => [...paths.values()].reduce((count, names) => count + names.size, 0)

const compareProblems = (left: PruneProblem, right: PruneProblem): number =>
  firstDifference(left.file.localeCompare(right.file), left.line - right.line, left.column - right.column)

const parse = ({ file, read }: { readonly file: string; readonly read: (file: string) => string }): ParsedFile => {
  const source = read(file)
  const module = analyzeModule({ file, source })

  return { file, mocks: moduleMocksOf(module), module, source, tests: testCallsOf(module) }
}

const ambientModulesOf = (files: readonly ParsedFile[]): Set<string> => new Set(files.flatMap(({ module }) => module.ambientModules))

const removedModules = ({
  deletedFiles,
  kept,
  read,
}: {
  readonly deletedFiles: ReadonlySet<string>
  readonly kept: readonly ParsedFile[]
  readonly read: (file: string) => string
}): Set<string> => {
  const declared = ambientModulesOf(kept)
  const ambient = ambientModulesOf([...deletedFiles].filter((file) => file.endsWith(DECLARATION_FILE)).map((file) => parse({ file, read })))

  return new Set([...deletedFiles, ...[...ambient].filter((name) => !declared.has(name))])
}

const pruneManifest = ({
  deleted,
  file,
  source,
}: {
  readonly deleted: ReadonlySet<string>
  readonly file: string
  readonly source: string
}): Omit<FilePrune, "removed"> => {
  const pruned = pruneScripts({ deleted, directory: posix.dirname(file), source })

  return {
    changed: pruned.source !== source,
    deleted: false,
    file,
    problems: pruned.problems.map(({ name, reason }) => ({
      file,
      ...positionAt({ offset: source.indexOf(`${JSON.stringify(name)}:`), source }),
      reason,
    })),
    source: pruned.source,
  }
}

export const pruneProject = ({ deleted, generated, kept, names, namespaces, read }: ProjectPrune): PrunedProject => {
  const files = new Set([...kept, ...deleted])
  const modules = kept.filter((file) => CODE_FILE.test(file) && !generated.has(file)).map((file) => parse({ file, read }))
  const gone = removedModules({ deletedFiles: deleted, kept: modules, read })
  const settle = (paths: Paths): FilePrune[] => {
    const results = modules.map((parsed) =>
      pruneSource({
        context: { deleted: gone, files, names: names.get(parsed.file) ?? [], namespaces, paths },
        guarded: new Set(),
        parsed,
      }),
    )
    const discovered = results
      .filter(({ removed }) => removed.size > 0)
      .map(({ file, removed }): [string, ReadonlySet<string>] => [file, removed])
    const next = new Map([...paths, ...discovered])

    return pathCount(next) > pathCount(paths) ? settle(next) : results
  }
  const results = settle(new Map([...names].map(([file, list]) => [file, new Set(list)])))
  const manifests = kept
    .filter((file) => posix.basename(file) === PACKAGE_FILE)
    .map((file) => pruneManifest({ deleted, file, source: read(file) }))

  return {
    deleted: new Set(results.filter((result) => result.deleted).map(({ file }) => file)),
    problems: [...results, ...manifests].flatMap(({ problems }) => problems).toSorted(compareProblems),
    sources: new Map(
      [...results, ...manifests].filter((result) => result.changed && !result.deleted).map(({ file, source }) => [file, source]),
    ),
  }
}
