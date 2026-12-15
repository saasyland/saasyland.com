import { and } from "drizzle-orm"
import { sqliteTable, text } from "drizzle-orm/sqlite-core"
import { describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { oneOf } from "~/src/integrations/drizzle-orm/drizzle.search"

const entry = sqliteTable("entry", { id: text("id").primaryKey(), kind: text("kind") })

const compiled = (values?: readonly string[]) =>
  db
    .select({ id: entry.id })
    .from(entry)
    .where(and(...oneOf(entry.kind, values)))
    .toSQL()

describe("oneOf", () => {
  it("binds any number of values as one JSON parameter that json_each reads", () => {
    const kinds = Array.from({ length: 500 }, (_, index) => `kind-${String(index)}`)

    expect(compiled(kinds)).toStrictEqual({
      params: [JSON.stringify(kinds)],
      sql: 'select "id" from "entry" where "entry"."kind" in (select value from json_each(?))',
    })
  })

  it("adds no condition without values", () => {
    expect(compiled([])).toStrictEqual({ params: [], sql: 'select "id" from "entry"' })
    expect(compiled()).toStrictEqual({ params: [], sql: 'select "id" from "entry"' })
  })
})
