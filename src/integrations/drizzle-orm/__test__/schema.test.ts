import { getTableName, is } from "drizzle-orm"
import { SQLiteTable, getTableConfig } from "drizzle-orm/sqlite-core"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import * as SCHEMAS from "~/src/integrations/drizzle-orm/drizzle.schemas"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const NOW = new Date("2026-11-22T12:00:00Z")

const MODULE_SCHEMAS = import.meta.glob<Readonly<Record<string, unknown>>>("../../../modules/*/*.schema.ts", { eager: true })

const UPDATE_TIMES = Object.values(SCHEMAS)
  .filter((entry) => is(entry, SQLiteTable))
  .flatMap((table) => getTableConfig(table).columns)
  .filter(({ name }) => name === "updated_at")
  .map((column) => ({ column, table: getTableName(column.table) }))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("database schema", () => {
  it("holds every table and relation the modules define, so none is left out of the migrations or the queries", () => {
    const defined = Object.values(MODULE_SCHEMAS).flatMap((exports) => Object.keys(exports))

    expect(Object.keys(SCHEMAS).toSorted(codeUnitOrder)).toStrictEqual(defined.toSorted(codeUnitOrder))
  })

  it.each(UPDATE_TIMES)("stamps an update of $table with the time it is written", ({ column }) => {
    expect(column.onUpdateFn?.()).toStrictEqual(NOW)
  })
})
