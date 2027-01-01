import { getTableName, is } from "drizzle-orm"
import { SQLiteTable } from "drizzle-orm/sqlite-core"
import { globSync, readFileSync, readdirSync } from "node:fs"
import { basename, dirname, relative } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { APP_STATEMENTS } from "~/src/integrations/better-auth/auth.access"
import * as SCHEMAS from "~/src/integrations/drizzle-orm/drizzle.schemas"

import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { collectModuleTables } from "~/src/lib/build/repository-facts-collector"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const STANDARD_FILES = ["constants", "schema", "types", "utils", "zod"]
const LISTED_FILE = /^- `(?<path>[\w-]+\/[\w.-]+\.ts)`/gmu
const CORE_FOLDER = "_core"
const CORE_DIRECTORY = `src/modules/${CORE_FOLDER}`
const CORE_PAGE = "content/docs/architecture/core.en-US.mdx"
const CORE_FILE = /^(?:\| |- )`(?<path>[\w-]+\/[\w.-]+\.ts)`/gmu

const GUARDED_OUTSIDE_SERVER_FUNCTIONS = ["admin.access", "page.update"]
const ANALYTICS_READS = ["get-license-counts", "getTraffic"]

const TABLES = collectModuleTables()
const USE_CASES = globSync("src/modules/*/use-cases/*.ts").map((path) => basename(path, ".ts"))

const useCasesOf = (rows: readonly (readonly [string, readonly string[]])[]): string[] => rows.flatMap(([, names]) => names)

describe(collectModuleTables, () => {
  it("lists the tables of drizzle.schemas.ts under the modules that declare them", () => {
    expect(TABLES.modules.flatMap(([, tables]) => tables).toSorted(codeUnitOrder)).toStrictEqual(
      Object.values(SCHEMAS)
        .filter((value) => is(value, SQLiteTable))
        .map((table) => getTableName(table))
        .toSorted(codeUnitOrder),
    )
  })

  it("puts every use case once in its module, and every use case and server function once among the checked, public or plain ones and those that call Better Auth", () => {
    const modules = TABLES.modules.flatMap(([_module, _tables, useCases]) => useCases)
    const kinds = [...useCasesOf(TABLES.permissions), ...TABLES.publicUseCases, ...TABLES.plainUseCases, ...TABLES.betterAuthUseCases]

    expect(modules.toSorted(codeUnitOrder)).toStrictEqual(USE_CASES.toSorted(codeUnitOrder))
    expect(kinds.toSorted(codeUnitOrder)).toStrictEqual([...USE_CASES, ...TABLES.serverFunctions].toSorted(codeUnitOrder))
  })

  it("reads each module's tables, the authorized call of each use case and server function, and the ones without one", () => {
    const root = createContentDirectory({
      "_core/utils/ordering.ts": "export const ORDER = 1",
      "lib/widget-stats.ts":
        'export const getWidgetStats = createServerFn()\n  .middleware([authorized({ widget: ["read"] })])\n  .handler(() => 1)\nexport const getWidgetCount = createServerFn().middleware([withRequest]).handler(() => signedIn)\n',
      "widget/use-cases/ban-widget-owner.ts": "mutationOptions({ mutationFn: (data) => authClient.admin.banUser(data) })",
      "widget/use-cases/get-public-widgets.ts": "createServerFn().middleware([withRequest])",
      "widget/use-cases/get-widgets.ts": 'createServerFn().middleware([authorized({ widget: ["read", "list"] })])',
      "widget/use-cases/rename-widget.ts": "createServerFn().middleware([signedIn])",
      "widget/use-cases/send-widget-email.ts": "export const sendWidgetEmail = async () => {}",
      "widget/widget.schema.ts":
        'export const widget = sqliteTable(\n  "widget",\n  {},\n)\nexport const part = sqliteTable("widget_part", {})',
    })

    expect(collectModuleTables({ root, serverFunctionSources: [`${root}/lib/*.ts`] })).toStrictEqual({
      betterAuthUseCases: ["ban-widget-owner"],
      checkedPermissions: ["widget.list", "widget.read"],
      modules: [
        [
          "widget",
          ["widget", "widget_part"],
          ["ban-widget-owner", "get-public-widgets", "get-widgets", "rename-widget", "send-widget-email"],
        ],
      ],
      permissions: [
        ['authorized({ widget: ["read", "list"] })', ["get-widgets"]],
        ['authorized({ widget: ["read"] })', ["getWidgetStats"]],
        ["signedIn", ["rename-widget"]],
      ],
      plainUseCases: ["send-widget-email"],
      publicUseCases: ["get-public-widgets", "getWidgetCount"],
      serverFunctions: ["getWidgetStats", "getWidgetCount"],
    })
  })
})

describe("the module catalog", () => {
  it("describes every module file beyond the standard set, and no other", () => {
    const page = readFileSync("content/docs/reference/modules.en-US.mdx", "utf8")
    const files = globSync("src/modules/*/*.ts")
      .filter((path) => {
        const module = basename(dirname(path))

        return !STANDARD_FILES.some((kind) => basename(path) === `${module}.${kind}.ts`)
      })
      .map((path) => `${basename(dirname(path))}/${basename(path)}`)

    expect(
      [...page.matchAll(LISTED_FILE)].map(({ groups }) => repositoryZodSchemas.listedPath.parse(groups).path).toSorted(codeUnitOrder),
    ).toStrictEqual(files.toSorted(codeUnitOrder))
  })
})

describe("the modules folder", () => {
  it("holds a folder for each module that owns a table, and _core", () => {
    const folders = readdirSync("src/modules", { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)

    expect(folders.toSorted(codeUnitOrder)).toStrictEqual([CORE_FOLDER, ...TABLES.modules.map(([name]) => name)].toSorted(codeUnitOrder))
  })

  it("keeps in _core only the files the Core page describes", () => {
    const page = readFileSync(CORE_PAGE, "utf8")
    const files = globSync(`${CORE_DIRECTORY}/**/*.ts`)
      .filter((path) => !path.includes("__test__"))
      .map((path) => relative(CORE_DIRECTORY, path))

    expect(
      [...page.matchAll(CORE_FILE)].map(({ groups }) => repositoryZodSchemas.listedPath.parse(groups).path).toSorted(codeUnitOrder),
    ).toStrictEqual(files.toSorted(codeUnitOrder))
  })
})

describe("the permission statements", () => {
  it("are each checked by a server function, apart from admin access, which the admin layout checks, and page update, which the landing preview checks", () => {
    const declared = Object.entries(APP_STATEMENTS).flatMap(([resource, actions]) => actions.map((action) => `${resource}.${action}`))

    expect(declared.filter((statement) => !TABLES.checkedPermissions.includes(statement))).toStrictEqual(GUARDED_OUTSIDE_SERVER_FUNCTIONS)
  })

  it("let the traffic and the licence counts be read with analytics: read alone", () => {
    expect(TABLES.permissions.filter(([, names]) => names.some((name) => ANALYTICS_READS.includes(name)))).toStrictEqual([
      ['authorized({ analytics: ["read"] })', ANALYTICS_READS],
    ])
  })
})
