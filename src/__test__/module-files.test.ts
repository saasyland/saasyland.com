import { getTableColumns, is } from "drizzle-orm"
import { SQLiteTable } from "drizzle-orm/sqlite-core"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { type ESTree, parseSync } from "vite/rolldown/utils"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const STANDARD_FILES = ["constants", "form", "schema", "server", "types", "utils", "zod"]

const TOPIC_FILES = [
  "access",
  "api",
  "bundles",
  "checkout",
  "cover",
  "curriculum",
  "delivery",
  "document",
  "download",
  "encoder",
  "encoding",
  "export",
  "import",
  "pipeline",
  "placement",
  "playback",
  "plugin",
  "pricing",
  "refunds",
  "rewrite",
  "security",
  "seo",
  "sync",
  "transfer",
  "webhooks",
]

const SCHEMA_BUILDERS: ReadonlySet<string> = new Set(["extend", "object", "safeExtend"])

const TYPED_BY_A_PERSON = /(?:Filters|Form|Search)$/u

const REWRITTEN_ON_THE_WAY: ReadonlySet<string> = new Set(["keyMomentDraft", "videoFile"])

const SCHEMAS = import.meta.glob<Readonly<Record<string, unknown>>>("../modules/*/*.schema.ts", { eager: true })

const camelCase = (name: string): string => name.replaceAll(/-(?<letter>\w)/gu, (_, letter: string) => letter.toUpperCase())

const MODULES = Object.entries(SCHEMAS).map(([path, exported]) => {
  const module = basename(path, ".schema.ts")
  const table = camelCase(module)
  const schema = exported[table]
  const folder = `src/modules/${module}`

  return {
    columns: is(schema, SQLiteTable) ? Object.keys(getTableColumns(schema)) : [],
    files: globSync(`${folder}/*.{ts,tsx}`),
    interfaceName: `${table.charAt(0).toUpperCase()}${table.slice(1)}`,
    module,
    schemasName: `${table}ZodSchemas`,
    table,
    typesFile: `${folder}/${module}.types.ts`,
    zodFile: `${folder}/${module}.zod.ts`,
  }
})

const MODULES_WITH_SCHEMAS = MODULES.filter(({ zodFile }) => existsSync(zodFile))

const isNode = (value: unknown): value is ESTree.Node => value instanceof Object && "type" in value

const nodesOf = (node: ESTree.Node): ESTree.Node[] => [
  node,
  ...Object.values(node)
    .flatMap((value: unknown) => [value].flat())
    .filter((value) => isNode(value))
    .flatMap((child) => nodesOf(child)),
]

const nameOf = (node: ESTree.Node | null): string => (node?.type === "Identifier" ? node.name : "")

const exportsOf = (file: string): ESTree.Declaration[] =>
  parseSync(file, readFileSync(file, "utf8")).program.body.flatMap((statement) =>
    statement.type === "ExportNamedDeclaration" && statement.declaration ? [statement.declaration] : [],
  )

const constantsOf = (file: string): ESTree.VariableDeclarator[] =>
  exportsOf(file).flatMap((declaration) => (declaration.type === "VariableDeclaration" ? declaration.declarations : []))

const interfacesOf = (file: string): ESTree.TSInterfaceDeclaration[] =>
  exportsOf(file).filter((declaration) => declaration.type === "TSInterfaceDeclaration")

const isTypeExport = ({ type }: ESTree.Declaration): boolean => type === "TSInterfaceDeclaration" || type === "TSTypeAliasDeclaration"

const schemaEntriesOf = (file: string): string[] =>
  constantsOf(file)
    .flatMap(({ init }) => (init?.type === "ObjectExpression" ? init.properties : []))
    .map((property) => (property.type === "Property" && property.shorthand ? nameOf(property.key) : "a schema under a second name"))

const interfaceKeysOf = (file: string): string[] =>
  interfacesOf(file)
    .flatMap(({ body }) => body.body)
    .flatMap((member) => (member.type === "TSPropertySignature" ? [nameOf(member.key)] : []))

const isSchemaBuilder = ({ callee }: ESTree.CallExpression): boolean =>
  callee.type === "MemberExpression" && SCHEMA_BUILDERS.has(nameOf(callee.property))

const uncheckedColumnsOf = ({ columns, zodFile }: (typeof MODULES)[number]): string[] => {
  const source = readFileSync(zodFile, "utf8")

  return nodesOf(parseSync(zodFile, source).program)
    .filter((node) => node.type === "VariableDeclarator")
    .filter(({ id }) => !TYPED_BY_A_PERSON.test(nameOf(id)) && !REWRITTEN_ON_THE_WAY.has(nameOf(id)))
    .flatMap(({ init }) => (init ? nodesOf(init) : []))
    .filter((node) => node.type === "CallExpression")
    .filter((call) => isSchemaBuilder(call))
    .flatMap(({ arguments: [fields] }) => (fields?.type === "ObjectExpression" ? fields.properties : []))
    .flatMap((property) => (property.type === "Property" ? [nameOf(property.key)] : []))
    .filter((name) => columns.includes(name))
}

describe("the files of a module", () => {
  it("are the standard ones and, for a large topic of its own, a file of this list", () => {
    const names = MODULES.flatMap(({ files, module }) =>
      files.map((file) =>
        basename(file)
          .replace(/\.tsx?$/u, "")
          .replace(`${module}.`, ""),
      ),
    )

    expect([...new Set(names)].toSorted(codeUnitOrder)).toStrictEqual([...STANDARD_FILES, ...TOPIC_FILES].toSorted(codeUnitOrder))
  })

  it("export types from the types file alone", () => {
    const files = MODULES.flatMap((module) => module.files.filter((file) => file !== module.typesFile))

    expect(files.filter((file) => exportsOf(file).some((declaration) => isTypeExport(declaration)))).toStrictEqual([])
  })

  it.each(MODULES)("give $module one interface, which starts with the rows of its table", ({ interfaceName, table, typesFile }) => {
    expect(exportsOf(typesFile)).toHaveLength(1)
    expect(interfacesOf(typesFile).map(({ id }) => id.name)).toStrictEqual([interfaceName])
    expect(interfaceKeysOf(typesFile).slice(0, 2)).toStrictEqual(["select", "insert"])
    expect(readFileSync(typesFile, "utf8")).toContain(`select: typeof ${table}.$inferSelect\n  insert: typeof ${table}.$inferInsert\n`)
  })

  it.each(MODULES_WITH_SCHEMAS)(
    "export the schemas of $module as one object, each under its own name, in alphabetical order and with its type in the interface",
    ({ schemasName, typesFile, zodFile }) => {
      const entries = schemaEntriesOf(zodFile)

      expect(exportsOf(zodFile)).toHaveLength(1)
      expect(constantsOf(zodFile).map(({ id }) => nameOf(id))).toStrictEqual([schemasName])
      expect(entries).toStrictEqual(entries.toSorted(codeUnitOrder))
      expect(interfaceKeysOf(typesFile)).toStrictEqual(expect.arrayContaining(entries))
    },
  )

  it.each(MODULES_WITH_SCHEMAS)("check every column in the schemas of $module against its table", (module) => {
    expect(uncheckedColumnsOf(module)).toStrictEqual([])
  })
})
